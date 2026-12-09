import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { GameEngine } from '../shared/engine.js';
import { SIM_HZ, SIM_DT } from '../shared/constants.js';
import { FACTIONS_BY_ID } from '../shared/factions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SHARED_DIR = path.join(ROOT_DIR, 'shared');
const THREE_DIR = path.join(ROOT_DIR, 'node_modules', 'three');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function safeResolve(baseDir, relPath) {
  const clean = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(baseDir, clean);
  if (!full.startsWith(baseDir)) return null;
  return full;
}

function sendJson(ws, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

export function createServer(port = Number(process.env.PORT ?? 3000)) {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    let pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, lobbies: lobbies.size, matches: matches.size }));
      return;
    }

    let filePath = null;
    if (pathname.startsWith('/shared/')) {
      filePath = safeResolve(SHARED_DIR, pathname.slice('/shared/'.length));
    } else if (pathname.startsWith('/vendor/three/')) {
      filePath = safeResolve(THREE_DIR, pathname.slice('/vendor/three/'.length));
    } else {
      if (pathname === '/') pathname = '/index.html';
      filePath = safeResolve(PUBLIC_DIR, pathname.slice(1));
    }

    if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  const wss = new WebSocketServer({ server });

  const clients = new Map(); // ws -> { id, name, factionId, lobbyCode, matchId, playerIndex }
  const lobbies = new Map(); // code -> { code, hostId, players: [{ clientId, name, factionId, ready }], started }
  const matches = new Map(); // matchId -> { id, engine, clients: [ws0, ws1], interval }
  let quickQueue = [];       // array of ws waiting for quickmatch
  let nextClientId = 1;
  let nextMatchId = 1;

  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return lobbies.has(code) ? genCode() : code;
  }

  function broadcastLobbies() {
    const list = [];
    for (const l of lobbies.values()) {
      if (!l.started && l.players.length < 2) {
        list.push({
          code: l.code,
          hostName: l.players[0]?.name ?? 'Commander',
          hostFaction: l.players[0]?.factionId ?? 'swarmers',
          count: l.players.length
        });
      }
    }
    for (const ws of clients.keys()) {
      sendJson(ws, { type: 'lobbies_list', lobbies: list });
    }
  }

  function broadcastLobbyState(lobby) {
    for (const slot of lobby.players) {
      const ws = findClientWs(slot.clientId);
      if (ws) {
        sendJson(ws, {
          type: 'lobby_update',
          lobby: {
            code: lobby.code,
            hostId: lobby.hostId,
            players: lobby.players
          }
        });
      }
    }
  }

  function findClientWs(clientId) {
    for (const [ws, meta] of clients.entries()) {
      if (meta.id === clientId) return ws;
    }
    return null;
  }

  function leaveCurrentLobby(ws) {
    const meta = clients.get(ws);
    if (!meta || !meta.lobbyCode) return;
    const lobby = lobbies.get(meta.lobbyCode);
    meta.lobbyCode = null;
    if (!lobby) return;
    lobby.players = lobby.players.filter((p) => p.clientId !== meta.id);
    if (lobby.players.length === 0) {
      lobbies.delete(lobby.code);
    } else {
      lobby.hostId = lobby.players[0].clientId;
      broadcastLobbyState(lobby);
    }
    broadcastLobbies();
  }

  function startMatchBetween(ws0, ws1) {
    const m0 = clients.get(ws0);
    const m1 = clients.get(ws1);
    if (!m0 || !m1) return;

    const matchId = `m_${nextMatchId++}`;
    const seed = Math.floor(Math.random() * 1000000);
    const f0 = FACTIONS_BY_ID[m0.factionId] ? m0.factionId : 'swarmers';
    const f1 = FACTIONS_BY_ID[m1.factionId] ? m1.factionId : 'ironclads';

    const engine = new GameEngine({
      seed,
      factions: [f0, f1],
      names: [m0.name, m1.name]
    });

    m0.matchId = matchId;
    m0.playerIndex = 0;
    m1.matchId = matchId;
    m1.playerIndex = 1;

    const match = {
      id: matchId,
      engine,
      clients: [ws0, ws1],
      interval: null
    };
    matches.set(matchId, match);

    for (let idx = 0; idx < 2; idx++) {
      sendJson(match.clients[idx], {
        type: 'match_start',
        matchId,
        playerId: idx,
        seed,
        map: engine.map,
        factions: [f0, f1],
        names: [m0.name, m1.name]
      });
      sendJson(match.clients[idx], {
        type: 'state',
        snapshot: engine.getSnapshotForPlayer(idx)
      });
    }

    match.interval = setInterval(() => {
      engine.step(SIM_DT);
      for (let idx = 0; idx < 2; idx++) {
        const ws = match.clients[idx];
        if (ws && ws.readyState === 1) {
          sendJson(ws, {
            type: 'state',
            snapshot: engine.getSnapshotForPlayer(idx)
          });
        }
      }
      if (engine.winner !== null) {
        clearInterval(match.interval);
        match.interval = null;
      }
    }, Math.round(1000 / SIM_HZ));
  }

  wss.on('connection', (ws) => {
    const id = `c_${nextClientId++}`;
    clients.set(ws, {
      id,
      name: `Commander_${id.slice(2)}`,
      factionId: 'swarmers',
      lobbyCode: null,
      matchId: null,
      playerIndex: 0
    });

    sendJson(ws, { type: 'welcome', clientId: id });
    broadcastLobbies();

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      const meta = clients.get(ws);
      if (!meta) return;

      if (msg.name && typeof msg.name === 'string') {
        meta.name = msg.name.trim().slice(0, 20) || meta.name;
      }
      if (msg.factionId && FACTIONS_BY_ID[msg.factionId]) {
        meta.factionId = msg.factionId;
      }

      switch (msg.type) {
        case 'list_lobbies': {
          broadcastLobbies();
          break;
        }

        case 'find_match': {
          leaveCurrentLobby(ws);
          quickQueue = quickQueue.filter((q) => q !== ws && q.readyState === 1);
          quickQueue.push(ws);
          sendJson(ws, { type: 'queue_status', queued: true, position: quickQueue.length });
          if (quickQueue.length >= 2) {
            const p0 = quickQueue.shift();
            const p1 = quickQueue.shift();
            startMatchBetween(p0, p1);
          }
          break;
        }

        case 'cancel_match': {
          quickQueue = quickQueue.filter((q) => q !== ws);
          sendJson(ws, { type: 'queue_status', queued: false });
          break;
        }

        case 'create_lobby': {
          leaveCurrentLobby(ws);
          quickQueue = quickQueue.filter((q) => q !== ws);
          const code = genCode();
          const lobby = {
            code,
            hostId: meta.id,
            started: false,
            players: [{ clientId: meta.id, name: meta.name, factionId: meta.factionId, ready: true }]
          };
          lobbies.set(code, lobby);
          meta.lobbyCode = code;
          broadcastLobbyState(lobby);
          broadcastLobbies();
          break;
        }

        case 'join_lobby': {
          const code = String(msg.code || '').toUpperCase().trim();
          const lobby = lobbies.get(code);
          if (!lobby || lobby.started || lobby.players.length >= 2) {
            sendJson(ws, { type: 'error', message: 'Lobby unavailable or full.' });
            return;
          }
          leaveCurrentLobby(ws);
          quickQueue = quickQueue.filter((q) => q !== ws);
          meta.lobbyCode = code;
          lobby.players.push({ clientId: meta.id, name: meta.name, factionId: meta.factionId, ready: false });
          broadcastLobbyState(lobby);
          broadcastLobbies();
          break;
        }

        case 'leave_lobby': {
          leaveCurrentLobby(ws);
          break;
        }

        case 'select_faction': {
          if (FACTIONS_BY_ID[msg.factionId]) {
            meta.factionId = msg.factionId;
          }
          if (meta.lobbyCode) {
            const lobby = lobbies.get(meta.lobbyCode);
            if (lobby) {
              const slot = lobby.players.find((p) => p.clientId === meta.id);
              if (slot) slot.factionId = meta.factionId;
              broadcastLobbyState(lobby);
              broadcastLobbies();
            }
          }
          break;
        }

        case 'set_ready': {
          if (meta.lobbyCode) {
            const lobby = lobbies.get(meta.lobbyCode);
            if (lobby) {
              const slot = lobby.players.find((p) => p.clientId === meta.id);
              if (slot) slot.ready = Boolean(msg.ready);
              broadcastLobbyState(lobby);
            }
          }
          break;
        }

        case 'start_match': {
          if (!meta.lobbyCode) return;
          const lobby = lobbies.get(meta.lobbyCode);
          if (!lobby || lobby.hostId !== meta.id || lobby.players.length < 2) {
            sendJson(ws, { type: 'error', message: 'Need 2 players in lobby to start.' });
            return;
          }
          lobby.started = true;
          const ws0 = findClientWs(lobby.players[0].clientId);
          const ws1 = findClientWs(lobby.players[1].clientId);
          lobbies.delete(lobby.code);
          broadcastLobbies();
          if (ws0 && ws1) {
            startMatchBetween(ws0, ws1);
          }
          break;
        }

        case 'cmd': {
          if (!meta.matchId) return;
          const match = matches.get(meta.matchId);
          if (!match) return;
          const res = match.engine.issueCommand(meta.playerIndex, msg.cmd);
          if (!res.ok && res.error) {
            sendJson(ws, { type: 'cmd_error', message: res.error });
          }
          break;
        }

        case 'forfeit': {
          if (!meta.matchId) return;
          const match = matches.get(meta.matchId);
          if (!match || match.engine.winner !== null) return;
          match.engine.winner = meta.playerIndex === 0 ? 1 : 0;
          match.engine.winReason = `${meta.name} surrendered the battlefield.`;
          break;
        }
      }
    });

    ws.on('close', () => {
      const meta = clients.get(ws);
      quickQueue = quickQueue.filter((q) => q !== ws);
      if (meta?.lobbyCode) leaveCurrentLobby(ws);
      if (meta?.matchId) {
        const match = matches.get(meta.matchId);
        if (match && match.engine.winner === null) {
          match.engine.winner = meta.playerIndex === 0 ? 1 : 0;
          match.engine.winReason = `${meta.name} disconnected.`;
          const otherWs = match.clients[meta.playerIndex === 0 ? 1 : 0];
          if (otherWs && otherWs.readyState === 1) {
            sendJson(otherWs, {
              type: 'state',
              snapshot: match.engine.getSnapshotForPlayer(meta.playerIndex === 0 ? 1 : 0)
            });
          }
        }
        if (match?.interval) clearInterval(match.interval);
        matches.delete(meta.matchId);
      }
      clients.delete(ws);
    });
  });

  return {
    server,
    wss,
    start() {
      return new Promise((resolve) => {
        server.listen(port, () => resolve(server.address().port));
      });
    },
    close() {
      for (const m of matches.values()) {
        if (m.interval) clearInterval(m.interval);
      }
      matches.clear();
      wss.close();
      return new Promise((resolve) => server.close(resolve));
    }
  };
}

// Run standalone if invoked directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const srv = createServer();
  srv.start().then((actualPort) => {
    console.log(`מלחמת Biobots server running at http://localhost:${actualPort}`);
  });
}
