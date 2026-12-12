const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

const RECONNECT_GRACE_MS = 45000;
const DEAD_CONN_MS = 50000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOWED_LANGS = ["ko", "ja", "en", "zh", "tw", "th", "id"];

export class MatchHub {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sessions = new Map();
    this.queue = [];
    this.rooms = new Map();
    this.disconnectTimers = new Map();

    setInterval(() => {
      const now = Date.now();
      for (const [id, s] of this.sessions) {
        if (s.ws && now - (s.lastSeen || now) > DEAD_CONN_MS) {
          const dead = s.ws;
          try { dead.close(1001, "timeout"); } catch (_) {}
          this.scheduleGraceLeave(id, dead);
        }
      }
    }, 15000);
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
    if (s && s.state === "queue") s.state = "lobby";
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

        this.sendJson(me.ws, { type: "matched", roomId, partnerNick: other.nick });
        this.sendJson(other.ws, { type: "matched", roomId, partnerNick: me.nick });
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
        if (notifyPartner) this.sendJson(partner.ws, { type: "peer_left" });
      }
    }
  }

  scheduleGraceLeave(clientId, ws) {
    const current = this.sessions.get(clientId);
    if (!current || current.ws !== ws) return;
    current.ws = null;

    this.removeFromQueue(clientId);

    if (!current.roomId || !current.partnerId) {
      this.sessions.delete(clientId);
      this.broadcastOnlineCount();
      return;
    }

    this.broadcastOnlineCount();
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

  async readBody(request) {
    try { return await request.json(); } catch (_) { return {}; }
  }

  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/board" && request.method === "GET") {
      const posts = await this.getBoardPosts();
      return this.jsonResponse({ ok: true, posts });
    }

    if (url.pathname === "/board" && request.method === "POST") {
      const body = await this.readBody(request);
      const content = String(body.content || "").trim().slice(0, 250);
      if (!content) return this.jsonResponse({ ok: false, error: "EMPTY_CONTENT" }, 400);

      const postUnits = this.normalizeUnits(body.units);
      const postLang = ALLOWED_LANGS.includes(body.lang) ? body.lang : "ko";

      const newPost = {
        id: "post-" + Date.now().toString(36) + "-" + crypto.randomUUID().slice(0, 4),
        authorId: String(body.authorId || "").slice(0, 40),
        nick: String(body.nick || "앙스타 P").slice(0, 40),
        units: postUnits,
        unit: postUnits[0] || "OTHER",
        cp: Boolean(body.cp),
        lang: postLang,
        content,
        comments: [],
        createdAt: Date.now()
      };

      const posts = await this.getBoardPosts();
      posts.unshift(newPost);
      const saved = await this.saveBoardPosts(posts.slice(0, 300));
      this.broadcastBoardUpdate(saved);
      return this.jsonResponse({ ok: true, posts: saved });
    }

    if (url.pathname === "/board/comment" && request.method === "POST") {
      const body = await this.readBody(request);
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
      const body = await this.readBody(request);
      const postId = String(body.postId || "");
      const commentId = String(body.commentId || "");
      const authorId = String(body.authorId || "");

      const posts = await this.getBoardPosts();
      const target = posts.find((p) => p.id === postId);
      if (!target) return this.jsonResponse({ ok: false, error: "NOT_FOUND" }, 404);

      const comments = Array.isArray(target.comments) ? target.comments : [];
      const cmt = comments.find((c) => c.id === commentId);
      if (!cmt) return this.jsonResponse({ ok: true, posts });

      const canDelete = authorId && (cmt.authorId === authorId || target.authorId === authorId);
      if (!canDelete) return this.jsonResponse({ ok: false, error: "FORBIDDEN" }, 403);

      target.comments = comments.filter((c) => c.id !== commentId);
      const saved = await this.saveBoardPosts(posts);
      this.broadcastBoardUpdate(saved);
      return this.jsonResponse({ ok: true, posts: saved });
    }

    if (url.pathname === "/board/delete" && request.method === "POST") {
      const body = await this.readBody(request);
      const postId = String(body.postId || "");
      const authorId = String(body.authorId || "");

      const posts = await this.getBoardPosts();
      const target = posts.find((p) => p.id === postId);
      if (!target) return this.jsonResponse({ ok: true, posts });

      if (!authorId || target.authorId !== authorId) {
        return this.jsonResponse({ ok: false, error: "FORBIDDEN" }, 403);
      }

      const saved = await this.saveBoardPosts(posts.filter((p) => p.id !== postId));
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

      const clientId = (url.searchParams.get("clientId") || ("c-" + crypto.randomUUID().slice(0, 8))).slice(0, 40);
      const nick = (url.searchParams.get("nick") || "앙스타 P").slice(0, 40);
      const rawLang = url.searchParams.get("lang") || "ko";
      const lang = ALLOWED_LANGS.includes(rawLang) ? rawLang : "ko";
      const matchLangMode = url.searchParams.get("matchLangMode") === "same" ? "same" : "all";
      const matchUnitMode = url.searchParams.get("matchUnitMode") === "same_unit" ? "same_unit" : "all";

      this.clearDisconnectTimer(clientId);

      const prev = this.sessions.get(clientId);
      const prevWs = prev && prev.ws && prev.ws !== server ? prev.ws : null;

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
          partnerId: activePartnerId,
          lastSeen: Date.now()
        });
        this.sendJson(server, {
          type: "rejoined",
          roomId: activeRoomId,
          partnerNick: partnerSession.nick
        });
      } else {
        if (activeRoomId) this.closeRoomCompletely(clientId, true);
        this.sessions.set(clientId, {
          ws: server,
          nick,
          units: [],
          lang,
          matchLangMode,
          matchUnitMode,
          state: "lobby",
          roomId: null,
          partnerId: null,
          lastSeen: Date.now()
        });
        this.sendJson(server, { type: "session_reset" });
      }

      if (prevWs) {
        try { prevWs.close(1000, "reconnected"); } catch (_) {}
      }

      this.broadcastOnlineCount();

      server.addEventListener("message", (event) => {
        let msg = null;
        try { msg = JSON.parse(event.data); } catch (_) { return; }
        if (!msg || !msg.type) return;

        const s = this.sessions.get(clientId);
        if (!s || s.ws !== server) return;
        s.lastSeen = Date.now();

        if (msg.type === "ping") {
          this.sendJson(server, { type: "pong" });
          return;
        }

        if (msg.type === "set_lobby") {
          this.removeFromQueue(clientId);
          this.closeRoomCompletely(clientId, true);
          if (msg.nick) s.nick = String(msg.nick).slice(0, 40);
          if (Array.isArray(msg.units)) s.units = this.normalizeUnits(msg.units);
          if (msg.lang && ALLOWED_LANGS.includes(msg.lang)) s.lang = msg.lang;
          if (msg.matchLangMode) s.matchLangMode = msg.matchLangMode === "same" ? "same" : "all";
          if (msg.matchUnitMode) s.matchUnitMode = msg.matchUnitMode === "same_unit" ? "same_unit" : "all";
          s.state = "lobby";
          return;
        }

        if (msg.type === "join_queue" || msg.type === "rematch") {
          this.closeRoomCompletely(clientId, true);
          if (msg.nick) s.nick = String(msg.nick).slice(0, 40);
          if (Array.isArray(msg.units)) s.units = this.normalizeUnits(msg.units);
          if (msg.lang && ALLOWED_LANGS.includes(msg.lang)) s.lang = msg.lang;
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
          const delivered = partner && partner.ws
            ? this.sendJson(partner.ws, { type: "chat_msg", senderNick: s.nick, text })
            : false;

          if (!delivered) this.sendJson(server, { type: "chat_send_failed" });
          return;
        }

        if (msg.type === "typing") {
          if (!s.partnerId) return;
          const partner = this.sessions.get(s.partnerId);
          if (partner && partner.ws) {
            this.sendJson(partner.ws, { type: "typing", isTyping: Boolean(msg.isTyping) });
          }
        }
      });

      server.addEventListener("close", () => this.scheduleGraceLeave(clientId, server));
      server.addEventListener("error", () => this.scheduleGraceLeave(clientId, server));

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
