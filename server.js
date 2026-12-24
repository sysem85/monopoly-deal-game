// Monopoly Deal Kids - Zero-Dependency HTTP + WebSocket Multiplayer Server
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const CARDS = require('./public/js/cards.js');
const ENGINE = require('./public/js/engine.js');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// --- Minimal RFC 6455 WebSocket Wrapper ---
class SimpleWS {
  constructor(socket) {
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    this.closed = false;
    this.listeners = { message: [], close: [] };

    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => this._emitClose());
    socket.on('error', () => this._emitClose());
  }

  on(event, fn) {
    if (this.listeners[event]) this.listeners[event].push(fn);
  }

  _emitClose() {
    if (this.closed) return;
    this.closed = true;
    for (const fn of this.listeners.close) fn();
  }

  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 2) {
      const firstByte = this.buffer[0];
      const secondByte = this.buffer[1];
      const opcode = firstByte & 0x0f;
      const masked = (secondByte & 0x80) !== 0;
      let payloadLen = secondByte & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        payloadLen = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (this.buffer.length < offset + maskLen + payloadLen) return;

      const maskKey = masked ? this.buffer.subarray(offset, offset + 4) : null;
      offset += maskLen;
      const payload = Buffer.from(this.buffer.subarray(offset, offset + payloadLen));
      this.buffer = this.buffer.subarray(offset + payloadLen);

      if (masked && maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        // Close
        this.close();
        return;
      } else if (opcode === 0x9) {
        // Ping -> Pong
        this._sendRaw(0x0a, payload);
      } else if (opcode === 0x1) {
        // Text frame
        const text = payload.toString('utf8');
        for (const fn of this.listeners.message) fn(text);
      }
    }
  }

  _sendRaw(opcode, payloadBuf) {
    if (this.closed || this.socket.destroyed) return;
    const len = payloadBuf.length;
    let header;
    if (len < 126) {
      header = Buffer.alloc(2);
      header[0] = 0x80 | opcode;
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    try {
      this.socket.write(Buffer.concat([header, payloadBuf]));
    } catch {
      this._emitClose();
    }
  }

  sendJSON(obj) {
    const buf = Buffer.from(JSON.stringify(obj), 'utf8');
    this._sendRaw(0x1, buf);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    try {
      this.socket.end();
    } catch {}
    for (const fn of this.listeners.close) fn();
  }
}

// --- Multiplayer Room Manager ---
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getRoomLobbyInfo(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.game ? 'playing' : 'lobby',
    settings: room.settings,
    leaderboard: getSortedLeaderboard(room),
    players: room.members.map((m) => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar,
      isAI: m.isAI,
    })),
  };
}

function getSortedLeaderboard(room) {
  return Object.values(room.scores || {}).sort((a, b) => b.wins - a.wins);
}

function recordWinnerIfNeeded(room) {
  const g = room.game;
  if (!g || g.phase !== 'gameover' || !g.winnerId || room.winRecorded) return;
  room.winRecorded = true;
  const w = ENGINE.getPlayer(g, g.winnerId);
  if (!w) return;
  if (!room.scores) room.scores = {};
  const key = `${w.avatar}_${w.name}`;
  if (!room.scores[key]) room.scores[key] = { name: w.name, avatar: w.avatar, wins: 0 };
  room.scores[key].wins += 1;
}

function broadcastRoomLobby(room) {
  const info = getRoomLobbyInfo(room);
  for (const m of room.members) {
    if (m.ws && !m.ws.closed) {
      m.ws.sendJSON({ type: 'room_update', room: info, yourId: m.id });
    }
  }
}

function broadcastGameState(room) {
  if (!room.game) return;
  recordWinnerIfNeeded(room);
  const leaderboard = getSortedLeaderboard(room);
  for (const m of room.members) {
    if (m.ws && !m.ws.closed) {
      m.ws.sendJSON({
        type: 'game_state',
        state: ENGINE.getStateForViewer(room.game, m.id),
        yourId: m.id,
        hostId: room.hostId,
        roomCode: room.code,
        leaderboard,
      });
    }
  }
  scheduleBotIfNeeded(room);
}

function scheduleBotIfNeeded(room) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  const g = room.game;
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
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (!room.game || room.game.phase !== 'playing') return;
      const acted = ENGINE.stepAI(room.game);
      if (acted) {
        broadcastGameState(room);
      }
    }, 1050);
  } else if (g.turnDeadline) {
    const delay = Math.max(500, g.turnDeadline - Date.now() + 250);
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (!room.game || room.game.phase !== 'playing') return;
      if (room.game.turnDeadline && Date.now() >= room.game.turnDeadline) {
        if (ENGINE.forceTimeout(room.game)) {
          broadcastGameState(room);
        }
      }
    }, delay);
  }
}

// --- HTTP Server ---
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': mime });
      res.end(data);
    });
  });
});

// --- WebSocket Upgrade Handler ---
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  const headers = [
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '\r\n',
  ];
  socket.write(headers.join('\r\n'));

  const ws = new SimpleWS(socket);
  const clientId = `p_${crypto.randomBytes(4).toString('hex')}`;
  let currentRoom = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === 'create_room') {
      const reqCode = String(msg.code || '').trim().toUpperCase().slice(0, 4);
      const code = reqCode.length === 4 && !rooms.has(reqCode) ? reqCode : generateRoomCode();
      const member = {
        id: clientId,
        name: String(msg.name || '小富翁').slice(0, 16),
        avatar: msg.avatar || '🐱',
        isAI: false,
        ws,
      };
      const room = {
        code,
        hostId: clientId,
        members: [member],
        settings: { heroMode: true, mysteryMode: true, expansionMode: true, turnTimerSec: 30 },
        scores: {},
        winRecorded: false,
        game: null,
        botTimer: null,
        turnTimer: null,
      };
      rooms.set(code, room);
      currentRoom = room;
      broadcastRoomLobby(room);
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        ws.sendJSON({ type: 'error', messageZh: '搵唔到呢個房間號碼呀！', messageEn: 'Room code not found!' });
        return;
      }
      if (room.game) {
        ws.sendJSON({ type: 'error', messageZh: '呢間房已經開始咗遊戲！', messageEn: 'Game already started in this room!' });
        return;
      }
      if (room.members.length >= 4) {
        ws.sendJSON({ type: 'error', messageZh: '房間滿咗啦 (最多4人)！', messageEn: 'Room is full (max 4 players)!' });
        return;
      }
      const member = {
        id: clientId,
        name: String(msg.name || '小朋友').slice(0, 16),
        avatar: msg.avatar || '🐶',
        isAI: false,
        ws,
      };
      room.members.push(member);
      currentRoom = room;
      broadcastRoomLobby(room);
      return;
    }

    if (!currentRoom) return;

    if (msg.type === 'add_bot' && currentRoom.hostId === clientId && !currentRoom.game) {
      if (currentRoom.members.length >= 4) return;
      const usedAvatars = new Set(currentRoom.members.map((m) => m.avatar));
      const pick = CARDS.AVATARS.find((a) => !usedAvatars.has(a.emoji)) || CARDS.AVATARS[0];
      currentRoom.members.push({
        id: `bot_${crypto.randomBytes(3).toString('hex')}`,
        name: pick.nameZh,
        avatar: pick.emoji,
        isAI: true,
        ws: null,
      });
      broadcastRoomLobby(currentRoom);
      return;
    }

    if (msg.type === 'remove_bot' && currentRoom.hostId === clientId && !currentRoom.game) {
      currentRoom.members = currentRoom.members.filter((m) => m.id !== msg.botId);
      broadcastRoomLobby(currentRoom);
      return;
    }

    if (msg.type === 'update_settings' && currentRoom.hostId === clientId && !currentRoom.game) {
      currentRoom.settings = {
        heroMode: msg.heroMode !== undefined ? !!msg.heroMode : currentRoom.settings.heroMode,
        mysteryMode: msg.mysteryMode !== undefined ? !!msg.mysteryMode : currentRoom.settings.mysteryMode,
        expansionMode: msg.expansionMode !== undefined ? !!msg.expansionMode : currentRoom.settings.expansionMode,
        turnTimerSec: msg.turnTimerSec !== undefined ? Number(msg.turnTimerSec) : currentRoom.settings.turnTimerSec,
      };
      broadcastRoomLobby(currentRoom);
      return;
    }

    if ((msg.type === 'start_game' || msg.type === 'play_again') && currentRoom.hostId === clientId) {
      if (currentRoom.members.length < 2) {
        ws.sendJSON({ type: 'error', messageZh: '至少要 2 位玩家先可以開始！(可以加 AI 機械人)', messageEn: 'Need at least 2 players to start! (You can add an AI bot)' });
        return;
      }
      currentRoom.winRecorded = false;
      currentRoom.game = ENGINE.createGame(currentRoom.members, {
        aiDifficulty: msg.aiDifficulty || 'easy',
        heroMode: currentRoom.settings.heroMode,
        mysteryMode: currentRoom.settings.mysteryMode,
        expansionMode: currentRoom.settings.expansionMode !== false,
        turnTimerSec: currentRoom.settings.turnTimerSec,
      });
      broadcastGameState(currentRoom);
      return;
    }

    if (msg.type === 'emoji') {
      const sender = currentRoom.members.find((m) => m.id === clientId);
      if (!sender) return;
      const emoji = String(msg.emoji || '🎉').slice(0, 4);
      for (const m of currentRoom.members) {
        if (m.ws && !m.ws.closed) {
          m.ws.sendJSON({
            type: 'emoji',
            playerId: sender.id,
            name: sender.name,
            avatar: sender.avatar,
            emoji,
          });
        }
      }
      return;
    }

    if (msg.type === 'action' && currentRoom.game) {
      const g = currentRoom.game;
      let res = { ok: false, error: 'Unknown action' };
      if (msg.action === 'play_card') {
        res = ENGINE.playCard(g, clientId, msg.cardUid, msg.opts || {});
      } else if (msg.action === 'flip_wildcard') {
        res = ENGINE.flipWildcard(g, clientId, msg.cardUid, msg.color);
      } else if (msg.action === 'respond_just_say_no') {
        res = ENGINE.respondJustSayNo(g, clientId, msg.useCard === 'reflect' ? 'reflect' : !!msg.useCard);
      } else if (msg.action === 'submit_payment') {
        res = ENGINE.submitPayment(g, clientId, msg.selectedUids || []);
      } else if (msg.action === 'end_turn') {
        res = ENGINE.endTurn(g, clientId);
      } else if (msg.action === 'submit_discard') {
        res = ENGINE.submitDiscard(g, clientId, msg.cardUids || []);
      }

      if (!res.ok) {
        ws.sendJSON({ type: 'error', messageZh: res.error, messageEn: res.error });
      } else {
        broadcastGameState(currentRoom);
      }
    }
  });

  ws.on('close', () => {
    if (!currentRoom) return;
    const room = currentRoom;
    const member = room.members.find((m) => m.id === clientId);
    if (!member) return;

    if (!room.game) {
      room.members = room.members.filter((m) => m.id !== clientId);
      if (room.members.filter((m) => !m.isAI).length === 0) {
        if (room.botTimer) clearTimeout(room.botTimer);
        rooms.delete(room.code);
      } else {
        if (room.hostId === clientId) {
          const nextHuman = room.members.find((m) => !m.isAI);
          if (nextHuman) room.hostId = nextHuman.id;
        }
        broadcastRoomLobby(room);
      }
    } else {
      // Mid-game disconnect: convert to AI so other kids aren't stuck!
      member.isAI = true;
      member.ws = null;
      const gp = ENGINE.getPlayer(room.game, clientId);
      if (gp) {
        gp.isAI = true;
        gp.name = `${gp.name} (🤖)`;
      }
      const humansLeft = room.members.filter((m) => !m.isAI && m.ws && !m.ws.closed);
      if (humansLeft.length === 0) {
        if (room.botTimer) clearTimeout(room.botTimer);
        rooms.delete(room.code);
      } else {
        broadcastGameState(room);
      }
    }
  });
});

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const addrs = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        addrs.push(net.address);
      }
    }
  }
  return addrs;
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎲 Monopoly Deal Kids Server running!`);
  console.log(`   👉 Local:   http://localhost:${PORT}`);
  for (const ip of getLanAddresses()) {
    console.log(`   👉 Wi-Fi:   http://${ip}:${PORT}`);
  }
  console.log('');
});
