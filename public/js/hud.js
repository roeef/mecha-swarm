import * as THREE from 'three';
import { BUILDING_CATEGORIES, CATEGORY_BY_ID, MAP_SIZE, HALF_MAP, FOG_GRID } from '../shared/constants.js';
import { FACTIONS_BY_ID, getBuildingDef, getUnitDef } from '../shared/factions.js';
import { createUnitMesh, createBuildingMesh } from './models.js';

export class FactionPreview3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 2, 0.5, 100);
    this.camera.position.set(0, 7.5, 13.5);
    this.camera.lookAt(0, 1.8, 0);

    this.scene.add(new THREE.HemisphereLight(0xa5d8ff, 0x1a1e2e, 1.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(8, 16, 10);
    this.scene.add(sun);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.8, 0.3, 24),
      new THREE.MeshStandardMaterial({ color: 0x162235, metalness: 0.7, roughness: 0.35 })
    );
    floor.position.y = -0.15;
    this.scene.add(floor);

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

    this.activeCategory = null; // null = 9 categories overview, string = 3 variants inside category
    this.contextMode = 'build'; // 'build' | 'production' | 'tech'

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

    // Top bar
    document.getElementById('hud-faction-emblem').textContent = faction.emblem;
    document.getElementById('hud-faction-name').textContent = faction.name;
    document.getElementById('hud-tech-tier').textContent = `Tier ${p.unlockedTier} Tech`;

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
    this._renderMinimap(snapshot, mapData, camTarget);
    this._renderAbilities(p, faction);
    this._renderInspector(snapshot, selectedIds);
    this._renderCommandCard(snapshot, selectedIds, faction);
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

    // Obstacles
    ctx.fillStyle = '#263244';
    for (const obs of mapData.obstacles) {
      ctx.beginPath();
      ctx.arc(toPx(obs.x), toPx(obs.z), Math.max(2, (obs.radius / MAP_SIZE) * size), 0, Math.PI * 2);
      ctx.fill();
    }

    // Resource nodes
    for (const r of snapshot.resources) {
      ctx.fillStyle = r.type === 'metal' ? '#d99b43' : r.type === 'energy' ? '#38d9f5' : '#e056fd';
      ctx.fillRect(toPx(r.x) - 2, toPx(r.z) - 2, 4, 4);
    }

    // Buildings
    for (const b of snapshot.buildings) {
      ctx.fillStyle = b.playerId === snapshot.playerId ? '#38bdf8' : '#ef4444';
      const s = b.category === 'base' ? 6 : 4;
      ctx.fillRect(toPx(b.x) - s / 2, toPx(b.z) - s / 2, s, s);
    }

    // Units
    for (const u of snapshot.units) {
      ctx.fillStyle = u.playerId === snapshot.playerId ? '#86efac' : '#fb7185';
      ctx.beginPath();
      ctx.arc(toPx(u.x), toPx(u.z), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fog overlay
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

    // Camera viewport rectangle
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
        <div class="ab-name">[T${idx + 1}] ${ab.name} ${cd > 0 ? `(${cd}s)` : ''}</div>
        <div class="ab-sub">${unlocked ? `Cost: ${ab.cost.metal}M ${ab.cost.energy}E ${ab.cost.crystal}C` : `Build Tier ${idx + 1} Ability Spire`}</div>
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
      container.innerHTML = `<div class="empty-inspector">Select units or structures. Left-drag to box-select. Right-click to move, attack, gather, or garrison bunkers.</div>`;
      return;
    }

    if (selBuildings.length >= 1 && selUnits.length === 0) {
      const b = selBuildings[0];
      const def = getBuildingDef(b.factionId, b.defId);
      const isMine = b.playerId === snapshot.playerId;
      let extraHtml = '';
      if (!b.completed) {
        extraHtml += `<div class="insp-stats">Under construction: ${Math.round(b.buildProgress * 100)}%</div>`;
      }
      if (def.bunkerSlots > 0) {
        extraHtml += `<div class="insp-stats">Garrison: ${b.garrisonIds.length} / ${def.bunkerSlots} units</div>`;
        if (isMine && b.garrisonIds.length > 0) {
          extraHtml += `<div class="insp-actions"><button id="btn-unload-bunker" class="cmd-back">Unload All Units</button></div>`;
        }
      }
      if (b.queue.length > 0) {
        extraHtml += `<div class="insp-stats">Training Queue (${b.queue.length}): ${b.queue.map((q) => `${getUnitDef(b.factionId, q.unitDefId)?.name} (${Math.ceil(q.remaining)}s)`).join(' • ')}</div>`;
      }
      if (b.researchQueue) {
        extraHtml += `<div class="insp-stats">Researching: ${b.researchQueue.techId} (${Math.ceil(b.researchQueue.remaining)}s)</div>`;
      }

      container.innerHTML = `
        <div class="insp-head">
          <span class="insp-title">${def.name} (Tier ${def.tier})</span>
          <span>HP ${Math.ceil(b.hp)}/${b.hpMax}${b.shieldMax ? ` • Shield ${Math.ceil(b.shield)}/${b.shieldMax}` : ''}</span>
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
        if (u.canBurrow) actions += `<button id="btn-u-burrow" class="cmd-back">${u.burrowed ? 'Unburrow (B)' : 'Burrow (B)'}</button>`;
        if (u.canCloak) actions += `<button id="btn-u-cloak" class="cmd-back">${u.cloaked ? 'Decloak (C)' : 'Cloak (C)'}</button>`;
        if (u.canScavenge) actions += `<button id="btn-u-scav" class="cmd-back">Scavenge Wrecks</button>`;
        if (u.canHijack) actions += `<button id="btn-u-hijack" class="cmd-back">Hijack Mode (H)</button>`;
      }
      container.innerHTML = `
        <div class="insp-head">
          <span class="insp-title">${def.name}</span>
          <span>HP ${Math.ceil(u.hp)}/${u.hpMax}${u.shieldMax ? ` • Shield ${Math.ceil(u.shield)}` : ''}</span>
        </div>
        <div class="insp-stats">
          <span>DMG: ${def.damage}</span>
          <span>RNG: ${def.range}</span>
          <span>ARM: ${u.armor}</span>
          <span>SPD: ${def.speed}</span>
          ${u.cargoAmount > 0 ? `<span>Cargo: ${Math.floor(u.cargoAmount)} ${u.cargoType}</span>` : ''}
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
          <span class="insp-title">${selUnits.length} Units Selected</span>
          <div class="insp-actions">
            ${canBurrow ? `<button id="btn-u-burrow" class="cmd-back">Toggle Burrow (B)</button>` : ''}
            ${canCloak ? `<button id="btn-u-cloak" class="cmd-back">Toggle Cloak (C)</button>` : ''}
            ${canScav ? `<button id="btn-u-scav" class="cmd-back">Scavenge</button>` : ''}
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
      titleEl.textContent = `${bDef.name} — Train Units`;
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
          <div class="cb-top"><span>${u.name}</span><span>T${u.tier}</span></div>
          <div class="cb-sub">${lockedFactory ? `Need T${u.tier} Factory` : lockedTech ? `Need T${u.techReq} Tech` : u.role.toUpperCase()}</div>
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
      titleEl.textContent = `${bDef.name} — Tech Research`;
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
          <div class="cb-top"><span>${t.name}</span><span>${done ? 'DONE' : `T${t.reqLabTier}`}</span></div>
          <div class="cb-sub">${done ? 'Researched' : lockedLab ? `Need T${t.reqLabTier} Lab` : t.desc.slice(0, 42)}</div>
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
      titleEl.textContent = `${cat.name} (3 Variants)`;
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
          <div class="cb-top"><span>${b.name}</span><span>T${b.tier}</span></div>
          <div class="cb-sub">${!p.hasMainBase ? 'Main Base Lost!' : b.techReq > p.unlockedTier ? `Requires Tier ${b.techReq} Tech` : b.desc.slice(0, 45)}</div>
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

    // 9 Building Categories Grid
    titleEl.textContent = p.hasMainBase ? 'Build Menu (9 Categories)' : 'Main Base Destroyed — Build Disabled';
    backBtn.classList.add('hidden');
    for (const cat of BUILDING_CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = 'cmd-btn';
      btn.innerHTML = `
        <div class="cb-top"><span>${cat.name}</span><span>[${cat.hotkey}]</span></div>
        <div class="cb-sub">3 Faction Variants</div>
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
