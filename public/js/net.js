import { GameEngine } from '../shared/engine.js?v=12';
import { SIM_HZ, SIM_DT } from '../shared/constants.js?v=12';
import { FACTIONS_BY_ID } from '../shared/factions.js?v=12';

const PEER_PREFIX = 'mechaswarm-room-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

export class PeerMultiplayer {
  constructor(handlers) {
    this.handlers = handlers;
    this.peer = null;
    this.conn = null;
    this.role = null; // 'host' | 'guest'
    this.roomCode = null;
    this.players = []; // [{ role, name, factionId, ready }]
    this.engine = null;
    this.simTimer = null;
    this.inMatch = false;
  }

  _requirePeer() {
    if (!window.Peer) {
      this.handlers.onError?.('ספריית הרשת PeerJS לא נטענה.');
      return false;
    }
    return true;
  }

  disconnect() {
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    if (this.conn) {
      try { this.conn.close(); } catch {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.role = null;
    this.roomCode = null;
    this.players = [];
    this.engine = null;
    this.inMatch = false;
    this.handlers.onStatus?.('לא מחובר', false);
  }

  createRoom(name, factionId) {
    if (!this._requirePeer()) return;
    this.disconnect();

    this.role = 'host';
    this.roomCode = genRoomCode();
    this.players = [
      { role: 'host', name: name || 'Commander 1', factionId, ready: true }
    ];

    this.handlers.onStatus?.('יוצר חדר...', false);
    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    this.peer = new window.Peer(peerId, { config: ICE_CONFIG });

    this.peer.on('open', () => {
      this.handlers.onStatus?.('מחובר — ממתין לחבר', true);
      this._emitLobbyUpdate();
    });

    this.peer.on('connection', (conn) => {
      if (this.conn && this.conn.open) {
        conn.close();
        return;
      }
      this.conn = conn;
      this._wireHostConn(conn);
    });

    this.peer.on('error', (err) => {
      if (err?.type === 'unavailable-id') {
        // Retry with another room code if collision occurs
        this.createRoom(name, factionId);
        return;
      }
      this.handlers.onError?.(`שגיאת חיבור: ${err?.message || err?.type || 'לא ידועה'}`);
      this.handlers.onStatus?.('שגיאת חיבור', false);
    });
  }

  joinRoom(code, name, factionId) {
    if (!this._requirePeer()) return;
    const cleanCode = String(code || '').toUpperCase().trim();
    if (!cleanCode) {
      this.handlers.onError?.('הזן קוד חדר תקין.');
      return;
    }

    this.disconnect();
    this.role = 'guest';
    this.roomCode = cleanCode;
    this.handlers.onStatus?.(`מתחבר לחדר ${cleanCode}...`, false);

    this.peer = new window.Peer({ config: ICE_CONFIG });

    this.peer.on('open', () => {
      const conn = this.peer.connect(`${PEER_PREFIX}${cleanCode}`, {
        reliable: true,
        serialization: 'json'
      });
      this.conn = conn;
      this._wireGuestConn(conn, name || 'Commander 2', factionId);
    });

    this.peer.on('error', (err) => {
      const msg = err?.type === 'peer-unavailable'
        ? `החדר ${cleanCode} לא נמצא או שהמארח סגר אותו.`
        : `שגיאת חיבור: ${err?.message || err?.type || 'רשת'}`;
      this.handlers.onError?.(msg);
      this.handlers.onStatus?.('לא מחובר', false);
    });
  }

  _wireHostConn(conn) {
    conn.on('open', () => {
      this.handlers.onStatus?.('חבר מחובר לחדר!', true);
      this._emitLobbyUpdate();
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      switch (msg.type) {
        case 'hello': {
          const guestSlot = {
            role: 'guest',
            name: String(msg.name || 'Commander 2').slice(0, 20),
            factionId: FACTIONS_BY_ID[msg.factionId] ? msg.factionId : 'ironclads',
            ready: false
          };
          this.players = [this.players[0], guestSlot];
          this._emitLobbyUpdate();
          break;
        }
        case 'select_faction': {
          if (this.players[1] && FACTIONS_BY_ID[msg.factionId]) {
            this.players[1].factionId = msg.factionId;
            this._emitLobbyUpdate();
          }
          break;
        }
        case 'set_ready': {
          if (this.players[1]) {
            this.players[1].ready = Boolean(msg.ready);
            this._emitLobbyUpdate();
          }
          break;
        }
        case 'cmd': {
          if (this.engine && this.inMatch) {
            const res = this.engine.issueCommand(1, msg.cmd);
            if (!res.ok && res.error) {
              this._send({ type: 'cmd_error', message: res.error });
            }
          }
          break;
        }
        case 'forfeit': {
          if (this.engine && this.engine.winner === null) {
            this.engine.winner = 0;
            this.engine.winReason = `${this.players[1]?.name ?? 'האורח'} פרש מהקרב.`;
            this._pushMatchSnapshots();
          }
          break;
        }
      }
    });

    conn.on('close', () => {
      if (this.inMatch && this.engine && this.engine.winner === null) {
        this.engine.winner = 0;
        this.engine.winReason = `${this.players[1]?.name ?? 'היריב'} התנתק מהמשחק.`;
        this._pushMatchSnapshots();
      } else {
        this.players = this.players.slice(0, 1);
        this.handlers.onStatus?.('מחובר — ממתין לחבר', true);
        this._emitLobbyUpdate();
      }
      this.conn = null;
    });
  }

  _wireGuestConn(conn, name, factionId) {
    conn.on('open', () => {
      this.handlers.onStatus?.(`מחובר לחדר ${this.roomCode}!`, true);
      conn.send({ type: 'hello', name, factionId });
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      switch (msg.type) {
        case 'lobby_update':
          this.players = msg.players || [];
          this.handlers.onLobbyUpdate?.({
            code: msg.code,
            isHost: false,
            players: this.players
          });
          break;
        case 'match_start':
          this.inMatch = true;
          this.handlers.onMatchStart?.({
            playerId: 1,
            map: msg.map,
            factions: msg.factions,
            names: msg.names
          });
          break;
        case 'state':
          this.handlers.onSnapshot?.(msg.snapshot);
          break;
        case 'cmd_error':
          this.handlers.onCmdError?.(msg.message);
          break;
      }
    });

    conn.on('close', () => {
      this.handlers.onStatus?.('החיבור למארח נותק', false);
      if (this.inMatch) {
        this.handlers.onError?.('המארח התנתק מהקרב.');
      }
    });
  }

  _send(payload) {
    if (this.conn && this.conn.open) {
      this.conn.send(payload);
    }
  }

  _emitLobbyUpdate() {
    this.handlers.onLobbyUpdate?.({
      code: this.roomCode,
      isHost: this.role === 'host',
      players: this.players
    });
    if (this.role === 'host') {
      this._send({
        type: 'lobby_update',
        code: this.roomCode,
        players: this.players
      });
    }
  }

  updateFaction(factionId) {
    if (!FACTIONS_BY_ID[factionId]) return;
    if (this.role === 'host' && this.players[0]) {
      this.players[0].factionId = factionId;
      this._emitLobbyUpdate();
    } else if (this.role === 'guest') {
      this._send({ type: 'select_faction', factionId });
    }
  }

  toggleReady() {
    if (this.role === 'guest') {
      const me = this.players[1];
      const next = !me?.ready;
      this._send({ type: 'set_ready', ready: next });
    }
  }

  startMatch() {
    if (this.role !== 'host') return;
    if (this.players.length < 2 || !this.conn?.open) {
      this.handlers.onError?.('ממתין שחבר יצטרף לחדר לפני התחלת הקרב.');
      return;
    }

    const seed = Math.floor(Math.random() * 1000000);
    const p0 = this.players[0];
    const p1 = this.players[1];
    this.engine = new GameEngine({
      seed,
      factions: [p0.factionId, p1.factionId],
      names: [p0.name, p1.name]
    });
    this.inMatch = true;

    this._send({
      type: 'match_start',
      playerId: 1,
      map: this.engine.map,
      factions: [p0.factionId, p1.factionId],
      names: [p0.name, p1.name]
    });

    this.handlers.onMatchStart?.({
      playerId: 0,
      map: this.engine.map,
      factions: [p0.factionId, p1.factionId],
      names: [p0.name, p1.name]
    });

    this._pushMatchSnapshots();

    let netTick = 0;
    this.simTimer = setInterval(() => {
      if (!this.engine) return;
      this.engine.step(SIM_DT);
      this.handlers.onSnapshot?.(this.engine.getSnapshotForPlayer(0));
      netTick++;
      // Send snapshots to Guest at ~10 Hz (plus immediately on match end)
      if (netTick % 2 === 0 || this.engine.winner !== null) {
        this._send({ type: 'state', snapshot: this.engine.getSnapshotForPlayer(1) });
      }
      if (this.engine.winner !== null) {
        clearInterval(this.simTimer);
        this.simTimer = null;
      }
    }, Math.round(1000 / SIM_HZ));
  }

  _pushMatchSnapshots() {
    if (!this.engine) return;
    this.handlers.onSnapshot?.(this.engine.getSnapshotForPlayer(0));
    this._send({ type: 'state', snapshot: this.engine.getSnapshotForPlayer(1) });
  }

  sendCommand(cmd) {
    if (!this.inMatch) return;
    if (this.role === 'host' && this.engine) {
      const res = this.engine.issueCommand(0, cmd);
      if (!res.ok && res.error) {
        this.engine._pushAlert(0, res.error, 'danger');
      }
    } else if (this.role === 'guest') {
      this._send({ type: 'cmd', cmd });
    }
  }

  forfeit() {
    if (this.role === 'host' && this.engine && this.engine.winner === null) {
      this.engine.winner = 1;
      this.engine.winReason = `${this.players[0]?.name ?? 'המארח'} פרש מהקרב.`;
      this._pushMatchSnapshots();
    } else if (this.role === 'guest') {
      this._send({ type: 'forfeit' });
    }
  }
}
