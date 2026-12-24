// Cloudflare Worker + Durable Object (1 GameRoom DO per 4-character Room Code)
import { DurableObject } from 'cloudflare:workers';
import CARDS from '../public/js/cards.js';
import ENGINE from '../public/js/engine.js';

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function randomId(prefix) {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await this.ctx.storage.get('room')) || null;
    });
  }

  async _persist() {
    if (this.room) {
      await this.ctx.storage.put('room', this.room);
    } else {
      await this.ctx.storage.delete('room');
    }
  }

  _send(ws, obj) {
    try {
      ws.send(JSON.stringify(obj));
    } catch {}
  }

  _getClientId(ws) {
    try {
      const att = ws.deserializeAttachment();
      return att && att.clientId;
    } catch {
      return null;
    }
  }

  _getSortedLeaderboard() {
    return Object.values((this.room && this.room.scores) || {}).sort((a, b) => b.wins - a.wins);
  }

  _recordWinnerIfNeeded() {
    const g = this.room && this.room.game;
    if (!g || g.phase !== 'gameover' || !g.winnerId || this.room.winRecorded) return;
    this.room.winRecorded = true;
    const w = ENGINE.getPlayer(g, g.winnerId);
    if (!w) return;
    if (!this.room.scores) this.room.scores = {};
    const key = `${w.avatar}_${w.name}`;
    if (!this.room.scores[key]) this.room.scores[key] = { name: w.name, avatar: w.avatar, wins: 0 };
    this.room.scores[key].wins += 1;
  }

  _broadcastLobby() {
    if (!this.room) return;
    const info = {
      code: this.room.code,
      hostId: this.room.hostId,
      status: this.room.game ? 'playing' : 'lobby',
      settings: this.room.settings || { heroMode: true, mysteryMode: true, turnTimerSec: 30 },
      leaderboard: this._getSortedLeaderboard(),
      players: this.room.members.map((m) => ({
        id: m.id,
        name: m.name,
        avatar: m.avatar,
        isAI: m.isAI,
      })),
    };
    for (const ws of this.ctx.getWebSockets()) {
      const cid = this._getClientId(ws);
      if (cid) this._send(ws, { type: 'room_update', room: info, yourId: cid });
    }
  }

  async _broadcastGameState() {
    if (!this.room || !this.room.game) return;
    this._recordWinnerIfNeeded();
    const leaderboard = this._getSortedLeaderboard();
    for (const ws of this.ctx.getWebSockets()) {
      const cid = this._getClientId(ws);
      if (cid) {
        this._send(ws, {
          type: 'game_state',
          state: ENGINE.getStateForViewer(this.room.game, cid),
          yourId: cid,
          hostId: this.room.hostId,
          roomCode: this.room.code,
          leaderboard,
        });
      }
    }
    await this._scheduleBotAlarmIfNeeded();
  }

  async _scheduleBotAlarmIfNeeded() {
    const g = this.room && this.room.game;
    if (!g || g.phase !== 'playing') return;
    let needsBot = false;
    if (g.pending) {
      const targetId =
        g.pending.type === 'just_say_no'
          ? g.pending.responderId
          : g.pending.type === 'pay'
          ? g.pending.payerId
          : g.pending.playerId;
      const p = ENGINE.getPlayer(g, targetId);
      if (p && p.isAI) needsBot = true;
    } else {
      const cur = ENGINE.getCurrentPlayer(g);
      if (cur && cur.isAI) needsBot = true;
    }
    if (needsBot) {
      await this.ctx.storage.setAlarm(Date.now() + 950);
    } else if (g.turnDeadline) {
      await this.ctx.storage.setAlarm(Math.max(Date.now() + 500, g.turnDeadline + 250));
    }
  }

  async alarm() {
    if (!this.room || !this.room.game || this.room.game.phase !== 'playing') return;
    const g = this.room.game;
    let acted = ENGINE.stepAI(g);
    if (!acted && g.turnDeadline && Date.now() >= g.turnDeadline) {
      acted = ENGINE.forceTimeout(g);
    }
    if (acted) {
      await this._persist();
      await this._broadcastGameState();
    }
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }
    const url = new URL(request.url);
    const roomCode = (url.searchParams.get('room') || 'GAME').toUpperCase().slice(0, 4);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const clientId = randomId('p');

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ clientId, roomCode });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    let msg;
    try {
      msg = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }
    const att = ws.deserializeAttachment() || {};
    const clientId = att.clientId;
    const roomCode = att.roomCode;

    if (msg.type === 'create_room') {
      const member = {
        id: clientId,
        name: String(msg.name || '小富翁').slice(0, 16),
        avatar: msg.avatar || '🐱',
        isAI: false,
      };
      this.room = {
        code: roomCode,
        hostId: clientId,
        members: [member],
        settings: { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 },
        scores: {},
        winRecorded: false,
        game: null,
      };
      await this._persist();
      this._broadcastLobby();
      return;
    }

    if (msg.type === 'join_room') {
      if (!this.room) {
        this._send(ws, { type: 'error', messageZh: '搵唔到呢個房間號碼呀！', messageEn: 'Room code not found!' });
        return;
      }
      if (this.room.game) {
        this._send(ws, { type: 'error', messageZh: '呢間房已經開始咗遊戲！', messageEn: 'Game already started in this room!' });
        return;
      }
      if (this.room.members.length >= 4) {
        this._send(ws, { type: 'error', messageZh: '房間滿咗啦 (最多4人)！', messageEn: 'Room is full (max 4 players)!' });
        return;
      }
      if (!this.room.members.some((m) => m.id === clientId)) {
        this.room.members.push({
          id: clientId,
          name: String(msg.name || '小朋友').slice(0, 16),
          avatar: msg.avatar || '🐶',
          isAI: false,
        });
      }
      await this._persist();
      this._broadcastLobby();
      return;
    }

    if (!this.room) return;

    if (msg.type === 'add_bot' && this.room.hostId === clientId && !this.room.game) {
      if (this.room.members.length >= 4) return;
      const usedAvatars = new Set(this.room.members.map((m) => m.avatar));
      const pick = CARDS.AVATARS.find((a) => !usedAvatars.has(a.emoji)) || CARDS.AVATARS[0];
      this.room.members.push({
        id: randomId('bot'),
        name: pick.nameZh,
        avatar: pick.emoji,
        isAI: true,
      });
      await this._persist();
      this._broadcastLobby();
      return;
    }

    if (msg.type === 'remove_bot' && this.room.hostId === clientId && !this.room.game) {
      this.room.members = this.room.members.filter((m) => m.id !== msg.botId);
      await this._persist();
      this._broadcastLobby();
      return;
    }

    if (msg.type === 'update_settings' && this.room.hostId === clientId && !this.room.game) {
      const cur = this.room.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
      this.room.settings = {
        heroMode: msg.heroMode !== undefined ? !!msg.heroMode : cur.heroMode,
        mysteryMode: msg.mysteryMode !== undefined ? !!msg.mysteryMode : cur.mysteryMode,
        expansionMode: msg.expansionMode !== undefined ? !!msg.expansionMode : cur.expansionMode,
        turnTimerSec: msg.turnTimerSec !== undefined ? Number(msg.turnTimerSec) : cur.turnTimerSec,
      };
      await this._persist();
      this._broadcastLobby();
      return;
    }

    if ((msg.type === 'start_game' || msg.type === 'play_again') && this.room.hostId === clientId) {
      if (this.room.members.length < 2) {
        this._send(ws, {
          type: 'error',
          messageZh: '至少要 2 位玩家先可以開始！(可以加 AI 機械人)',
          messageEn: 'Need at least 2 players to start! (You can add an AI bot)',
        });
        return;
      }
      const s = this.room.settings || { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 };
      this.room.winRecorded = false;
      this.room.game = ENGINE.createGame(this.room.members, {
        aiDifficulty: msg.aiDifficulty || 'easy',
        heroMode: s.heroMode,
        mysteryMode: s.mysteryMode,
        expansionMode: s.expansionMode !== false,
        turnTimerSec: s.turnTimerSec,
      });
      await this._persist();
      await this._broadcastGameState();
      return;
    }

    if (msg.type === 'emoji') {
      const sender = this.room.members.find((m) => m.id === clientId);
      if (!sender) return;
      const emoji = String(msg.emoji || '🎉').slice(0, 4);
      for (const sock of this.ctx.getWebSockets()) {
        this._send(sock, {
          type: 'emoji',
          playerId: sender.id,
          name: sender.name,
          avatar: sender.avatar,
          emoji,
        });
      }
      return;
    }

    if (msg.type === 'action' && this.room.game) {
      const g = this.room.game;
      let res = { ok: false, error: 'Unknown action' };
      if (msg.action === 'play_card') res = ENGINE.playCard(g, clientId, msg.cardUid, msg.opts || {});
      else if (msg.action === 'flip_wildcard') res = ENGINE.flipWildcard(g, clientId, msg.cardUid, msg.color);
      else if (msg.action === 'respond_just_say_no') res = ENGINE.respondJustSayNo(g, clientId, msg.useCard === 'reflect' ? 'reflect' : !!msg.useCard);
      else if (msg.action === 'submit_payment') res = ENGINE.submitPayment(g, clientId, msg.selectedUids || []);
      else if (msg.action === 'end_turn') res = ENGINE.endTurn(g, clientId);
      else if (msg.action === 'submit_discard') res = ENGINE.submitDiscard(g, clientId, msg.cardUids || []);

      if (!res.ok) {
        this._send(ws, { type: 'error', messageZh: res.error, messageEn: res.error });
      } else {
        await this._persist();
        await this._broadcastGameState();
      }
    }
  }

  async webSocketClose(ws) {
    if (!this.room) return;
    const clientId = this._getClientId(ws);
    const member = this.room.members.find((m) => m.id === clientId);
    if (!member) return;

    if (!this.room.game) {
      this.room.members = this.room.members.filter((m) => m.id !== clientId);
      if (this.room.members.filter((m) => !m.isAI).length === 0) {
        this.room = null;
        await this._persist();
      } else {
        if (this.room.hostId === clientId) {
          const nextHuman = this.room.members.find((m) => !m.isAI);
          if (nextHuman) this.room.hostId = nextHuman.id;
        }
        await this._persist();
        this._broadcastLobby();
      }
    } else {
      member.isAI = true;
      const gp = ENGINE.getPlayer(this.room.game, clientId);
      if (gp) {
        gp.isAI = true;
        gp.name = `${gp.name} (🤖)`;
      }
      await this._persist();
      await this._broadcastGameState();
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Endpoint to generate a fresh 4-char room code
    if (url.pathname === '/api/new-room') {
      return Response.json({ code: randomRoomCode() });
    }

    // WebSocket route -> 1 Durable Object per Room Code
    if (url.pathname === '/ws' || request.headers.get('Upgrade') === 'websocket') {
      const code = (url.searchParams.get('room') || randomRoomCode()).toUpperCase().slice(0, 4);
      const stub = env.GAME_ROOM.getByName(code);
      return stub.fetch(request);
    }

    // Serve static frontend assets
    return env.ASSETS.fetch(request);
  },
};
