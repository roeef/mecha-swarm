import { BUILDING_CATEGORIES, DIFFICULTIES, MAP_SIZE, HALF_MAP, SIM_DT } from '../shared/constants.js?v=13';
import { FACTION_LIST, FACTIONS_BY_ID, getBuildingDef } from '../shared/factions.js?v=13';
import { GameEngine } from '../shared/engine.js?v=13';
import { AIController } from '../shared/ai.js?v=13';
import { RTSRenderer } from './renderer.js?v=13';
import { FactionPreview3D, GameHUD } from './hud.js?v=13';
import { PeerMultiplayer } from './net.js?v=13';
import { sound } from './audio.js?v=13';

// App state
let selectedFactionId = 'swarmers';
let selectedDifficultyId = 'normal';
let matchMode = 'skirmish'; // 'skirmish' | 'multiplayer'
let inMatch = false;
let paused = false;

// Local PvE state
let engine = null;
let aiBot = null;
let localPlayerId = 0;
let latestSnapshot = null;
let currentMap = null;

// RTS Selection & Command state
const selectedIds = new Set();
const controlGroups = new Map();
let pendingBuildDef = null;
let pendingAbilityIdx = null;
let pendingHijackMode = false;
let isDraggingBox = false;
let dragStart = { x: 0, y: 0 };
let lastClickTime = 0;
let lastClickUnitDef = null;

const preview3D = new FactionPreview3D(document.getElementById('preview-canvas'));
const rtsRenderer = new RTSRenderer(
  document.getElementById('game-canvas'),
  document.getElementById('overlay-canvas')
);

const hud = new GameHUD({
  onSelectBuild(bDef) {
    sound.click();
    pendingBuildDef = bDef;
    pendingAbilityIdx = null;
    pendingHijackMode = false;
  },
  onTrainUnit(buildingId, unitDefId) {
    sound.click();
    sendCommand({ type: 'train', buildingId, unitDefId });
  },
  onResearch(buildingId, techId) {
    sound.click();
    sendCommand({ type: 'research', buildingId, techId });
  },
  onUnloadBunker(bunkerId) {
    sound.order();
    sendCommand({ type: 'unloadBunker', bunkerId });
  },
  onToggleBurrow() {
    sound.order();
    sendCommand({ type: 'toggleBurrow', unitIds: Array.from(selectedIds) });
  },
  onToggleCloak() {
    sound.order();
    sendCommand({ type: 'toggleCloak', unitIds: Array.from(selectedIds) });
  },
  onScavenge() {
    sound.order();
    sendCommand({ type: 'scavenge', unitIds: Array.from(selectedIds) });
  },
  onHijackMode() {
    sound.click();
    pendingHijackMode = true;
    pendingBuildDef = null;
    pendingAbilityIdx = null;
  },
  onSelectAbility(idx) {
    sound.click();
    const f = FACTIONS_BY_ID[latestSnapshot.player.factionId];
    const ab = f.abilities[idx];
    if (ab.targeting === 'instant') {
      sendCommand({ type: 'ability', abilityIndex: idx, x: 0, z: 0 });
      sound.ability();
    } else {
      pendingAbilityIdx = pendingAbilityIdx === idx ? null : idx;
      pendingBuildDef = null;
      pendingHijackMode = false;
    }
  },
  getPendingAbility() {
    return pendingAbilityIdx;
  }
});

// =========================================================================
// PEERJS P2P ONLINE MULTIPLAYER ("לשחק ביחד")
// =========================================================================
function setMpError(msg) {
  const errEl = document.getElementById('mp-error-banner');
  if (!msg) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  } else {
    errEl.classList.remove('hidden');
    errEl.textContent = msg;
  }
}

const peerNet = new PeerMultiplayer({
  onStatus(text, isOnline) {
    const badge = document.getElementById('mp-conn-badge');
    badge.textContent = text;
    badge.classList.toggle('online', Boolean(isOnline));
  },
  onError(msg) {
    if (inMatch && latestSnapshot) {
      latestSnapshot.player.alerts.push({ text: msg, severity: 'danger', time: latestSnapshot.time });
    } else {
      setMpError(msg);
    }
  },
  onCmdError(msg) {
    if (latestSnapshot) {
      latestSnapshot.player.alerts.push({ text: msg, severity: 'danger', time: latestSnapshot.time });
    }
  },
  onLobbyUpdate(lobby) {
    setMpError('');
    const box = document.getElementById('mp-active-lobby');
    box.classList.remove('hidden');
    document.getElementById('lobby-code-display').textContent = lobby.code;
    const inviteUrl = `${location.origin}${location.pathname}?room=${lobby.code}`;
    document.getElementById('invite-link-input').value = inviteUrl;

    document.getElementById('lobby-players-list').innerHTML = lobby.players
      .map((p) => {
        const f = FACTIONS_BY_ID[p.factionId];
        const tag = p.role === 'host' ? 'מארח' : 'אורח';
        return `<div>[${tag}] <b>${p.name}</b> • ${f?.emblem ?? ''} ${f?.name ?? p.factionId} — <b>${p.ready ? 'מוכן ✓' : 'ממתין...'}</b></div>`;
      })
      .join('');

    document.getElementById('btn-lobby-start').style.display = lobby.isHost ? 'inline-block' : 'none';
    document.getElementById('btn-lobby-ready').style.display = lobby.isHost ? 'none' : 'inline-block';
  },
  onMatchStart({ playerId, map }) {
    setMpError('');
    matchMode = 'multiplayer';
    localPlayerId = playerId;
    currentMap = map;
    document.getElementById('hud-bot-iq').textContent = 'אונליין PvP חי';
    enterMatchScreen();
  },
  onSnapshot(snapshot) {
    latestSnapshot = snapshot;
  }
});

function switchLobbyMode(mode) {
  document.querySelectorAll('.mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  document.getElementById('skirmish-panel').classList.toggle('active', mode === 'skirmish');
  document.getElementById('multiplayer-panel').classList.toggle('active', mode === 'multiplayer');
}

function resolveRandomFaction(excludeId = null) {
  const pool = excludeId && FACTION_LIST.length > 1 ? FACTION_LIST.filter((f) => f.id !== excludeId) : FACTION_LIST;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

function resolvePlayerFaction() {
  return selectedFactionId === 'random' ? resolveRandomFaction() : selectedFactionId;
}

function initLobbyUI() {
  const cardsEl = document.getElementById('faction-cards');

  // Special Random Faction card for the player
  const randCard = document.createElement('div');
  randCard.className = 'faction-card';
  randCard.dataset.fid = 'random';
  randCard.innerHTML = `
    <div class="fc-emblem" style="border: 1px solid #c084fc">🎲</div>
    <div class="fc-info">
      <div class="fc-name">פלג אקראי (Random)</div>
      <div class="fc-species">בחירה אקראית מבין 8 הפלגים</div>
      <div class="fc-play">הפתעה טקטית בכל קרב</div>
    </div>
  `;
  randCard.addEventListener('click', () => selectFaction('random'));
  cardsEl.appendChild(randCard);

  for (const f of FACTION_LIST) {
    const card = document.createElement('div');
    card.className = `faction-card${f.id === selectedFactionId ? ' selected' : ''}`;
    card.dataset.fid = f.id;
    card.innerHTML = `
      <div class="fc-emblem" style="border: 1px solid ${f.palette.accent}">${f.emblem}</div>
      <div class="fc-info">
        <div class="fc-name">${f.name}</div>
        <div class="fc-species">${f.species}</div>
        <div class="fc-play">${f.playstyle}</div>
      </div>
    `;
    card.addEventListener('click', () => selectFaction(f.id));
    cardsEl.appendChild(card);
  }

  // Render all Bot Intelligence (IQ) cards
  const iqContainer = document.getElementById('bot-iq-cards');
  for (const diff of Object.values(DIFFICULTIES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `iq-card${diff.id === selectedDifficultyId ? ' selected' : ''}`;
    btn.dataset.diff = diff.id;
    btn.innerHTML = `
      <div class="iq-top">
        <span>${diff.name} <span class="iq-stars">${diff.stars}</span></span>
        <span class="iq-badge">IQ ${diff.iq}</span>
      </div>
      <div class="iq-desc">${diff.desc}</div>
    `;
    btn.addEventListener('click', () => {
      selectedDifficultyId = diff.id;
      document.querySelectorAll('.iq-card').forEach((el) => {
        el.classList.toggle('selected', el.dataset.diff === diff.id);
      });
      sound.click();
    });
    iqContainer.appendChild(btn);
  }

  document.querySelectorAll('.mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchLobbyMode(btn.dataset.mode));
  });

  document.querySelectorAll('.detail-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.detail-tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.detail-body').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`detail-${btn.dataset.dtab}`).classList.add('active');
    });
  });

  selectFaction(selectedFactionId);

  // Auto-join room if opened via ?room=CODE invite link
  const params = new URLSearchParams(location.search);
  const roomParam = params.get('room');
  if (roomParam) {
    const code = roomParam.toUpperCase().trim();
    switchLobbyMode('multiplayer');
    document.getElementById('join-code-input').value = code;
    const playerName = document.getElementById('player-name-input').value.trim() || 'Commander 2';
    peerNet.joinRoom(code, playerName, resolvePlayerFaction());
  }
}

function selectFaction(factionId) {
  selectedFactionId = factionId;
  document.querySelectorAll('.faction-card').forEach((c) => {
    c.classList.toggle('selected', c.dataset.fid === factionId);
  });

  if (factionId === 'random') {
    document.getElementById('preview-faction-title').textContent = '🎲 פלג אקראי (Random)';
    document.getElementById('preview-faction-playstyle').textContent = 'המערכת תגריל עבורך פלג מפתיע בתחילת הקרב';
    document.getElementById('faction-visual-desc').textContent = 'בחירה זו בוחרת באופן אקראי אחד מ-8 פלגי ה-Biobots בכל קרב חדש (גם מול בוטים וגם באונליין).';
    document.getElementById('faction-strengths').innerHTML = '<li>מבחן שליטה אמיתי בכל 8 הפלגים</li><li>היריב לא יכול לחזות את האסטרטגיה שלך מראש</li>';
    document.getElementById('faction-weaknesses').innerHTML = '<li>דורש הסתגלות מהירה לחוזקות ולחולשות של הפלג שהוגרל</li>';
    document.getElementById('faction-passive-name').textContent = 'Mystery Protocol';
    document.getElementById('faction-passive-desc').textContent = 'הפלג, המבנים והיכולות מתגלים ברגע שהקרב מתחיל.';
    document.getElementById('faction-buildings-catalog').innerHTML = '<div class="cat-card"><h5>27 מבנים (9×3)</h5><div class="cat-item">יוגרלו בהתאם לפלג שייבחר עבורך בתחילת הקרב.</div></div>';
    document.getElementById('faction-units-catalog').innerHTML = '<div class="cat-card"><h5>יחידות ויכולות</h5><div class="cat-item">7 יחידות, 3 יכולות ו-6 מחקרים ייחודיים ייפתחו עם תחילת הקרב.</div></div>';
    const sample = FACTION_LIST[Math.floor(Math.random() * FACTION_LIST.length)];
    preview3D.showFaction(sample.id);
    peerNet.updateFaction(resolvePlayerFaction());
    return;
  }

  const f = FACTIONS_BY_ID[factionId];
  document.getElementById('preview-faction-title').textContent = `${f.emblem} ${f.name}`;
  document.getElementById('preview-faction-playstyle').textContent = `${f.species} • ${f.playstyle}`;
  document.getElementById('faction-visual-desc').textContent = f.visualStyle;
  document.getElementById('faction-strengths').innerHTML = f.strengths.map((s) => `<li>${s}</li>`).join('');
  document.getElementById('faction-weaknesses').innerHTML = f.weaknesses.map((w) => `<li>${w}</li>`).join('');
  document.getElementById('faction-passive-name').textContent = f.passive.name;
  document.getElementById('faction-passive-desc').textContent = f.passive.desc;

  const bCatEl = document.getElementById('faction-buildings-catalog');
  bCatEl.innerHTML = BUILDING_CATEGORIES.map((cat) => {
    const items = f.buildingsByCategory[cat.id];
    return `
      <div class="cat-card">
        <h5>${cat.icon} ${cat.name} (3)</h5>
        ${items.map((b) => `<div class="cat-item"><b>דרגה ${b.tier} ${b.name}</b> — ${b.cost.metal}M/${b.cost.energy}E/${b.cost.crystal}C</div>`).join('')}
      </div>
    `;
  }).join('');

  const uCatEl = document.getElementById('faction-units-catalog');
  uCatEl.innerHTML = `
    <div class="cat-card">
      <h5>יחידות קרב ואיסוף (7)</h5>
      ${f.units.map((u) => `<div class="cat-item"><b>דרגה ${u.tier} ${u.name}</b> — חיים ${u.hp} • נזק ${u.damage}</div>`).join('')}
    </div>
    <div class="cat-card">
      <h5>יכולות טקטיות (3)</h5>
      ${f.abilities.map((a) => `<div class="cat-item"><b>דרגה ${a.tier} ${a.name}</b> — ${a.desc}</div>`).join('')}
    </div>
    <div class="cat-card">
      <h5>עץ מחקר טכנולוגי (6)</h5>
      ${f.techTree.map((t) => `<div class="cat-item"><b>${t.name}</b> — ${t.desc}</div>`).join('')}
    </div>
  `;

  preview3D.showFaction(factionId);
  peerNet.updateFaction(factionId);
}

// Start Skirmish vs AI (AI faction is ALWAYS random!)
document.getElementById('btn-start-skirmish').addEventListener('click', () => {
  sound.click();
  const playerName = document.getElementById('player-name-input').value.trim() || 'Commander';
  const myFaction = resolvePlayerFaction();
  const aiFaction = resolveRandomFaction();
  const diffObj = DIFFICULTIES[selectedDifficultyId] ?? DIFFICULTIES.normal;

  matchMode = 'skirmish';
  localPlayerId = 0;
  engine = new GameEngine({
    factions: [myFaction, aiFaction],
    names: [playerName, `מפקד AI (${diffObj.name})`],
    resourceMultipliers: [1, diffObj.resourceMultiplier]
  });
  aiBot = new AIController(engine, 1, diffObj.id);
  currentMap = engine.map;
  latestSnapshot = engine.getSnapshotForPlayer(0);
  document.getElementById('hud-bot-iq').textContent = `בוט: ${diffObj.name} (IQ ${diffObj.iq})`;
  enterMatchScreen();
});

// Multiplayer Lobby Buttons
document.getElementById('btn-create-lobby').addEventListener('click', () => {
  sound.click();
  setMpError('');
  const playerName = document.getElementById('player-name-input').value.trim() || 'Commander 1';
  peerNet.createRoom(playerName, resolvePlayerFaction());
});

document.getElementById('btn-join-code').addEventListener('click', () => {
  sound.click();
  setMpError('');
  const code = document.getElementById('join-code-input').value.trim();
  const playerName = document.getElementById('player-name-input').value.trim() || 'Commander 2';
  peerNet.joinRoom(code, playerName, resolvePlayerFaction());
});

document.getElementById('btn-leave-lobby').addEventListener('click', () => {
  peerNet.disconnect();
  document.getElementById('mp-active-lobby').classList.add('hidden');
});

document.getElementById('btn-copy-invite').addEventListener('click', () => {
  const input = document.getElementById('invite-link-input');
  if (!input.value) return;
  navigator.clipboard?.writeText(input.value).catch(() => {});
  const btn = document.getElementById('btn-copy-invite');
  btn.textContent = 'הועתק ✓';
  setTimeout(() => { btn.textContent = '📋 העתק קישור'; }, 1800);
});

document.getElementById('btn-lobby-ready').addEventListener('click', () => {
  sound.click();
  peerNet.toggleReady();
});

document.getElementById('btn-lobby-start').addEventListener('click', () => {
  sound.click();
  peerNet.startMatch();
});

function enterMatchScreen() {
  inMatch = true;
  paused = false;
  selectedIds.clear();
  controlGroups.clear();
  pendingBuildDef = null;
  pendingAbilityIdx = null;
  pendingHijackMode = false;
  hud.reset();

  const coachBar = document.getElementById('coach-bar');
  coachBar.dataset.dismissed = '0';
  coachBar.classList.remove('hidden');

  document.getElementById('help-modal').classList.add('hidden');
  document.getElementById('match-end-modal').classList.add('hidden');
  document.getElementById('lobby-screen').classList.remove('active');
  document.getElementById('game-screen').classList.add('active');
  document.getElementById('btn-pause').style.display = matchMode === 'skirmish' ? 'inline-block' : 'none';
  document.getElementById('btn-edge-pan').textContent = `תזוזת קצוות: ${rtsRenderer.edgePanEnabled ? 'פעיל' : 'כבוי'}`;

  rtsRenderer.resize();
  rtsRenderer.initMap(currentMap, localPlayerId);
}

function exitToLobby() {
  inMatch = false;
  engine = null;
  aiBot = null;
  latestSnapshot = null;
  if (matchMode === 'multiplayer') {
    peerNet.disconnect();
    document.getElementById('mp-active-lobby').classList.add('hidden');
  }
  document.getElementById('game-screen').classList.remove('active');
  document.getElementById('lobby-screen').classList.add('active');
  preview3D.resize();
}

document.getElementById('btn-exit-match').addEventListener('click', () => {
  if (matchMode === 'multiplayer') {
    peerNet.forfeit();
  }
  exitToLobby();
});
document.getElementById('btn-return-lobby').addEventListener('click', exitToLobby);

document.getElementById('btn-pause').addEventListener('click', () => {
  if (matchMode !== 'skirmish') return;
  paused = !paused;
  document.getElementById('btn-pause').textContent = paused ? '▶ המשך' : '⏸ השהה';
});

document.getElementById('btn-mute').addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  document.getElementById('btn-mute').textContent = sound.muted ? '🔇 מושתק' : '🔊 צליל';
});

document.getElementById('btn-edge-pan').addEventListener('click', () => {
  rtsRenderer.edgePanEnabled = !rtsRenderer.edgePanEnabled;
  document.getElementById('btn-edge-pan').textContent = `תזוזת קצוות: ${rtsRenderer.edgePanEnabled ? 'פעיל' : 'כבוי'}`;
});

// Accessibility & Quick Action Toolbar Buttons
function openQuickCategory(catId) {
  selectedIds.clear();
  pendingBuildDef = null;
  pendingAbilityIdx = null;
  hud.activeCategory = catId;
  hud._lastCmdKey = '';
  hud._lastInspectorKey = '';
}

document.getElementById('btn-center-base').addEventListener('click', () => {
  if (!inMatch || !latestSnapshot) return;
  sound.click();
  const base = latestSnapshot.buildings.find((b) => b.playerId === localPlayerId && b.category === 'base');
  if (base) {
    rtsRenderer.jumpTo(base.x, base.z);
  } else if (currentMap?.spawns[localPlayerId]) {
    const sp = currentMap.spawns[localPlayerId];
    rtsRenderer.jumpTo(sp.x, sp.z);
  }
});

function handleQuickFactory() {
  if (!inMatch || !latestSnapshot) return;
  sound.click();
  const facs = latestSnapshot.buildings.filter((b) => b.playerId === localPlayerId && b.completed && b.category === 'production');
  if (facs.length > 0) {
    const target = facs.find((f) => f.queue.length === 0) || facs[0];
    selectedIds.clear();
    selectedIds.add(target.id);
    pendingBuildDef = null;
    pendingAbilityIdx = null;
    hud.activeCategory = null;
    hud._lastCmdKey = '';
    hud._lastInspectorKey = '';
  } else {
    openQuickCategory('production');
  }
}

function handleQuickTech() {
  if (!inMatch || !latestSnapshot) return;
  sound.click();
  const labs = latestSnapshot.buildings.filter((b) => b.playerId === localPlayerId && b.completed && b.category === 'tech');
  if (labs.length > 0) {
    const targetLab = labs.find((b) => !b.researchQueue) || labs[0];
    selectedIds.clear();
    selectedIds.add(targetLab.id);
    pendingBuildDef = null;
    pendingAbilityIdx = null;
    hud.activeCategory = null;
    hud._lastCmdKey = '';
    hud._lastInspectorKey = '';
  } else {
    openQuickCategory('tech');
  }
}

function handleSelectAllArmy() {
  if (!inMatch || !latestSnapshot) return;
  sound.click();
  selectedIds.clear();
  for (const u of latestSnapshot.units) {
    if (u.playerId === localPlayerId && u.role !== 'harvester') {
      selectedIds.add(u.id);
    }
  }
  hud._lastInspectorKey = '';
}

document.getElementById('btn-quick-factory').addEventListener('click', handleQuickFactory);
document.getElementById('btn-quick-tech').addEventListener('click', handleQuickTech);
document.getElementById('btn-select-army').addEventListener('click', handleSelectAllArmy);

document.getElementById('btn-coach-action').addEventListener('click', () => {
  const step = document.getElementById('btn-coach-action').dataset.step;
  if (step === 'factory') openQuickCategory('production');
  else if (step === 'train') handleQuickFactory();
  else if (step === 'tech') openQuickCategory('tech');
  else if (step === 'research') handleQuickTech();
  else if (step === 'army') handleSelectAllArmy();
});

document.getElementById('btn-coach-close').addEventListener('click', () => {
  const bar = document.getElementById('coach-bar');
  bar.dataset.dismissed = '1';
  bar.classList.add('hidden');
});

document.getElementById('btn-help').addEventListener('click', () => {
  if (!inMatch) return;
  document.getElementById('help-modal').classList.remove('hidden');
  if (matchMode === 'skirmish') {
    paused = true;
    document.getElementById('btn-pause').textContent = '▶ המשך';
  }
});

document.getElementById('btn-close-help').addEventListener('click', () => {
  document.getElementById('help-modal').classList.add('hidden');
  if (matchMode === 'skirmish') {
    paused = false;
    document.getElementById('btn-pause').textContent = '⏸ השהה';
  }
});

function sendCommand(cmd) {
  if (!inMatch) return;
  if (matchMode === 'skirmish' && engine) {
    const res = engine.issueCommand(localPlayerId, cmd);
    if (!res.ok && res.error) {
      engine._pushAlert(localPlayerId, res.error, 'danger');
    }
  } else if (matchMode === 'multiplayer') {
    peerNet.sendCommand(cmd);
  }
}

// =========================================================================
// IN-GAME INPUT HANDLING (Box Select, Right-Click Context, Minimap, Hotkeys)
// =========================================================================
const gameCanvas = document.getElementById('game-canvas');
gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  rtsRenderer.mouseScreen.x = e.clientX;
  rtsRenderer.mouseScreen.y = e.clientY;
  if (!inMatch) return;

  if (isDraggingBox) {
    rtsRenderer.dragBox = { x1: dragStart.x, y1: dragStart.y, x2: e.clientX, y2: e.clientY };
  }

  const wp = rtsRenderer.screenToWorld(e.clientX, e.clientY);
  if (pendingBuildDef && wp) {
    const valid = canPreviewBuild(pendingBuildDef, wp.x, wp.z);
    rtsRenderer.setBuildPreview(pendingBuildDef, wp, valid);
  } else {
    rtsRenderer.setBuildPreview(null, null, false);
  }

  if (pendingAbilityIdx !== null && wp && latestSnapshot) {
    const f = FACTIONS_BY_ID[latestSnapshot.player.factionId];
    rtsRenderer.setAbilityPreview(f.abilities[pendingAbilityIdx], wp);
  } else {
    rtsRenderer.setAbilityPreview(null, null);
  }
});

function canPreviewBuild(def, x, z) {
  if (!latestSnapshot) return false;
  const lim = HALF_MAP - def.radius - 2;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
  for (const b of latestSnapshot.buildings) {
    if (Math.hypot(b.x - x, b.z - z) < b.radius + def.radius + 1.0) return false;
  }
  for (const obs of currentMap.obstacles) {
    if (Math.hypot(obs.x - x, obs.z - z) < obs.radius + def.radius + 0.6) return false;
  }
  return true;
}

gameCanvas.addEventListener('mousedown', (e) => {
  if (!inMatch || !latestSnapshot) return;
  const wp = rtsRenderer.screenToWorld(e.clientX, e.clientY);

  if (e.button === 0) {
    if (pendingBuildDef && wp) {
      sendCommand({ type: 'build', buildingDefId: pendingBuildDef.id, x: wp.x, z: wp.z });
      sound.build();
      if (!e.shiftKey) {
        pendingBuildDef = null;
        rtsRenderer.setBuildPreview(null, null, false);
      }
      return;
    }

    if (pendingAbilityIdx !== null && wp) {
      sendCommand({ type: 'ability', abilityIndex: pendingAbilityIdx, x: wp.x, z: wp.z });
      sound.ability();
      pendingAbilityIdx = null;
      rtsRenderer.setAbilityPreview(null, null);
      return;
    }

    if (pendingHijackMode && wp) {
      const target = findEntityAt(wp.x, wp.z, (ent) => ent.playerId !== localPlayerId && !ent.category);
      if (target) {
        sendCommand({ type: 'hijack', unitIds: Array.from(selectedIds), targetId: target.id });
        sound.order();
      }
      pendingHijackMode = false;
      return;
    }

    isDraggingBox = true;
    dragStart = { x: e.clientX, y: e.clientY };
    rtsRenderer.dragBox = { x1: e.clientX, y1: e.clientY, x2: e.clientX, y2: e.clientY };
  } else if (e.button === 2) {
    if (pendingBuildDef || pendingAbilityIdx !== null || pendingHijackMode) {
      pendingBuildDef = null;
      pendingAbilityIdx = null;
      pendingHijackMode = false;
      rtsRenderer.setBuildPreview(null, null, false);
      rtsRenderer.setAbilityPreview(null, null);
      return;
    }
    if (wp) issueContextRightClick(wp.x, wp.z);
  }
});

window.addEventListener('mouseup', (e) => {
  if (!isDraggingBox || e.button !== 0) return;
  isDraggingBox = false;
  const box = rtsRenderer.dragBox;
  rtsRenderer.dragBox = null;
  if (!inMatch || !latestSnapshot || !box) return;

  const dist = Math.hypot(box.x2 - box.x1, box.y2 - box.y1);
  if (!e.shiftKey) selectedIds.clear();

  if (dist < 8) {
    const wp = rtsRenderer.screenToWorld(e.clientX, e.clientY);
    if (!wp) return;
    const hitUnit = findEntityAt(wp.x, wp.z, (u) => !u.category);
    if (hitUnit) {
      const now = performance.now();
      if (now - lastClickTime < 350 && lastClickUnitDef === hitUnit.defId && hitUnit.playerId === localPlayerId) {
        for (const u of latestSnapshot.units) {
          if (u.playerId === localPlayerId && u.defId === hitUnit.defId) selectedIds.add(u.id);
        }
      } else {
        selectedIds.add(hitUnit.id);
      }
      lastClickTime = now;
      lastClickUnitDef = hitUnit.defId;
      sound.click();
      return;
    }

    const hitBuilding = findEntityAt(wp.x, wp.z, (b) => Boolean(b.category));
    if (hitBuilding) {
      selectedIds.add(hitBuilding.id);
      hud.activeCategory = null;
      sound.click();
    }
  } else {
    const minX = Math.min(box.x1, box.x2);
    const maxX = Math.max(box.x1, box.x2);
    const minY = Math.min(box.y1, box.y2);
    const maxY = Math.max(box.y1, box.y2);
    for (const u of latestSnapshot.units) {
      if (u.playerId !== localPlayerId) continue;
      const scr = rtsRenderer.worldToScreen(u.x, u.isAir ? 5.2 : 0.8, u.z);
      if (scr && scr.x >= minX && scr.x <= maxX && scr.y >= minY && scr.y <= maxY) {
        selectedIds.add(u.id);
      }
    }
    if (selectedIds.size > 0) sound.click();
  }
});

function findEntityAt(wx, wz, filterFn) {
  if (!latestSnapshot) return null;
  let best = null;
  let bestDist = Infinity;
  for (const u of latestSnapshot.units) {
    if (!filterFn(u)) continue;
    const d = Math.hypot(u.x - wx, u.z - wz);
    if (d <= (u.radius ?? 1.2) + 1.4 && d < bestDist) {
      bestDist = d;
      best = u;
    }
  }
  for (const b of latestSnapshot.buildings) {
    if (!filterFn(b)) continue;
    const d = Math.hypot(b.x - wx, b.z - wz);
    if (d <= b.radius + 1.2 && d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best;
}

function issueContextRightClick(wx, wz) {
  if (!latestSnapshot || selectedIds.size === 0) return;

  const selBuilding = latestSnapshot.buildings.find((b) => selectedIds.has(b.id) && b.playerId === localPlayerId);
  if (selBuilding && selBuilding.category === 'production') {
    sendCommand({ type: 'setRally', buildingId: selBuilding.id, x: wx, z: wz });
    rtsRenderer.spawnOrderMarker(wx, wz, 0x38bdf8);
    sound.order();
    return;
  }

  const unitIds = latestSnapshot.units
    .filter((u) => selectedIds.has(u.id) && u.playerId === localPlayerId)
    .map((u) => u.id);
  if (unitIds.length === 0) return;

  const enemy = findEntityAt(wx, wz, (e) => e.playerId !== localPlayerId);
  if (enemy) {
    sendCommand({ type: 'attackTarget', unitIds, targetId: enemy.id });
    rtsRenderer.spawnOrderMarker(enemy.x, enemy.z, 0xef4444);
    sound.order();
    return;
  }

  const bunker = findEntityAt(wx, wz, (b) => {
    if (!b.category || b.playerId !== localPlayerId || !b.completed) return false;
    const def = getBuildingDef(b.factionId, b.defId);
    return (def?.bunkerSlots ?? 0) > 0;
  });
  if (bunker) {
    sendCommand({ type: 'garrison', unitIds, bunkerId: bunker.id });
    rtsRenderer.spawnOrderMarker(bunker.x, bunker.z, 0x38bdf8);
    sound.order();
    return;
  }

  for (const r of latestSnapshot.resources) {
    if (Math.hypot(r.x - wx, r.z - wz) <= r.radius + 1.8) {
      sendCommand({ type: 'gather', unitIds, resourceId: r.id });
      rtsRenderer.spawnOrderMarker(r.x, r.z, 0xfacc15);
      sound.order();
      return;
    }
  }

  for (const wk of latestSnapshot.wreckages) {
    if (Math.hypot(wk.x - wx, wk.z - wz) <= 2.4) {
      sendCommand({ type: 'scavenge', unitIds, wreckId: wk.id });
      rtsRenderer.spawnOrderMarker(wk.x, wk.z, 0x84cc16);
      sound.order();
      return;
    }
  }

  sendCommand({ type: 'move', unitIds, x: wx, z: wz });
  rtsRenderer.spawnOrderMarker(wx, wz, 0x22c55e);
  sound.order();
}

const minimapCanvas = document.getElementById('minimap-canvas');
minimapCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
minimapCanvas.addEventListener('mousedown', (e) => {
  if (!inMatch || !latestSnapshot) return;
  const rect = minimapCanvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const nz = (e.clientY - rect.top) / rect.height;
  const wx = nx * MAP_SIZE - HALF_MAP;
  const wz = nz * MAP_SIZE - HALF_MAP;
  if (e.button === 0) {
    rtsRenderer.jumpTo(wx, wz);
  } else if (e.button === 2) {
    const unitIds = latestSnapshot.units
      .filter((u) => selectedIds.has(u.id) && u.playerId === localPlayerId)
      .map((u) => u.id);
    if (unitIds.length > 0) {
      sendCommand({ type: 'attackMove', unitIds, x: wx, z: wz });
      rtsRenderer.spawnOrderMarker(wx, wz, 0xef4444);
      sound.order();
    }
  }
});

gameCanvas.addEventListener('wheel', (e) => {
  if (!inMatch) return;
  rtsRenderer.zoom(e.deltaY);
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT') return;
  rtsRenderer.keys.add(e.code);
  if (!inMatch) return;

  if (e.code === 'Escape') {
    pendingBuildDef = null;
    pendingAbilityIdx = null;
    pendingHijackMode = false;
    rtsRenderer.setBuildPreview(null, null, false);
    rtsRenderer.setAbilityPreview(null, null);
  } else if (e.code === 'KeyB') {
    sendCommand({ type: 'toggleBurrow', unitIds: Array.from(selectedIds) });
  } else if (e.code === 'KeyC') {
    sendCommand({ type: 'toggleCloak', unitIds: Array.from(selectedIds) });
  } else if (e.code === 'KeyS') {
    sendCommand({ type: 'stop', unitIds: Array.from(selectedIds) });
  } else if (e.code === 'KeyH') {
    pendingHijackMode = true;
  } else if (e.code.startsWith('Digit')) {
    const d = e.code.slice(5);
    if (e.ctrlKey) {
      e.preventDefault();
      controlGroups.set(d, new Set(selectedIds));
    } else if (controlGroups.has(d)) {
      selectedIds.clear();
      for (const id of controlGroups.get(d)) selectedIds.add(id);
    }
  }
});

window.addEventListener('keyup', (e) => {
  rtsRenderer.keys.delete(e.code);
});

window.addEventListener('resize', () => {
  if (inMatch) rtsRenderer.resize();
  else preview3D.resize();
});

// =========================================================================
// MAIN ANIMATION & SIMULATION LOOP
// =========================================================================
let lastTime = performance.now();
let simAccum = 0;

function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!inMatch) {
    preview3D.render(now * 0.001);
    return;
  }

  rtsRenderer.updateCamera(dt);

  if (matchMode === 'skirmish' && engine && !paused) {
    simAccum += dt;
    while (simAccum >= SIM_DT) {
      engine.step(SIM_DT);
      aiBot?.update(SIM_DT);
      simAccum -= SIM_DT;
    }
    latestSnapshot = engine.getSnapshotForPlayer(localPlayerId);
  }

  if (latestSnapshot) {
    rtsRenderer.syncSnapshot(latestSnapshot, selectedIds, dt);
    hud.update(latestSnapshot, selectedIds, currentMap, rtsRenderer.camTarget);

    for (const ev of latestSnapshot.events) {
      if (ev.type === 'explosion') sound.explosion();
    }

    if (latestSnapshot.winner !== null) {
      const modal = document.getElementById('match-end-modal');
      if (modal.classList.contains('hidden')) {
        modal.classList.remove('hidden');
        const won = latestSnapshot.winner === localPlayerId;
        document.getElementById('end-title').textContent = won ? 'ניצחון!' : 'תבוסה';
        document.getElementById('end-title').style.color = won ? '#22c55e' : '#ef4444';
        document.getElementById('end-reason').textContent = latestSnapshot.winReason;
        const mins = Math.floor(latestSnapshot.time / 60);
        const secs = Math.floor(latestSnapshot.time % 60);
        const botDebrief =
          matchMode === 'skirmish' && aiBot
            ? `<div>פלג הבוט: <b>${FACTIONS_BY_ID[aiBot.factionId].name}</b></div>
               <div>טכניקת הבוט: <b>${aiBot.doctrine.name}</b></div>`
            : '';
        document.getElementById('end-stats').innerHTML = `
          <div>משך הקרב: <b>${mins} דק' ${secs} שנ'</b></div>
          <div>פלג: <b>${FACTIONS_BY_ID[latestSnapshot.player.factionId].name}</b></div>
          <div>שליטה סופית: <b>${latestSnapshot.player.controlUsed} / ${latestSnapshot.player.controlMax}</b></div>
          ${botDebrief}
        `;
      }
    }
  }
}

initLobbyUI();
requestAnimationFrame(gameLoop);
