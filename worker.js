export class MatchHub {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sessions = new Map(); // clientId -> { ws, nick, lang, matchLangMode, state, roomId, partnerId }
    this.queue = [];       // waiting clientIds
    this.rooms = new Map();    // roomId -> { a: clientId, b: clientId }
  }

  sendJson(ws, payload) {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch (_) {}
  }

  broadcastOnlineCount() {
    const count = this.sessions.size;
    for (const s of this.sessions.values()) {
      this.sendJson(s.ws, { type: "online_count", count });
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

  isCompatible(a, b) {
    const aOk = a.matchLangMode === "all" || a.lang === b.lang;
    const bOk = b.matchLangMode === "all" || b.lang === a.lang;
    return aOk && bOk;
  }

  tryMatch(clientId) {
    const me = this.sessions.get(clientId);
    if (!me || me.state !== "queue") return false;

    for (let i = 0; i < this.queue.length; i++) {
      const otherId = this.queue[i];
      if (otherId === clientId) continue;

      const other = this.sessions.get(otherId);
      if (!other || other.state !== "queue" || other.roomId) continue;

      if (this.isCompatible(me, other)) {
        this.queue.splice(i, 1);
        this.removeFromQueue(clientId);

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

  leaveRoom(clientId) {
    const s = this.sessions.get(clientId);
    if (!s) return;

    const roomId = s.roomId;
    const partnerId = s.partnerId;

    s.roomId = null;
    s.partnerId = null;
    if (s.state === "chat") s.state = "lobby";

    if (roomId) this.rooms.delete(roomId);

    if (partnerId) {
      const partner = this.sessions.get(partnerId);
      if (partner) {
        partner.roomId = null;
        partner.partnerId = null;
        if (partner.state === "chat") partner.state = "lobby";
        this.sendJson(partner.ws, { type: "peer_left" });
      }
    }
  }

  cleanupSession(clientId, ws) {
    this.removeFromQueue(clientId);
    this.leaveRoom(clientId);
    const current = this.sessions.get(clientId);
    if (current && current.ws === ws) {
      this.sessions.delete(clientId);
    }
    this.broadcastOnlineCount();
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          ok: true,
          mode: "durable-object",
          online: this.sessions.size,
          waiting: this.queue.length,
          rooms: this.rooms.size
        }),
        {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*"
          }
        }
      );
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();

      const clientId = url.searchParams.get("clientId") || ("c-" + crypto.randomUUID().slice(0, 8));
      const nick = (url.searchParams.get("nick") || "앙스타 P").slice(0, 40);
      const lang = url.searchParams.get("lang") || "ko";
      const matchLangMode = url.searchParams.get("matchLangMode") === "same" ? "same" : "all";

      const existing = this.sessions.get(clientId);
      if (existing && existing.ws && existing.ws !== server) {
        try { existing.ws.close(1000, "reconnected"); } catch (_) {}
      }

      this.sessions.set(clientId, {
        ws: server,
        nick,
        lang,
        matchLangMode,
        state: "lobby",
        roomId: null,
        partnerId: null
      });

      this.broadcastOnlineCount();

      server.addEventListener("message", (event) => {
        let msg = null;
        try {
          msg = JSON.parse(event.data);
        } catch (_) {
          return;
        }
        if (!msg || !msg.type) return;

        const s = this.sessions.get(clientId);
        if (!s) return;

        if (msg.type === "ping") {
          this.sendJson(server, { type: "pong" });
          return;
        }

        if (msg.type === "set_lobby") {
          this.removeFromQueue(clientId);
          this.leaveRoom(clientId);
          if (msg.nick) s.nick = String(msg.nick).slice(0, 40);
          if (msg.lang) s.lang = String(msg.lang);
          if (msg.matchLangMode) s.matchLangMode = msg.matchLangMode === "same" ? "same" : "all";
          s.state = "lobby";
          return;
        }

        if (msg.type === "join_queue" || msg.type === "rematch") {
          this.leaveRoom(clientId);
          if (msg.nick) s.nick = String(msg.nick).slice(0, 40);
          if (msg.lang) s.lang = String(msg.lang);
          if (msg.matchLangMode) s.matchLangMode = msg.matchLangMode === "same" ? "same" : "all";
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
          this.leaveRoom(clientId);
          return;
        }

        if (msg.type === "chat_msg") {
          const text = String(msg.text || "").trim().slice(0, 300);
          if (!text || !s.partnerId) return;
          const partner = this.sessions.get(s.partnerId);
          if (partner && partner.roomId === s.roomId) {
            this.sendJson(partner.ws, {
              type: "chat_msg",
              senderNick: s.nick,
              text
            });
          }
          return;
        }

        if (msg.type === "typing") {
          if (!s.partnerId) return;
          const partner = this.sessions.get(s.partnerId);
          if (partner && partner.roomId === s.roomId) {
            this.sendJson(partner.ws, {
              type: "typing",
              isTyping: Boolean(msg.isTyping)
            });
          }
        }
      });

      server.addEventListener("close", () => this.cleanupSession(clientId, server));
      server.addEventListener("error", () => this.cleanupSession(clientId, server));

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response(JSON.stringify({ ok: true, mode: "durable-object" }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*"
      }
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (!env.MATCH_HUB) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "MISSING_MATCH_HUB_BINDING",
          message: "Durable Object binding MATCH_HUB is not configured."
        }),
        {
          status: 500,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*"
          }
        }
      );
    }

    const id = env.MATCH_HUB.idFromName("global-hub");
    const stub = env.MATCH_HUB.get(id);
    return stub.fetch(request);
  }
};
