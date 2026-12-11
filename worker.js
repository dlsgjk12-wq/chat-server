const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

const RECONNECT_GRACE_MS = 45000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
// Cloudflare Secrets/Vars에 ADMIN_KEY가 있으면 우선 사용하고, 없으면 아래 기본값을 사용합니다.
const FALLBACK_ADMIN_KEY = "8472916305";

export class MatchHub {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sessions = new Map();
    this.queue = [];
    this.rooms = new Map();
    this.disconnectTimers = new Map();
  }

  getAdminKey() {
    const envKey = this.env && typeof this.env.ADMIN_KEY === "string" ? this.env.ADMIN_KEY.trim() : "";
    return envKey || FALLBACK_ADMIN_KEY;
  }

  isValidAdminKey(providedKey) {
    const key = String(providedKey || "");
    const expected = this.getAdminKey();
    return Boolean(key) && key === expected;
  }

  sendJson(ws, payload) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  broadcastOnlineCount() {
    const count = this.sessions.size;
    for (const s of this.sessions.values()) {
      this.sendJson(s.ws, { type: "online_count", count });
    }
  }

  broadcastBoardUpdate(posts) {
    for (const s of this.sessions.values()) {
      this.sendJson(s.ws, { type: "board_updated", posts });
    }
  }

  filterExpiredPosts(posts) {
    if (!Array.isArray(posts)) return [];
    const now = Date.now();
    return posts.filter(
      (p) => p && typeof p.createdAt === "number" && (now - p.createdAt) < SEVEN_DAYS_MS
    );
  }

  async getBoardPosts() {
    const rawPosts = await this.state.storage.get("board_posts");
    if (!Array.isArray(rawPosts)) return [];

    const validPosts = this.filterExpiredPosts(rawPosts);
    if (validPosts.length !== rawPosts.length) {
      await this.state.storage.put("board_posts", validPosts);
    }
    return validPosts;
  }

  async saveBoardPosts(posts) {
    const validPosts = this.filterExpiredPosts(posts);
    await this.state.storage.put("board_posts", validPosts);
    return validPosts;
  }

  clearDisconnectTimer(clientId) {
    const timer = this.disconnectTimers.get(clientId);
    if (timer) {
      clearTimeout(timer);
      this.disconnectTimers.delete(clientId);
    }
  }

  removeFromQueue(clientId) {
    const idx = this.queue.indexOf(clientId);
    if (idx !== -1) this.queue.splice(idx, 1);
    const s = this.sessions.get(clientId);
    if (s && s.state === "queue") {
      s.state = "lobby";
    }
  }

  hasSharedUnit(a, b) {
    const listA = Array.isArray(a.units) ? a.units : [];
    const listB = Array.isArray(b.units) ? b.units : [];
    if (!listA.length || !listB.length) return false;
    return listA.some((u) => listB.includes(u));
  }

  isCompatible(a, b) {
    const langOkA = a.matchLangMode === "all" || a.lang === b.lang;
    const langOkB = b.matchLangMode === "all" || b.lang === a.lang;
    if (!langOkA || !langOkB) return false;

    const shared = this.hasSharedUnit(a, b);
    const unitOkA = a.matchUnitMode !== "same_unit" || shared;
    const unitOkB = b.matchUnitMode !== "same_unit" || shared;
    return unitOkA && unitOkB;
  }

  tryMatch(clientId) {
    const me = this.sessions.get(clientId);
    if (!me || me.state !== "queue") return false;

    for (let i = 0; i < this.queue.length; i++) {
      const otherId = this.queue[i];
      if (otherId === clientId) continue;

      const other = this.sessions.get(otherId);
      if (!other || !other.ws || other.ws.readyState !== 1 || other.state !== "queue" || other.roomId) continue;

      if (this.isCompatible(me, other)) {
        this.queue.splice(i, 1);
        const myIdx = this.queue.indexOf(clientId);
        if (myIdx !== -1) this.queue.splice(myIdx, 1);

        const roomId = "room-" + crypto.randomUUID().slice(0, 8);
        me.state = "chat";
        me.roomId = roomId;
        me.partnerId = otherId;

        other.state = "chat";
        other.roomId = roomId;
        other.partnerId = clientId;

        this.rooms.set(roomId, { a: clientId, b: otherId });

        this.sendJson(me.ws, {
          type: "matched",
          roomId,
          partnerNick: other.nick
        });
        this.sendJson(other.ws, {
          type: "matched",
          roomId,
          partnerNick: me.nick
        });
        return true;
      }
    }
    return false;
  }

  closeRoomCompletely(clientId, notifyPartner = true) {
    this.clearDisconnectTimer(clientId);
    const s = this.sessions.get(clientId);
    if (!s) return;

    const roomId = s.roomId;
    const partnerId = s.partnerId;

    s.roomId = null;
    s.partnerId = null;
    if (s.state === "chat") s.state = "lobby";

    if (roomId) this.rooms.delete(roomId);

    if (partnerId) {
      this.clearDisconnectTimer(partnerId);
      const partner = this.sessions.get(partnerId);
      if (partner) {
        partner.roomId = null;
        partner.partnerId = null;
        if (partner.state === "chat") partner.state = "lobby";
        if (notifyPartner) {
          this.sendJson(partner.ws, { type: "peer_left" });
        }
      }
    }
  }

  scheduleGraceLeave(clientId, ws) {
    const current = this.sessions.get(clientId);
    if (current && current.ws === ws) {
      current.ws = null;
    }
    this.removeFromQueue(clientId);
    this.broadcastOnlineCount();

    const s = this.sessions.get(clientId);
    if (!s || !s.roomId || !s.partnerId) {
      if (s && !s.roomId) {
        this.sessions.delete(clientId);
        this.broadcastOnlineCount();
      }
      return;
    }

    this.clearDisconnectTimer(clientId);
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(clientId);
      const latest = this.sessions.get(clientId);
      if (!latest || latest.ws) return;
      this.closeRoomCompletely(clientId, true);
      this.sessions.delete(clientId);
      this.broadcastOnlineCount();
    }, RECONNECT_GRACE_MS);

    this.disconnectTimers.set(clientId, timer);
  }

  normalizeUnits(units) {
    if (!Array.isArray(units)) return [];
    return units.map((u) => String(u || "").slice(0, 40)).filter(Boolean).slice(0, 2);
  }

  jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, CORS_HEADERS)
    });
  }

  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/board/admin/auth" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch (_) {}
      if (!this.isValidAdminKey(body.adminKey)) {
        return this.jsonResponse({ ok: false, error: "INVALID_ADMIN_KEY" }, 401);
      }
      return this.jsonResponse({ ok: true, admin: true });
    }

    if (url.pathname === "/board" && request.method === "GET") {
      const posts = await this.getBoardPosts();
      return this.jsonResponse({ ok: true, posts });
    }

    if (url.pathname === "/board" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch (_) {}
      const content = String(body.content || "").trim().slice(0, 250);
      if (!content) return this.jsonResponse({ ok: false, error: "EMPTY_CONTENT" }, 400);

      const postUnits = Array.isArray(body.units) ? body.units.slice(0, 2) : [];
      const newPost = {
        id: "post-" + Date.now().toString(36) + "-" + crypto.randomUUID().slice(0, 4),
        authorId: String(body.authorId || "").slice(0, 40),
        nick: String(body.nick || "앙스타 P").slice(0, 40),
        units: postUnits,
        unit: postUnits[0] || "OTHER",
        content,
        comments: [],
        createdAt: Date.now()
      };

      const posts = await this.getBoardPosts();
      posts.unshift(newPost);
      const saved = await this.saveBoardPosts(posts);
      this.broadcastBoardUpdate(saved);
      return this.jsonResponse({ ok: true, posts: saved });
    }

    if (url.pathname === "/board/comment" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch (_) {}
      const postId = String(body.postId || "");
      const text = String(body.text || "").trim().slice(0, 200);
      if (!postId || !text) return this.jsonResponse({ ok: false, error: "INVALID_INPUT" }, 400);

      const posts = await this.getBoardPosts();
      const target = posts.find((p) => p.id === postId);
      if (!target) return this.jsonResponse({ ok: false, error: "NOT_FOUND" }, 404);

      if (!Array.isArray(target.comments)) target.comments = [];
      target.comments.push({
        id: "cmt-" + Date.now().toString(36) + "-" + crypto.randomUUID().slice(0, 4),
        authorId: String(body.authorId || "").slice(0, 40),
        authorNick: String(body.authorNick || "앙스타 P").slice(0, 40),
        text,
        createdAt: Date.now()
      });

      const saved = await this.saveBoardPosts(posts);
      this.broadcastBoardUpdate(saved);
      return this.jsonResponse({ ok: true, posts: saved });
    }

    if (url.pathname === "/board/comment/delete" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch (_) {}
      const postId = String(body.postId || "");
      const commentId = String(body.commentId || "");

      if (!this.isValidAdminKey(body.adminKey)) {
        return this.jsonResponse({ ok: false, error: "UNAUTHORIZED" }, 403);
      }

      const posts = await this.getBoardPosts();
      const target = posts.find((p) => p.id === postId);
      if (!target) return this.jsonResponse({ ok: false, error: "NOT_FOUND" }, 404);

      target.comments = (Array.isArray(target.comments) ? target.comments : []).filter(
        (c) => c.id !== commentId
      );

      const saved = await this.saveBoardPosts(posts);
      this.broadcastBoardUpdate(saved);
      return this.jsonResponse({ ok: true, posts: saved });
    }

    if (url.pathname === "/board/delete" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch (_) {}
      const postId = String(body.postId || "");
      const authorId = String(body.authorId || "");
      const isAdmin = this.isValidAdminKey(body.adminKey);

      const posts = await this.getBoardPosts();
      const target = posts.find((p) => p.id === postId);
      if (!target) {
        return this.jsonResponse({ ok: true, posts });
      }

      const canDelete = isAdmin || (authorId && target.authorId === authorId);
      if (!canDelete) {
        return this.jsonResponse({ ok: false, error: "FORBIDDEN" }, 403);
      }

      const filtered = posts.filter((p) => p.id !== postId);
      const saved = await this.saveBoardPosts(filtered);
      this.broadcastBoardUpdate(saved);
      return this.jsonResponse({ ok: true, posts: saved });
    }

    if (url.pathname === "/health") {
      return this.jsonResponse({
        ok: true,
        mode: "durable-object",
        online: this.sessions.size,
        waiting: this.queue.length,
        rooms: this.rooms.size
      });
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket", { status: 426, headers: CORS_HEADERS });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();

      const clientId = url.searchParams.get("clientId") || ("c-" + crypto.randomUUID().slice(0, 8));
      const nick = (url.searchParams.get("nick") || "앙스타 P").slice(0, 40);
      const lang = url.searchParams.get("lang") || "ko";
      const matchLangMode = url.searchParams.get("matchLangMode") === "same" ? "same" : "all";
      const matchUnitMode = url.searchParams.get("matchUnitMode") === "same_unit" ? "same_unit" : "all";

      this.clearDisconnectTimer(clientId);

      const prev = this.sessions.get(clientId);
      if (prev && prev.ws && prev.ws !== server) {
        try { prev.ws.close(1000, "reconnected"); } catch (_) {}
      }

      const activeRoomId = prev && prev.roomId ? prev.roomId : null;
      const activePartnerId = prev && prev.partnerId ? prev.partnerId : null;
      const partnerSession = activePartnerId ? this.sessions.get(activePartnerId) : null;
      const roomEntry = activeRoomId ? this.rooms.get(activeRoomId) : null;

      const isValidRoomRestore = Boolean(
        activeRoomId &&
        activePartnerId &&
        roomEntry &&
        (roomEntry.a === clientId || roomEntry.b === clientId) &&
        partnerSession &&
        partnerSession.roomId === activeRoomId &&
        partnerSession.partnerId === clientId
      );

      if (isValidRoomRestore) {
        this.sessions.set(clientId, {
          ws: server,
          nick,
          units: prev.units || [],
          lang,
          matchLangMode,
          matchUnitMode,
          state: "chat",
          roomId: activeRoomId,
          partnerId: activePartnerId
        });
        this.sendJson(server, {
          type: "rejoined",
          roomId: activeRoomId,
          partnerNick: partnerSession.nick
        });
      } else {
        if (activeRoomId) {
          this.closeRoomCompletely(clientId, true);
        }
        this.sessions.set(clientId, {
          ws: server,
          nick,
          units: [],
          lang,
          matchLangMode,
          matchUnitMode,
          state: "lobby",
          roomId: null,
          partnerId: null
        });
      }

      this.broadcastOnlineCount();

      server.addEventListener("message", (event) => {
        let msg = null;
        try { msg = JSON.parse(event.data); } catch (_) { return; }
        if (!msg || !msg.type) return;

        const s = this.sessions.get(clientId);
        if (!s) return;

        if (msg.type === "ping") {
          this.sendJson(server, { type: "pong" });
          return;
        }

        if (msg.type === "set_lobby") {
          this.removeFromQueue(clientId);
          this.closeRoomCompletely(clientId, true);
          if (msg.nick) s.nick = String(msg.nick).slice(0, 40);
          if (Array.isArray(msg.units)) s.units = this.normalizeUnits(msg.units);
          if (msg.lang) s.lang = String(msg.lang);
          if (msg.matchLangMode) s.matchLangMode = msg.matchLangMode === "same" ? "same" : "all";
          if (msg.matchUnitMode) s.matchUnitMode = msg.matchUnitMode === "same_unit" ? "same_unit" : "all";
          s.state = "lobby";
          return;
        }

        if (msg.type === "join_queue" || msg.type === "rematch") {
          this.closeRoomCompletely(clientId, true);
          if (msg.nick) s.nick = String(msg.nick).slice(0, 40);
          if (Array.isArray(msg.units)) s.units = this.normalizeUnits(msg.units);
          if (msg.lang) s.lang = String(msg.lang);
          if (msg.matchLangMode) s.matchLangMode = msg.matchLangMode === "same" ? "same" : "all";
          if (msg.matchUnitMode) s.matchUnitMode = msg.matchUnitMode === "same_unit" ? "same_unit" : "all";
          s.state = "queue";
          if (!this.queue.includes(clientId)) this.queue.push(clientId);
          this.tryMatch(clientId);
          return;
        }

        if (msg.type === "cancel_queue") {
          this.removeFromQueue(clientId);
          return;
        }

        if (msg.type === "leave_room") {
          this.closeRoomCompletely(clientId, true);
          return;
        }

        if (msg.type === "chat_msg") {
          const text = String(msg.text || "").trim().slice(0, 300);
          if (!text) return;

          if (!s.partnerId || !s.roomId) {
            this.sendJson(server, { type: "chat_send_failed" });
            return;
          }

          const partner = this.sessions.get(s.partnerId);
          const delivered = partner && partner.ws && partner.ws.readyState === 1
            ? this.sendJson(partner.ws, {
                type: "chat_msg",
                senderNick: s.nick,
                text
              })
            : false;

          if (!delivered) {
            this.sendJson(server, { type: "chat_send_failed" });
          }
          return;
        }

        if (msg.type === "typing") {
          if (!s.partnerId) return;
          const partner = this.sessions.get(s.partnerId);
          if (partner && partner.ws && partner.ws.readyState === 1) {
            this.sendJson(partner.ws, {
              type: "typing",
              isTyping: Boolean(msg.isTyping)
            });
          }
        }
      });

      server.addEventListener("close", () => {
        this.scheduleGraceLeave(clientId, server);
      });

      server.addEventListener("error", () => {
        this.scheduleGraceLeave(clientId, server);
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    return this.jsonResponse({ ok: false, error: "NOT_FOUND" }, 404);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const id = env.MATCH_HUB.idFromName("global");
    const stub = env.MATCH_HUB.get(id);
    return stub.fetch(request);
  }
};
