import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BUILDING_CATEGORIES, CATEGORY_BY_ID, MAP_SIZE, HALF_MAP, FOG_GRID } from '../shared/constants.js';
import { FACTIONS_BY_ID, getBuildingDef, getUnitDef } from '../shared/factions.js';
import { createUnitMesh, createBuildingMesh } from './models.js';

const ROLE_LABELS = {
  harvester: 'איסוף משאבים',
  combat: 'לוחם',
  antiair: 'נ"מ וגילוי',
  siege: 'מצור',
  specialist: 'מומחה',
  apex: 'יחידת על'
};

export class FactionPreview3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.scene = new THREE.Scene();

    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {}

    this.camera = new THREE.PerspectiveCamera(40, 2, 0.5, 100);
    this.camera.position.set(0, 7.5, 13.5);
    this.camera.lookAt(0, 1.8, 0);

    this.scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.72));
    const sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.position.set(8, 16, 10);
    this.scene.add(sun);

    this.rimLight = new THREE.PointLight(0x38bdf8, 2.2, 20, 2);
    this.rimLight.position.set(-4, 5, 4);
    this.scene.add(this.rimLight);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.8, 0.3, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 })
    );
    floor.position.y = -0.15;
    this.scene.add(floor);

    this.pedestalRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      side: THREE.DoubleSide
    });
    const pedRing = new THREE.Mesh(new THREE.RingGeometry(6.1, 6.45, 36), this.pedestalRingMat);
    pedRing.rotation.x = -Math.PI / 2;
    pedRing.position.y = 0.02;
    this.scene.add(pedRing);

    this.displayGroup = new THREE.Group();
    this.scene.add(this.displayGroup);
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(200, rect.width || 420);
    const h = Math.max(150, rect.height || 220);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  showFaction(factionId) {
    while (this.displayGroup.children.length > 0) {
      this.displayGroup.remove(this.displayGroup.children[0]);
    }
    const faction = FACTIONS_BY_ID[factionId];
    if (!faction) return;
    const emissiveHex = new THREE.Color(faction.palette.emissive).getHex();
    this.rimLight.color.setHex(emissiveHex);
    this.pedestalRingMat.color.setHex(emissiveHex);
    this.pedestalRingMat.emissive.setHex(emissiveHex);
    const teamHex = new THREE.Color(faction.palette.accent).getHex();
    const baseDef = faction.buildingsByCategory.base[2];
    const baseMesh = createBuildingMesh(baseDef, faction, teamHex);
    baseMesh.scale.setScalar(0.55);
    baseMesh.position.set(-2.2, 0, -1.0);
    this.displayGroup.add(baseMesh);

    const heroDef = faction.units[faction.units.length - 1];
    const unitMesh = createUnitMesh(heroDef, faction, teamHex);
    unitMesh.scale.setScalar(1.35);
    unitMesh.position.set(2.4, heroDef.isAir ? 1.8 : 0, 1.4);
    this.displayGroup.add(unitMesh);
  }

  render(t) {
    this.displayGroup.rotation.y = t * 0.45;
    this.renderer.render(this.scene, this.camera);
  }
}

export class GameHUD {
  constructor(callbacks) {
    this.cb = callbacks;
    this.minimap = document.getElementById('minimap-canvas');
    this.mctx = this.minimap.getContext('2d');

    this.activeCategory = null;
    this.contextMode = 'build';

    this._lastInspectorKey = '';
    this._lastCmdKey = '';
    this._lastAbKey = '';

    document.getElementById('btn-cmd-back').addEventListener('click', () => {
      this.activeCategory = null;
      this.contextMode = 'build';
      this._lastCmdKey = '';
    });
  }

  reset() {
    this.activeCategory = null;
    this.contextMode = 'build';
    this._lastInspectorKey = '';
    this._lastCmdKey = '';
    this._lastAbKey = '';
  }

  update(snapshot, selectedIds, mapData, camTarget) {
    if (!snapshot) return;
    const p = snapshot.player;
    const faction = FACTIONS_BY_ID[p.factionId];

    document.getElementById('hud-faction-emblem').textContent = faction.emblem;
    document.getElementById('hud-faction-name').textContent = faction.name;
    document.getElementById('hud-tech-tier').textContent = `דרגת טכנולוגיה ${p.unlockedTier}`;

    document.getElementById('res-metal').textContent = `${Math.floor(p.resources.metal)} / ${p.storageMax.metal}`;
    document.getElementById('res-energy').textContent = `${Math.floor(p.resources.energy)} / ${p.storageMax.energy}`;
    document.getElementById('res-crystal').textContent = `${Math.floor(p.resources.crystal)} / ${p.storageMax.crystal}`;

    const ctrlEl = document.getElementById('res-control');
    ctrlEl.textContent = `${p.controlUsed} / ${p.controlMax}`;
    ctrlEl.style.color = p.controlUsed >= p.controlMax ? '#ef4444' : '#22c55e';

    const mins = String(Math.floor(snapshot.time / 60)).padStart(2, '0');
    const secs = String(Math.floor(snapshot.time % 60)).padStart(2, '0');
    document.getElementById('hud-timer').textContent = `${mins}:${secs}`;

    const warnBanner = document.getElementById('base-warning-banner');
    if (!p.hasMainBase) {
      warnBanner.classList.remove('hidden');
      document.getElementById('base-countdown').textContent = Math.max(0, Math.ceil(p.mainBaseLostTimer));
    } else {
      warnBanner.classList.add('hidden');
    }

    this._renderAlerts(p.alerts);
    this._renderQuickButtons(snapshot, faction);
    this._renderCoach(snapshot);
    this._renderMinimap(snapshot, mapData, camTarget);
    this._renderAbilities(p, faction);
    this._renderInspector(snapshot, selectedIds);
    this._renderCommandCard(snapshot, selectedIds, faction);
  }

  _renderQuickButtons(snapshot, faction) {
    const p = snapshot.player;

    // 1. Quick Tech button
    const techBtn = document.getElementById('btn-quick-tech');
    if (techBtn) {
      const completedLabs = snapshot.buildings.filter((b) => b.playerId === p.id && b.completed && b.category === 'tech');
      const buildingLabs = snapshot.buildings.filter((b) => b.playerId === p.id && !b.completed && b.category === 'tech');
      const allDone = Object.keys(p.researchedTechs).length >= faction.techTree.length;

      techBtn.classList.remove('ready');
      if (allDone) {
        techBtn.textContent = '🧪 מחקר מלא';
      } else if (completedLabs.length === 0) {
        if (buildingLabs.length > 0) {
          techBtn.textContent = `🧪 מעבדה (${Math.round(buildingLabs[0].buildProgress * 100)}%)`;
        } else {
          techBtn.textContent = '🧪 בנה מעבדה';
        }
      } else {
        const idleLab = completedLabs.find((b) => !b.researchQueue);
        if (idleLab) {
          techBtn.textContent = '🧪 מחקר (מוכן!)';
          techBtn.classList.add('ready');
        } else {
          techBtn.textContent = `🧪 חוקר... (${Math.ceil(completedLabs[0].researchQueue.remaining)} שנ')`;
        }
      }
    }

    // 2. Quick Factory button
    const facBtn = document.getElementById('btn-quick-factory');
    if (facBtn) {
      const completedFacs = snapshot.buildings.filter((b) => b.playerId === p.id && b.completed && b.category === 'production');
      const buildingFacs = snapshot.buildings.filter((b) => b.playerId === p.id && !b.completed && b.category === 'production');
      facBtn.classList.remove('ready');
      if (completedFacs.length > 0) {
        facBtn.textContent = '🏭 אמן יחידות';
        if (completedFacs.every((f) => f.queue.length === 0)) facBtn.classList.add('ready');
      } else if (buildingFacs.length > 0) {
        facBtn.textContent = `🏭 מפעל (${Math.round(buildingFacs[0].buildProgress * 100)}%)`;
      } else {
        facBtn.textContent = '🏭 בנה מפעל';
      }
    }

    // 3. Select All Army button
    const armyBtn = document.getElementById('btn-select-army');
    if (armyBtn) {
      const armyCount = snapshot.units.filter((u) => u.playerId === p.id && u.role !== 'harvester').length;
      armyBtn.textContent = `⚔ כל הצבא (${armyCount})`;
    }
  }

  _renderCoach(snapshot) {
    const bar = document.getElementById('coach-bar');
    if (!bar || bar.dataset.dismissed === '1') return;

    const p = snapshot.player;
    const hasFac = snapshot.buildings.some((b) => b.playerId === p.id && b.category === 'production');
    const hasDoneFac = snapshot.buildings.some((b) => b.playerId === p.id && b.completed && b.category === 'production');
    const hasLab = snapshot.buildings.some((b) => b.playerId === p.id && b.category === 'tech');
    const armyCount = snapshot.units.filter((u) => u.playerId === p.id && u.role !== 'harvester').length;

    const textEl = document.getElementById('coach-text');
    const actBtn = document.getElementById('btn-coach-action');

    if (!hasFac) {
      textEl.textContent = 'צעד 1: בנה מפעל ייצור (🏭) כדי ליצור יחידות קרב';
      actBtn.textContent = 'בנה מפעל';
      actBtn.dataset.step = 'factory';
      actBtn.classList.remove('hidden');
    } else if (!hasDoneFac) {
      textEl.textContent = 'המפעל בבנייה... בעוד רגע תוכל לאמן לוחמים!';
      actBtn.classList.add('hidden');
    } else if (armyCount < 4) {
      textEl.textContent = `צעד 2: בחר במפעל ואמן עוד לוחמים (${armyCount}/4)`;
      actBtn.textContent = 'פתח מפעל';
      actBtn.dataset.step = 'train';
      actBtn.classList.remove('hidden');
    } else if (!hasLab) {
      textEl.textContent = 'צעד 3: בנה מעבדת מחקר (🧪) כדי לשדרג לדרגה 2';
      actBtn.textContent = 'בנה מעבדה';
      actBtn.dataset.step = 'tech';
      actBtn.classList.remove('hidden');
    } else if (p.unlockedTier < 2) {
      textEl.textContent = 'צעד 4: לחץ על "🧪 מחקר" וחקור את Tier II Architecture';
      actBtn.textContent = 'פתח מחקר';
      actBtn.dataset.step = 'research';
      actBtn.classList.remove('hidden');
    } else {
      textEl.textContent = 'מצוין! לחץ "⚔ כל הצבא" ואז קליק ימני על בסיס היריב במיני-מפה לתקיפה!';
      actBtn.textContent = 'בחר כל הצבא';
      actBtn.dataset.step = 'army';
      actBtn.classList.remove('hidden');
    }
  }

  _renderAlerts(alerts) {
    const feed = document.getElementById('alert-feed');
    const recent = alerts.slice(-3);
    const html = recent.map((a) => `<div class="alert-item ${a.severity}">${a.text}</div>`).join('');
    if (feed.dataset.last !== html) {
      feed.dataset.last = html;
      feed.innerHTML = html;
    }
  }

  _renderMinimap(snapshot, mapData, camTarget) {
    const ctx = this.mctx;
    const size = this.minimap.width;
    const toPx = (v) => ((v + HALF_MAP) / MAP_SIZE) * size;

    ctx.fillStyle = '#070b13';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#263244';
    for (const obs of mapData.obstacles) {
      ctx.beginPath();
      ctx.arc(toPx(obs.x), toPx(obs.z), Math.max(2, (obs.radius / MAP_SIZE) * size), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const r of snapshot.resources) {
      ctx.fillStyle = r.type === 'metal' ? '#d99b43' : r.type === 'energy' ? '#38d9f5' : '#e056fd';
      ctx.fillRect(toPx(r.x) - 2, toPx(r.z) - 2, 4, 4);
    }

    for (const b of snapshot.buildings) {
      ctx.fillStyle = b.playerId === snapshot.playerId ? '#38bdf8' : '#ef4444';
      const s = b.category === 'base' ? 6 : 4;
      ctx.fillRect(toPx(b.x) - s / 2, toPx(b.z) - s / 2, s, s);
    }

    for (const u of snapshot.units) {
      ctx.fillStyle = u.playerId === snapshot.playerId ? '#86efac' : '#fb7185';
      ctx.beginPath();
      ctx.arc(toPx(u.x), toPx(u.z), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    const cellPx = size / FOG_GRID;
    for (let z = 0; z < FOG_GRID; z++) {
      for (let x = 0; x < FOG_GRID; x++) {
        const f = snapshot.fog[z * FOG_GRID + x];
        if (f === 0) {
          ctx.fillStyle = 'rgba(4, 8, 14, 0.85)';
          ctx.fillRect(x * cellPx, z * cellPx, cellPx + 0.5, cellPx + 0.5);
        } else if (f === 1) {
          ctx.fillStyle = 'rgba(4, 8, 14, 0.45)';
          ctx.fillRect(x * cellPx, z * cellPx, cellPx + 0.5, cellPx + 0.5);
        }
      }
    }

    if (camTarget) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.2;
      const cx = toPx(camTarget.x);
      const cz = toPx(camTarget.z);
      ctx.strokeRect(cx - 22, cz - 16, 44, 32);
    }
  }

  _renderAbilities(p, faction) {
    const dock = document.getElementById('abilities-dock');
    const key = JSON.stringify([p.unlockedAbilities, p.abilityCooldowns.map((c) => Math.ceil(c)), this.cb.getPendingAbility()]);
    if (key === this._lastAbKey) return;
    this._lastAbKey = key;

    dock.innerHTML = '';
    faction.abilities.forEach((ab, idx) => {
      const unlocked = p.unlockedAbilities[idx];
      const cd = Math.ceil(p.abilityCooldowns[idx]);
      const btn = document.createElement('button');
      btn.className = `ability-btn${unlocked ? '' : ' locked'}${this.cb.getPendingAbility() === idx ? ' active' : ''}`;
      btn.innerHTML = `
        <div class="ab-name">[דרגה ${idx + 1}] ${ab.name} ${cd > 0 ? `(${cd} שנ')` : ''}</div>
        <div class="ab-sub">${unlocked ? `עלות: ${ab.cost.metal}M ${ab.cost.energy}E ${ab.cost.crystal}C` : `בנה מבנה יכולת דרגה ${idx + 1}`}</div>
      `;
      btn.title = ab.desc;
      if (unlocked && cd <= 0) {
        btn.onclick = () => this.cb.onSelectAbility(idx);
      }
      dock.appendChild(btn);
    });
  }

  _renderInspector(snapshot, selectedIds) {
    const container = document.getElementById('inspector-content');
    const selUnits = snapshot.units.filter((u) => selectedIds.has(u.id));
    const selBuildings = snapshot.buildings.filter((b) => selectedIds.has(b.id));

    const key = JSON.stringify([
      selUnits.map((u) => [u.id, Math.round(u.hp), Math.round(u.shield), u.burrowed, u.cloaked, u.state]),
      selBuildings.map((b) => [b.id, Math.round(b.hp), b.buildProgress.toFixed(2), b.queue.length, b.researchQueue?.remaining.toFixed(1), b.garrisonIds.length])
    ]);
    if (key === this._lastInspectorKey) return;
    this._lastInspectorKey = key;

    if (selUnits.length === 0 && selBuildings.length === 0) {
      container.innerHTML = `<div class="empty-inspector">בחר יחידות או מבנים. גרור לחיצה שמאלית לבחירה מלבנית. לחץ ימני לתנועה, תקיפה, איסוף או איוש בונקר.</div>`;
      return;
    }

    if (selBuildings.length >= 1 && selUnits.length === 0) {
      const b = selBuildings[0];
      const def = getBuildingDef(b.factionId, b.defId);
      const isMine = b.playerId === snapshot.playerId;
      let extraHtml = '';
      if (!b.completed) {
        extraHtml += `<div class="insp-stats">בבנייה: ${Math.round(b.buildProgress * 100)}%</div>`;
      }
      if (def.bunkerSlots > 0) {
        extraHtml += `<div class="insp-stats">מאיישים בבונקר: ${b.garrisonIds.length} / ${def.bunkerSlots} יחידות</div>`;
        if (isMine && b.garrisonIds.length > 0) {
          extraHtml += `<div class="insp-actions"><button id="btn-unload-bunker" class="cmd-back">פרוק את כל היחידות</button></div>`;
        }
      }
      if (b.queue.length > 0) {
        extraHtml += `<div class="insp-stats">תור ייצור (${b.queue.length}): ${b.queue.map((q) => `${getUnitDef(b.factionId, q.unitDefId)?.name} (${Math.ceil(q.remaining)} שנ')`).join(' • ')}</div>`;
      }
      if (b.researchQueue) {
        extraHtml += `<div class="insp-stats">חוקר כעת: ${b.researchQueue.techId} (${Math.ceil(b.researchQueue.remaining)} שנ')</div>`;
      }

      container.innerHTML = `
        <div class="insp-head">
          <span class="insp-title">${def.name} (דרגה ${def.tier})</span>
          <span>חיים ${Math.ceil(b.hp)}/${b.hpMax}${b.shieldMax ? ` • מגן ${Math.ceil(b.shield)}/${b.shieldMax}` : ''}</span>
        </div>
        <div class="insp-stats">${def.desc}</div>
        ${extraHtml}
      `;
      const unloadBtn = document.getElementById('btn-unload-bunker');
      if (unloadBtn) unloadBtn.onclick = () => this.cb.onUnloadBunker(b.id);
      return;
    }

    if (selUnits.length === 1) {
      const u = selUnits[0];
      const def = getUnitDef(u.factionId, u.defId);
      const isMine = u.playerId === snapshot.playerId;
      let actions = '';
      if (isMine) {
        if (u.canBurrow) actions += `<button id="btn-u-burrow" class="cmd-back">${u.burrowed ? 'צא מהקרקע (B)' : 'התחפר (B)'}</button>`;
        if (u.canCloak) actions += `<button id="btn-u-cloak" class="cmd-back">${u.cloaked ? 'בטל הסוואה (C)' : 'הסוואה (C)'}</button>`;
        if (u.canScavenge) actions += `<button id="btn-u-scav" class="cmd-back">מחזר שרידים</button>`;
        if (u.canHijack) actions += `<button id="btn-u-hijack" class="cmd-back">מצב השתלטות (H)</button>`;
      }
      container.innerHTML = `
        <div class="insp-head">
          <span class="insp-title">${def.name}</span>
          <span>חיים ${Math.ceil(u.hp)}/${u.hpMax}${u.shieldMax ? ` • מגן ${Math.ceil(u.shield)}` : ''}</span>
        </div>
        <div class="insp-stats">
          <span>נזק: ${def.damage}</span>
          <span>טווח: ${def.range}</span>
          <span>שריון: ${u.armor}</span>
          <span>מהירות: ${def.speed}</span>
          ${u.cargoAmount > 0 ? `<span>מטען: ${Math.floor(u.cargoAmount)}</span>` : ''}
        </div>
        <div class="insp-stats">${def.desc}</div>
        <div class="insp-actions">${actions}</div>
      `;
    } else {
      const isMine = selUnits[0].playerId === snapshot.playerId;
      const canBurrow = isMine && selUnits.some((u) => u.canBurrow);
      const canCloak = isMine && selUnits.some((u) => u.canCloak);
      const canScav = isMine && selUnits.some((u) => u.canScavenge);
      container.innerHTML = `
        <div class="insp-head">
          <span class="insp-title">${selUnits.length} יחידות נבחרות</span>
          <div class="insp-actions">
            ${canBurrow ? `<button id="btn-u-burrow" class="cmd-back">התחפר / צא (B)</button>` : ''}
            ${canCloak ? `<button id="btn-u-cloak" class="cmd-back">הסוואה (C)</button>` : ''}
            ${canScav ? `<button id="btn-u-scav" class="cmd-back">מחזר שרידים</button>` : ''}
          </div>
        </div>
        <div class="sel-chips">
          ${selUnits.slice(0, 14).map((u) => `<div class="sel-chip" data-uid="${u.id}">${getUnitDef(u.factionId, u.defId)?.name} (${Math.ceil(u.hp)})</div>`).join('')}
        </div>
      `;
    }

    document.getElementById('btn-u-burrow')?.addEventListener('click', () => this.cb.onToggleBurrow());
    document.getElementById('btn-u-cloak')?.addEventListener('click', () => this.cb.onToggleCloak());
    document.getElementById('btn-u-scav')?.addEventListener('click', () => this.cb.onScavenge());
    document.getElementById('btn-u-hijack')?.addEventListener('click', () => this.cb.onHijackMode());
  }

  _renderCommandCard(snapshot, selectedIds, faction) {
    const p = snapshot.player;
    const selBuilding = snapshot.buildings.find((b) => selectedIds.has(b.id) && b.playerId === snapshot.playerId && b.completed);

    let mode = 'build';
    if (selBuilding && selBuilding.category === 'production' && !this.activeCategory) mode = 'production';
    else if (selBuilding && selBuilding.category === 'tech' && !this.activeCategory) mode = 'tech';

    const cmdKey = JSON.stringify([
      mode,
      this.activeCategory,
      selBuilding?.id,
      p.unlockedTier,
      p.hasMainBase,
      p.controlUsed,
      p.controlMax,
      Object.keys(p.researchedTechs),
      Math.floor(p.resources.metal / 10),
      Math.floor(p.resources.energy / 10),
      Math.floor(p.resources.crystal / 10)
    ]);
    if (cmdKey === this._lastCmdKey) return;
    this._lastCmdKey = cmdKey;

    const grid = document.getElementById('command-grid');
    const titleEl = document.getElementById('cmd-title');
    const backBtn = document.getElementById('btn-cmd-back');
    grid.innerHTML = '';

    if (mode === 'production') {
      const bDef = getBuildingDef(p.factionId, selBuilding.defId);
      titleEl.textContent = `${bDef.name} — אימון יחידות`;
      backBtn.classList.remove('hidden');

      for (const u of faction.units) {
        const lockedTech = u.techReq > p.unlockedTier;
        const lockedFactory = u.tier > bDef.producesTierMax;
        const noCtrl = p.controlUsed + u.controlCost > p.controlMax;
        const noRes = !this._canAfford(p.resources, u.cost);
        const disabled = lockedTech || lockedFactory || noCtrl || noRes;

        const btn = document.createElement('button');
        btn.className = `cmd-btn${disabled ? ' disabled' : ''}`;
        btn.innerHTML = `
          <div class="cb-top"><span>${u.name}</span><span>דרגה ${u.tier}</span></div>
          <div class="cb-sub">${lockedFactory ? `דורש מפעל דרגה ${u.tier}` : lockedTech ? `דורש טכנולוגיה דרגה ${u.techReq}` : (ROLE_LABELS[u.role] ?? u.role)}</div>
          <div class="cb-cost">${u.cost.metal}M ${u.cost.energy}E ${u.cost.crystal}C • ◈${u.controlCost}</div>
        `;
        btn.title = u.desc;
        if (!disabled) {
          btn.onclick = () => this.cb.onTrainUnit(selBuilding.id, u.id);
        }
        grid.appendChild(btn);
      }
      return;
    }

    if (mode === 'tech') {
      const bDef = getBuildingDef(p.factionId, selBuilding.defId);
      const bonusPct = Math.round((bDef.researchSpeedBonus ?? 0) * 100);
      titleEl.textContent = `${bDef.name} — מחקר טכנולוגי${bonusPct > 0 ? ` (+${bonusPct}% מהירות)` : ''}`;
      backBtn.classList.remove('hidden');

      for (const t of faction.techTree) {
        const done = Boolean(p.researchedTechs[t.id]);
        const lockedLab = selBuilding.tier < t.reqLabTier;
        const lockedTier = t.tier > p.unlockedTier;
        const noRes = !this._canAfford(p.resources, t.cost);
        const disabled = done || lockedLab || lockedTier || Boolean(selBuilding.researchQueue) || noRes;

        const btn = document.createElement('button');
        btn.className = `cmd-btn${disabled ? ' disabled' : ''}`;
        btn.innerHTML = `
          <div class="cb-top"><span>${t.name}</span><span>${done ? 'נחקר' : `דרגה ${t.reqLabTier}`}</span></div>
          <div class="cb-sub">${done ? 'המחקר הושלם' : lockedLab ? `דורש מעבדה דרגה ${t.reqLabTier}` : t.desc.slice(0, 42)}</div>
          <div class="cb-cost">${t.cost.metal}M ${t.cost.energy}E ${t.cost.crystal}C</div>
        `;
        btn.title = t.desc;
        if (!disabled) {
          btn.onclick = () => this.cb.onResearch(selBuilding.id, t.id);
        }
        grid.appendChild(btn);
      }
      return;
    }

    if (this.activeCategory) {
      const cat = CATEGORY_BY_ID[this.activeCategory];
      titleEl.textContent = `${cat.name} (3 גרסאות)`;
      backBtn.classList.remove('hidden');

      const variants = faction.buildingsByCategory[this.activeCategory];
      for (const b of variants) {
        const locked = b.techReq > p.unlockedTier || !p.hasMainBase;
        const noCtrl = p.controlUsed + b.controlCost > p.controlMax;
        const noRes = !this._canAfford(p.resources, b.cost);
        const disabled = locked || noCtrl || noRes;

        const btn = document.createElement('button');
        btn.className = `cmd-btn${disabled ? ' disabled' : ''}`;
        btn.innerHTML = `
          <div class="cb-top"><span>${b.name}</span><span>דרגה ${b.tier}</span></div>
          <div class="cb-sub">${!p.hasMainBase ? 'הבסיס הראשי הושמד!' : b.techReq > p.unlockedTier ? `דורש טכנולוגיה דרגה ${b.techReq}` : b.desc.slice(0, 45)}</div>
          <div class="cb-cost">${b.cost.metal}M ${b.cost.energy}E ${b.cost.crystal}C • ◈${b.controlCost}${b.controlGain ? ` (+${b.controlGain})` : ''}</div>
        `;
        btn.title = b.desc;
        if (!disabled) {
          btn.onclick = () => this.cb.onSelectBuild(b);
        }
        grid.appendChild(btn);
      }
      return;
    }

    titleEl.textContent = p.hasMainBase ? 'תפריט בנייה (9 קטגוריות)' : 'הבסיס הראשי הושמד — הבנייה מושבתת';
    backBtn.classList.add('hidden');
    for (const cat of BUILDING_CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = 'cmd-btn';
      btn.innerHTML = `
        <div class="cb-top"><span>${cat.icon} ${cat.name}</span><span>[${cat.hotkey}]</span></div>
        <div class="cb-sub">3 גרסאות לפלג</div>
        <div class="cb-cost">${cat.desc.slice(0, 38)}...</div>
      `;
      btn.title = cat.desc;
      btn.onclick = () => {
        this.activeCategory = cat.id;
        this._lastCmdKey = '';
      };
      grid.appendChild(btn);
    }
  }

  _canAfford(res, cost) {
    return (res.metal >= (cost.metal ?? 0)) && (res.energy >= (cost.energy ?? 0)) && (res.crystal >= (cost.crystal ?? 0));
  }
}
