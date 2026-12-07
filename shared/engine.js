import {
  RESOURCES,
  MAP_SIZE,
  HALF_MAP,
  FOG_GRID,
  SIM_DT,
  STARTING_RESOURCES,
  BASE_STORAGE_CAP,
  BASE_CONTROL_CAP,
  MAIN_BASE_LOST_COUNTDOWN,
  HARVESTER_CARRY_CAP,
  HARVEST_RATE
} from './constants.js';
import { FACTIONS_BY_ID, getBuildingDef, getUnitDef, getTechDef } from './factions.js';
import { generateMap, isPointInObstacle, clampToMap, findNearestOpenPoint } from './map.js';

export class GameEngine {
  constructor(options = {}) {
    const seed = options.seed ?? Math.floor(Math.random() * 1000000);
    this.map = generateMap(seed);
    this.time = 0;
    this.tickCount = 0;
    this.nextEntityId = 1;
    this.winner = null; // null | 0 | 1 | 'draw'
    this.winReason = '';

    const f0 = options.factions?.[0] ?? 'swarmers';
    const f1 = options.factions?.[1] ?? 'ironclads';
    const names = options.names ?? ['Commander Alpha', 'Commander Omega'];

    this.players = [
      this._createPlayer(0, f0, names[0], options.resourceMultipliers?.[0] ?? 1),
      this._createPlayer(1, f1, names[1], options.resourceMultipliers?.[1] ?? 1)
    ];

    this.buildings = [];
    this.units = [];
    this.hazards = [];   // acid pools, laser webs, emp storms
    this.wreckages = []; // battlefield wrecks for Junk-Weavers
    this.events = [];    // transient VFX events per tick
    this.pendingDrops = []; // delayed tactical effects if needed

    this._initStartingForces();
    this.recalculateAllCaps();
    this.updateFogOfWar();
  }

  _createPlayer(id, factionId, name, resourceMultiplier = 1) {
    if (!FACTIONS_BY_ID[factionId]) {
      throw new Error(`Unknown faction: ${factionId}`);
    }
    return {
      id,
      name,
      factionId,
      resourceMultiplier,
      resources: { ...STARTING_RESOURCES },
      storageMax: { ...BASE_STORAGE_CAP },
      controlUsed: 0,
      controlMax: BASE_CONTROL_CAP,
      unlockedTier: 1,
      researchedTechs: {},
      techBonuses: {
        damageMult: 1,
        armorBonus: 0,
        hpMult: 1,
        speedMult: 1,
        protocol: false
      },
      abilityCooldowns: [0, 0, 0],
      unlockedAbilities: [false, false, false],
      hasMainBase: true,
      mainBaseLostTimer: MAIN_BASE_LOST_COUNTDOWN,
      incomeRate: { metal: 0, energy: 0, crystal: 0 },
      stats: {
        unitsBuilt: 0,
        unitsLost: 0,
        buildingsBuilt: 0,
        resourcesHarvested: 0
      },
      fog: new Uint8Array(FOG_GRID * FOG_GRID),
      alerts: []
    };
  }

  _initStartingForces() {
    for (const spawn of this.map.spawns) {
      const p = this.players[spawn.playerId];
      const faction = FACTIONS_BY_ID[p.factionId];
      const baseDef = faction.buildingsByCategory.base[0];
      this._spawnBuilding(p.id, baseDef, spawn.x, spawn.z, true);

      const harvDef = faction.units.find((u) => u.role === 'harvester');
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        const ux = spawn.x + Math.cos(ang) * 7.5;
        const uz = spawn.z + Math.sin(ang) * 7.5;
        const u = this._spawnUnit(p.id, harvDef, ux, uz);
        // Auto-assign initial harvesters across Metal, Energy, and Crystal
        const desiredType = i < 2 ? 'metal' : i === 2 ? 'energy' : 'crystal';
        const node = this._findNearestResource(ux, uz, desiredType);
        if (node) {
          u.state = 'gathering';
          u.targetResourceId = node.id;
        }
      }
    }
  }

  _allocId(prefix) {
    return `${prefix}_${this.nextEntityId++}`;
  }

  _pushEvent(type, data) {
    if (this.events.length < 180) {
      this.events.push({ type, time: this.time, ...data });
    }
  }

  _pushAlert(playerId, text, severity = 'info') {
    const p = this.players[playerId];
    if (!p) return;
    p.alerts.push({ text, severity, time: this.time });
    if (p.alerts.length > 6) p.alerts.shift();
  }

  _spawnBuilding(playerId, def, x, z, completed = false) {
    const p = this.players[playerId];
    const hpMax = Math.round(def.hp * p.techBonuses.hpMult);
    const shieldMax = def.shield ?? 0;
    const b = {
      id: this._allocId('b'),
      playerId,
      factionId: p.factionId,
      defId: def.id,
      category: def.category,
      tier: def.tier,
      x,
      z,
      radius: def.radius,
      hp: completed ? hpMax : Math.max(10, Math.round(hpMax * 0.15)),
      hpMax,
      shield: completed ? shieldMax : 0,
      shieldMax,
      armor: def.armor + p.techBonuses.armorBonus,
      completed,
      buildProgress: completed ? 1 : 0,
      buildTime: def.buildTime,
      queue: [],          // for production buildings: { unitDefId, remaining, total }
      researchQueue: null, // for tech buildings: { techId, remaining, total }
      garrisonIds: [],    // for defense bunkers
      fireCooldown: 0,
      empTimer: 0,
      virusTimer: 0,
      shieldAuraBonus: 0,
      rallyPoint: { x: x + (playerId === 0 ? 7 : -7), z: z + (playerId === 0 ? 7 : -7) }
    };
    this.buildings.push(b);
    if (completed) {
      p.stats.buildingsBuilt++;
    }
    return b;
  }

  _spawnUnit(playerId, def, x, z) {
    const p = this.players[playerId];
    const open = def.isAir ? clampToMap(x, z, 3) : findNearestOpenPoint(this.map, x, z, 1.4);
    const hpMax = Math.round(def.hp * p.techBonuses.hpMult + (p.factionId === 'ironclads' && p.techBonuses.protocol ? 150 : 0));
    const shieldMax = def.shield ? Math.round(def.shield * (p.factionId === 'biolumes' && p.techBonuses.protocol ? 1.4 : 1)) : 0;
    const u = {
      id: this._allocId('u'),
      playerId,
      factionId: p.factionId,
      defId: def.id,
      role: def.role,
      rig: def.rig,
      x: open.x,
      z: open.z,
      vx: 0,
      vz: 0,
      facing: playerId === 0 ? Math.PI * 0.25 : -Math.PI * 0.75,
      radius: def.role === 'apex' ? 1.65 : def.role === 'siege' ? 1.35 : 1.05,
      hp: hpMax,
      hpMax,
      shield: shieldMax,
      shieldMax,
      armor: def.armor + p.techBonuses.armorBonus,
      isAir: def.isAir,
      canCloak: def.canCloak,
      canBurrow: def.canBurrow,
      canHijack: def.canHijack,
      canScavenge: def.canScavenge,
      cloaked: def.canCloak,
      ambushReady: def.canCloak,
      burrowed: false,
      garrisonedIn: null,
      state: 'idle', // idle | move | attackMove | attackTarget | gathering | returning | garrisoning | scavenging | hijacking
      moveTarget: null,
      targetId: null,
      targetResourceId: null,
      targetWreckId: null,
      cargoType: null,
      cargoAmount: 0,
      fireCooldown: 0,
      hijackCooldown: 0,
      cloakCooldown: 0,
      slowTimer: 0,
      slowFactor: 0,
      virusTimer: 0,
      blindTimer: 0,
      empTimer: 0,
      hiveBonus: 0,
      supportHeal: 0,
      supportRateBuff: 0,
      supportSpeedBuff: 0,
      supportArmorBuff: 0,
      shieldAuraBonus: 0
    };
    this.units.push(u);
    p.stats.unitsBuilt++;
    return u;
  }

  canAfford(player, cost) {
    for (const r of RESOURCES) {
      if ((cost[r] ?? 0) > player.resources[r] + 1e-6) return false;
    }
    return true;
  }

  spendResources(player, cost) {
    for (const r of RESOURCES) {
      player.resources[r] = Math.max(0, player.resources[r] - (cost[r] ?? 0));
    }
  }

  addResource(player, type, amount) {
    if (amount <= 0) return 0;
    const cap = player.storageMax[type];
    const before = player.resources[type];
    const after = Math.min(cap, before + amount);
    player.resources[type] = after;
    const gained = after - before;
    player.stats.resourcesHarvested += gained;
    return gained;
  }

  recalculateAllCaps() {
    for (const p of this.players) {
      const storage = { ...BASE_STORAGE_CAP };
      let controlMax = 0;
      let controlUsed = 0;
      let hasCompletedBase = false;
      let hasAnyBase = false;
      const unlockedAbilities = [false, false, false];

      for (const b of this.buildings) {
        if (b.playerId !== p.id) continue;
        const def = getBuildingDef(p.factionId, b.defId);
        if (!def) continue;
        controlUsed += def.controlCost;
        if (b.category === 'base') hasAnyBase = true;

        if (b.completed) {
          if (b.category === 'base') hasCompletedBase = true;
          controlMax += def.controlGain;
          if (def.storageGain) {
            for (const r of RESOURCES) {
              storage[r] += def.storageGain[r] ?? 0;
            }
          }
          if (b.category === 'ability' && def.abilityIndex >= 0) {
            unlockedAbilities[def.abilityIndex] = true;
          }
        }
        // Queued units reserve control capacity
        for (const q of b.queue) {
          const uDef = getUnitDef(p.factionId, q.unitDefId);
          if (uDef) controlUsed += uDef.controlCost;
        }
      }

      for (const u of this.units) {
        if (u.playerId !== p.id) continue;
        const uDef = getUnitDef(u.factionId, u.defId);
        if (uDef) controlUsed += uDef.controlCost;
      }

      p.storageMax = storage;
      for (const r of RESOURCES) {
        p.resources[r] = Math.min(p.resources[r], p.storageMax[r]);
      }
      p.controlMax = Math.max(0, controlMax);
      p.controlUsed = controlUsed;
      p.unlockedAbilities = unlockedAbilities;

      const prevBase = p.hasMainBase;
      p.hasMainBase = hasCompletedBase || hasAnyBase;
      if (prevBase && !p.hasMainBase) {
        p.mainBaseLostTimer = MAIN_BASE_LOST_COUNTDOWN;
        this._pushAlert(p.id, 'CRITICAL: Main Base destroyed! Construction disabled (-30% combat power).', 'danger');
      } else if (!prevBase && p.hasMainBase) {
        p.mainBaseLostTimer = MAIN_BASE_LOST_COUNTDOWN;
      }
    }
  }

  _canPlaceBuilding(playerId, def, x, z) {
    const p = this.players[playerId];
    if (!p.hasMainBase) {
      return { ok: false, error: 'Main Base destroyed: construction disabled.' };
    }
    if (def.techReq > p.unlockedTier) {
      return { ok: false, error: `Requires Tier ${def.techReq} Tech Research.` };
    }
    if (p.controlUsed + def.controlCost > p.controlMax) {
      return { ok: false, error: 'Insufficient Control Points. Build a Control structure.' };
    }
    if (!this.canAfford(p, def.cost)) {
      return { ok: false, error: 'Insufficient resources.' };
    }
    const lim = HALF_MAP - def.radius - 2;
    if (Math.abs(x) > lim || Math.abs(z) > lim) {
      return { ok: false, error: 'Location is outside battlefield bounds.' };
    }
    if (isPointInObstacle(this.map, x, z, def.radius + 0.6)) {
      return { ok: false, error: 'Blocked by terrain ridge.' };
    }
    for (const b of this.buildings) {
      const dist = Math.hypot(b.x - x, b.z - z);
      if (dist < b.radius + def.radius + 1.0) {
        return { ok: false, error: 'Too close to another building.' };
      }
    }
    for (const r of this.map.resources) {
      if (r.amount <= 0) continue;
      const dist = Math.hypot(r.x - x, r.z - z);
      if (dist < r.radius + def.radius + 1.2) {
        return { ok: false, error: 'Cannot build directly on resource nodes.' };
      }
    }
    return { ok: true };
  }

  issueCommand(playerId, cmd) {
    if (this.winner !== null) return { ok: false, error: 'Match already ended.' };
    const p = this.players[playerId];
    if (!p || !cmd || typeof cmd.type !== 'string') {
      return { ok: false, error: 'Invalid command.' };
    }

    switch (cmd.type) {
      case 'build': {
        const def = getBuildingDef(p.factionId, cmd.buildingDefId);
        if (!def) return { ok: false, error: 'Unknown building type.' };
        const check = this._canPlaceBuilding(playerId, def, cmd.x, cmd.z);
        if (!check.ok) return check;
        this.spendResources(p, def.cost);
        const b = this._spawnBuilding(playerId, def, cmd.x, cmd.z, false);
        this.recalculateAllCaps();
        this._pushEvent('buildStart', { x: b.x, z: b.z, playerId });
        return { ok: true, buildingId: b.id };
      }

      case 'train': {
        const b = this.buildings.find((x) => x.id === cmd.buildingId && x.playerId === playerId);
        if (!b || !b.completed || b.category !== 'production') {
          return { ok: false, error: 'Valid completed Factory required.' };
        }
        const bDef = getBuildingDef(p.factionId, b.defId);
        const uDef = getUnitDef(p.factionId, cmd.unitDefId);
        if (!uDef) return { ok: false, error: 'Unknown unit.' };
        if (uDef.tier > bDef.producesTierMax) {
          return { ok: false, error: `Requires Tier ${uDef.tier} Production Factory.` };
        }
        if (uDef.techReq > p.unlockedTier) {
          return { ok: false, error: `Requires Tier ${uDef.techReq} Tech Research.` };
        }
        if (b.queue.length >= 6) {
          return { ok: false, error: 'Production queue is full.' };
        }
        if (p.controlUsed + uDef.controlCost > p.controlMax) {
          return { ok: false, error: 'Control cap reached. Build a Control structure.' };
        }
        if (!this.canAfford(p, uDef.cost)) {
          return { ok: false, error: 'Insufficient resources.' };
        }
        this.spendResources(p, uDef.cost);
        b.queue.push({ unitDefId: uDef.id, remaining: uDef.buildTime, total: uDef.buildTime });
        this.recalculateAllCaps();
        return { ok: true };
      }

      case 'cancelTrain': {
        const b = this.buildings.find((x) => x.id === cmd.buildingId && x.playerId === playerId);
        if (!b || cmd.index < 0 || cmd.index >= b.queue.length) return { ok: false };
        const [removed] = b.queue.splice(cmd.index, 1);
        const uDef = getUnitDef(p.factionId, removed.unitDefId);
        if (uDef) {
          for (const r of RESOURCES) this.addResource(p, r, uDef.cost[r] ?? 0);
        }
        this.recalculateAllCaps();
        return { ok: true };
      }

      case 'research': {
        const b = this.buildings.find((x) => x.id === cmd.buildingId && x.playerId === playerId);
        if (!b || !b.completed || b.category !== 'tech') {
          return { ok: false, error: 'Completed Tech Research building required.' };
        }
        if (b.researchQueue) {
          return { ok: false, error: 'Lab is already researching.' };
        }
        const tech = getTechDef(p.factionId, cmd.techId);
        if (!tech) return { ok: false, error: 'Unknown research.' };
        if (p.researchedTechs[tech.id]) return { ok: false, error: 'Already researched.' };
        // Ensure no other lab is researching the exact same tech
        const duplicate = this.buildings.some((other) => other.playerId === playerId && other.researchQueue?.techId === tech.id);
        if (duplicate) return { ok: false, error: 'Already researching in another lab.' };

        if (b.tier < tech.reqLabTier) {
          return { ok: false, error: `Requires Tier ${tech.reqLabTier} Tech Research building.` };
        }
        if (tech.tier > p.unlockedTier) {
          return { ok: false, error: `Requires Tier ${tech.tier} unlock first.` };
        }
        if (!this.canAfford(p, tech.cost)) {
          return { ok: false, error: 'Insufficient resources.' };
        }
        this.spendResources(p, tech.cost);
        b.researchQueue = { techId: tech.id, remaining: tech.time, total: tech.time };
        return { ok: true };
      }

      case 'move':
      case 'attackMove': {
        const ids = new Set(cmd.unitIds ?? []);
        const dest = clampToMap(cmd.x, cmd.z, 3);
        const count = ids.size;
        let idx = 0;
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || u.garrisonedIn) continue;
          const cols = Math.ceil(Math.sqrt(count));
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          const spacing = 2.6;
          const ox = (col - (cols - 1) / 2) * spacing;
          const oz = (row - (cols - 1) / 2) * spacing;
          const pt = u.isAir || u.burrowed
            ? clampToMap(dest.x + ox, dest.z + oz, 2.5)
            : findNearestOpenPoint(this.map, dest.x + ox, dest.z + oz, u.radius);
          u.state = cmd.type === 'attackMove' ? 'attackMove' : 'move';
          u.moveTarget = pt;
          u.targetId = null;
          u.targetResourceId = null;
          idx++;
        }
        return { ok: true };
      }

      case 'attackTarget': {
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || u.garrisonedIn) continue;
          u.state = 'attackTarget';
          u.targetId = cmd.targetId;
          u.moveTarget = null;
        }
        return { ok: true };
      }

      case 'gather': {
        const res = this.map.resources.find((r) => r.id === cmd.resourceId && r.amount > 0);
        if (!res) return { ok: false, error: 'Resource depleted.' };
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || u.role !== 'harvester') continue;
          u.state = 'gathering';
          u.targetResourceId = res.id;
          u.moveTarget = null;
        }
        return { ok: true };
      }

      case 'garrison': {
        const bunker = this.buildings.find((b) => b.id === cmd.bunkerId && b.playerId === playerId && b.completed);
        if (!bunker) return { ok: false, error: 'Invalid bunker.' };
        const bDef = getBuildingDef(p.factionId, bunker.defId);
        if (!bDef || !bDef.bunkerSlots) return { ok: false, error: 'Building cannot garrison units.' };
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id)) continue;
          if (u.isAir || u.role === 'harvester' || u.role === 'apex' || u.garrisonedIn) continue;
          u.state = 'garrisoning';
          u.targetId = bunker.id;
        }
        return { ok: true };
      }

      case 'unloadBunker': {
        const bunker = this.buildings.find((b) => b.id === cmd.bunkerId && b.playerId === playerId);
        if (!bunker) return { ok: false };
        this._ejectBunker(bunker);
        return { ok: true };
      }

      case 'toggleBurrow': {
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || !u.canBurrow || u.garrisonedIn) continue;
          this._setBurrow(u, !u.burrowed);
        }
        return { ok: true };
      }

      case 'toggleCloak': {
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || !u.canCloak || u.garrisonedIn) continue;
          u.cloaked = !u.cloaked;
          if (u.cloaked) u.ambushReady = true;
        }
        return { ok: true };
      }

      case 'hijack': {
        const target = this.units.find((u) => u.id === cmd.targetId && u.playerId !== playerId && !u.garrisonedIn);
        if (!target || target.role === 'harvester') return { ok: false, error: 'Invalid hijack target.' };
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || !u.canHijack) continue;
          u.state = 'hijacking';
          u.targetId = target.id;
        }
        return { ok: true };
      }

      case 'scavenge': {
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id) || !u.canScavenge) continue;
          u.state = 'scavenging';
          u.targetWreckId = cmd.wreckId ?? null;
        }
        return { ok: true };
      }

      case 'setRally': {
        const b = this.buildings.find((x) => x.id === cmd.buildingId && x.playerId === playerId);
        if (!b) return { ok: false };
        b.rallyPoint = clampToMap(cmd.x, cmd.z, 3);
        return { ok: true };
      }

      case 'ability': {
        return this._castAbility(playerId, cmd.abilityIndex, cmd.x, cmd.z);
      }

      case 'stop': {
        const ids = new Set(cmd.unitIds ?? []);
        for (const u of this.units) {
          if (u.playerId !== playerId || !ids.has(u.id)) continue;
          u.state = 'idle';
          u.moveTarget = null;
          u.targetId = null;
        }
        return { ok: true };
      }

      default:
        return { ok: false, error: `Unsupported command: ${cmd.type}` };
    }
  }

  _setBurrow(u, burrowed) {
    if (u.burrowed === burrowed) return;
    u.burrowed = burrowed;
    if (burrowed) {
      this._pushEvent('burrow', { x: u.x, z: u.z, into: true, playerId: u.playerId });
    } else {
      // Unburrowing triggers Sub-Terran Seismic Emergence Shockwave!
      const p = this.players[u.playerId];
      const shockMult = p.techBonuses.protocol ? 2.0 : 1.0;
      const radius = 8.5;
      for (const foe of this.units) {
        if (foe.playerId === u.playerId || foe.isAir || foe.garrisonedIn) continue;
        if (Math.hypot(foe.x - u.x, foe.z - u.z) <= radius) {
          this._applyDamageToUnit(foe, 18 * shockMult, u, false);
          foe.slowTimer = Math.max(foe.slowTimer, 3.5);
          foe.slowFactor = Math.max(foe.slowFactor, 0.45);
        }
      }
      for (const fb of this.buildings) {
        if (fb.playerId === u.playerId) continue;
        if (Math.hypot(fb.x - u.x, fb.z - u.z) <= radius + fb.radius) {
          this._applyDamageToBuilding(fb, 42 * shockMult, u);
        }
      }
      this._pushEvent('burrow', { x: u.x, z: u.z, into: false, radius, playerId: u.playerId });
    }
  }

  _ejectBunker(bunker) {
    for (let i = 0; i < bunker.garrisonIds.length; i++) {
      const uid = bunker.garrisonIds[i];
      const u = this.units.find((x) => x.id === uid);
      if (!u) continue;
      u.garrisonedIn = null;
      const ang = (i / Math.max(1, bunker.garrisonIds.length)) * Math.PI * 2;
      const open = findNearestOpenPoint(
        this.map,
        bunker.x + Math.cos(ang) * (bunker.radius + 2.2),
        bunker.z + Math.sin(ang) * (bunker.radius + 2.2),
        u.radius
      );
      u.x = open.x;
      u.z = open.z;
      u.state = 'idle';
    }
    bunker.garrisonIds = [];
  }

  _castAbility(playerId, index, tx, tz) {
    const p = this.players[playerId];
    const faction = FACTIONS_BY_ID[p.factionId];
    const ab = faction.abilities[index];
    if (!ab) return { ok: false, error: 'Invalid ability.' };
    if (!p.unlockedAbilities[index]) {
      return { ok: false, error: `Build Tier ${index + 1} Ability building first.` };
    }
    if (p.abilityCooldowns[index] > 0) {
      return { ok: false, error: 'Ability is on cooldown.' };
    }
    if (!this.canAfford(p, ab.cost)) {
      return { ok: false, error: 'Insufficient resources for ability.' };
    }
    this.spendResources(p, ab.cost);
    p.abilityCooldowns[index] = ab.cooldown;

    const target = clampToMap(tx ?? 0, tz ?? 0, 4);
    const radius = ab.radius ?? 10;

    // Apply faction-specific ability effects
    switch (ab.id) {
      case 'sw_ab1': { // Pheromone Surge
        this.hazards.push({ id: this._allocId('hz'), kind: 'pheromone', playerId, x: target.x, z: target.z, radius, timer: ab.duration });
        break;
      }
      case 'sw_ab2': { // Drop-Pod Brood
        const uDef = getUnitDef(p.factionId, 'sw_striker');
        for (let i = 0; i < 4; i++) {
          if (p.controlUsed + uDef.controlCost <= p.controlMax) {
            const ang = (i / 4) * Math.PI * 2;
            this._spawnUnit(playerId, uDef, target.x + Math.cos(ang) * 2.5, target.z + Math.sin(ang) * 2.5);
          }
        }
        this.recalculateAllCaps();
        break;
      }
      case 'sw_ab3': { // Locust Protocol
        this.hazards.push({ id: this._allocId('hz'), kind: 'locust_global', playerId, x: 0, z: 0, radius: 999, timer: ab.duration });
        break;
      }
      case 'ir_ab1': { // Bulldozer Brace
        this.hazards.push({ id: this._allocId('hz'), kind: 'armor_aura', playerId, x: target.x, z: target.z, radius, timer: ab.duration });
        break;
      }
      case 'ir_ab2': { // Siege Shell Barrage
        for (const u of this.units) {
          if (u.playerId !== playerId && !u.garrisonedIn && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            this._applyDamageToUnit(u, 150, null, true);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            this._applyDamageToBuilding(b, 260, null);
          }
        }
        break;
      }
      case 'ir_ab3': { // Aegis Iron Dome
        for (const u of this.units) {
          if (u.playerId === playerId && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.shieldMax = Math.max(u.shieldMax, 120);
            u.shield = Math.min(u.shieldMax, u.shield + 120);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId === playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            b.shieldMax = Math.max(b.shieldMax, 250);
            b.shield = Math.min(b.shieldMax, b.shield + 250);
          }
        }
        break;
      }
      case 'ph_ab1': { // Laser-Web Snare
        this.hazards.push({ id: this._allocId('hz'), kind: 'laser_web', playerId, x: target.x, z: target.z, radius, timer: ab.duration, dps: 16 });
        break;
      }
      case 'ph_ab2': { // Mass Veil Cloak
        for (const u of this.units) {
          if (u.playerId === playerId && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.cloaked = true;
            u.ambushReady = true;
            u.cloakCooldown = 0;
          }
        }
        break;
      }
      case 'ph_ab3': { // Shadow Execution Strike
        for (const u of this.units) {
          if (u.playerId !== playerId && !u.garrisonedIn && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            this._applyDamageToUnit(u, 240, null, true);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            this._applyDamageToBuilding(b, 200, null);
          }
        }
        break;
      }
      case 'sk_ab1': { // Micro-EMP Pulse
        for (const u of this.units) {
          if (u.playerId !== playerId && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.empTimer = Math.max(u.empTimer, ab.duration);
            u.shield = 0;
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            b.empTimer = Math.max(b.empTimer, ab.duration);
            b.shield = 0;
          }
        }
        break;
      }
      case 'sk_ab2': { // Wasp Airlift Wing
        const uDef = getUnitDef(p.factionId, 'sk_hornet');
        for (let i = 0; i < 3; i++) {
          if (p.controlUsed + uDef.controlCost <= p.controlMax) {
            const ang = (i / 3) * Math.PI * 2;
            this._spawnUnit(playerId, uDef, target.x + Math.cos(ang) * 2.5, target.z + Math.sin(ang) * 2.5);
          }
        }
        this.recalculateAllCaps();
        break;
      }
      case 'sk_ab3': { // Ion Tempest Strike
        for (const u of this.units) {
          if (u.playerId !== playerId && !u.garrisonedIn && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.empTimer = Math.max(u.empTimer, 6);
            u.shield = 0;
            this._applyDamageToUnit(u, 210, null, true);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            b.empTimer = Math.max(b.empTimer, 6);
            b.shield = 0;
            this._applyDamageToBuilding(b, 220, null);
          }
        }
        break;
      }
      case 'su_ab1': { // Tectonic Tremor
        this.hazards.push({ id: this._allocId('hz'), kind: 'tremor', playerId, x: target.x, z: target.z, radius, timer: ab.duration, dps: 14 });
        break;
      }
      case 'su_ab2': { // Subterranean Worm-Breach
        const uDef = getUnitDef(p.factionId, 'su_mole');
        for (let i = 0; i < 3; i++) {
          if (p.controlUsed + uDef.controlCost <= p.controlMax) {
            const ang = (i / 3) * Math.PI * 2;
            const nu = this._spawnUnit(playerId, uDef, target.x + Math.cos(ang) * 2.5, target.z + Math.sin(ang) * 2.5);
            nu.burrowed = true;
            this._setBurrow(nu, false); // trigger emergence shockwave
          }
        }
        this.recalculateAllCaps();
        break;
      }
      case 'su_ab3': { // Fault-Line Cataclysm
        for (const u of this.units) {
          if (u.playerId !== playerId && !u.garrisonedIn && !u.isAir && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.slowTimer = 5;
            u.slowFactor = 0.6;
            this._applyDamageToUnit(u, 220, null, true);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            this._applyDamageToBuilding(b, 420, null);
          }
        }
        break;
      }
      case 'pa_ab1': { // Malware Injection
        for (const u of this.units) {
          if (u.playerId !== playerId && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.virusTimer = ab.duration;
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            b.virusTimer = ab.duration;
          }
        }
        break;
      }
      case 'pa_ab2': { // Mass Siphon Cloud
        this.hazards.push({ id: this._allocId('hz'), kind: 'siphon_cloud', playerId, x: target.x, z: target.z, radius, timer: ab.duration, dps: 18 });
        break;
      }
      case 'pa_ab3': { // Override Plague
        let hijacked = 0;
        for (const u of this.units) {
          if (hijacked >= 2) break;
          if (u.playerId !== playerId && u.role !== 'harvester' && !u.garrisonedIn && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            const uDef = getUnitDef(u.factionId, u.defId);
            if (p.controlUsed + (uDef?.controlCost ?? 1) <= p.controlMax) {
              u.playerId = playerId;
              u.state = 'idle';
              u.targetId = null;
              hijacked++;
            }
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            b.empTimer = Math.max(b.empTimer, 7);
          }
        }
        this.recalculateAllCaps();
        break;
      }
      case 'bi_ab1': { // Blinding Solar Flare
        for (const u of this.units) {
          if (u.playerId !== playerId && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.blindTimer = Math.max(u.blindTimer, ab.duration);
          }
        }
        break;
      }
      case 'bi_ab2': { // Prismatic Shield Dome
        for (const u of this.units) {
          if (u.playerId === playerId && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            u.shieldMax = Math.max(u.shieldMax, 140);
            u.shield = Math.min(u.shieldMax, u.shield + 180);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId === playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            b.shieldMax = Math.max(b.shieldMax, 240);
            b.shield = Math.min(b.shieldMax, b.shield + 200);
          }
        }
        break;
      }
      case 'bi_ab3': { // Orbital Solar Beam
        for (const u of this.units) {
          if (u.playerId !== playerId && !u.garrisonedIn && Math.hypot(u.x - target.x, u.z - target.z) <= radius) {
            this._applyDamageToUnit(u, 320, null, true);
          }
        }
        for (const b of this.buildings) {
          if (b.playerId !== playerId && Math.hypot(b.x - target.x, b.z - target.z) <= radius + b.radius) {
            this._applyDamageToBuilding(b, 340, null);
          }
        }
        break;
      }
      case 'ju_ab1': { // Corrosive Barrel Drop
        this.hazards.push({ id: this._allocId('hz'), kind: 'acid', playerId, x: target.x, z: target.z, radius, timer: ab.duration, dps: 22 });
        break;
      }
      case 'ju_ab2': { // Scrap-Bot Reanimation
        const uDef = getUnitDef(p.factionId, 'ju_roach');
        let spawned = 0;
        for (let i = this.wreckages.length - 1; i >= 0 && spawned < 4; i--) {
          const w = this.wreckages[i];
          if (Math.hypot(w.x - target.x, w.z - target.z) <= radius) {
            if (p.controlUsed + uDef.controlCost <= p.controlMax) {
              this._spawnUnit(playerId, uDef, w.x, w.z);
              this.wreckages.splice(i, 1);
              spawned++;
            }
          }
        }
        // Always spawn at least 1 scrap drone from ambient debris if none nearby
        if (spawned === 0 && p.controlUsed + uDef.controlCost <= p.controlMax) {
          this._spawnUnit(playerId, uDef, target.x, target.z);
        }
        this.recalculateAllCaps();
        break;
      }
      case 'ju_ab3': { // Meltdown Acid Rain
        this.hazards.push({ id: this._allocId('hz'), kind: 'acid', playerId, x: target.x, z: target.z, radius, timer: ab.duration, dps: 36 });
        break;
      }
    }

    this._pushEvent('ability', { abilityId: ab.id, factionId: p.factionId, playerId, x: target.x, z: target.z, radius });
    return { ok: true };
  }

  step(dt = SIM_DT) {
    if (this.winner !== null) return;
    this.time += dt;
    this.tickCount++;
    this.events = [];

    // Reset income trackers smoothly every 2s
    if (this.tickCount % 40 === 0) {
      for (const p of this.players) {
        p.incomeRate = { metal: 0, energy: 0, crystal: 0 };
      }
    }

    // Cooldowns, alert expiration, and Main Base lost countdown
    for (const p of this.players) {
      if (p.alerts.length > 0) {
        p.alerts = p.alerts.filter((a) => this.time - a.time < 6.0);
      }
      for (let i = 0; i < 3; i++) {
        p.abilityCooldowns[i] = Math.max(0, p.abilityCooldowns[i] - dt);
      }
      if (!p.hasMainBase) {
        p.mainBaseLostTimer -= dt;
        if (p.mainBaseLostTimer <= 0) {
          this.winner = p.id === 0 ? 1 : 0;
          this.winReason = `${p.name}'s Main Base collapsed — command network offline.`;
          return;
        }
      }
    }

    this._updateBuildings(dt);
    this._updateSupportAndAuras(dt);
    this._updateHazards(dt);
    this._updateUnits(dt);
    this._cleanupDead();
    this.recalculateAllCaps();
    this.updateFogOfWar();
    this._checkVictory();
  }

  _updateBuildings(dt) {
    for (const b of this.buildings) {
      const p = this.players[b.playerId];
      const def = getBuildingDef(p.factionId, b.defId);
      if (!def) continue;

      if (b.empTimer > 0) b.empTimer = Math.max(0, b.empTimer - dt);
      if (b.virusTimer > 0) b.virusTimer = Math.max(0, b.virusTimer - dt);

      // Construction progress
      if (!b.completed) {
        const baseBonus = 1 + this._getBaseSpeedBonus(p.id);
        b.buildProgress += (dt / b.buildTime) * baseBonus;
        const targetHp = Math.round((0.15 + 0.85 * Math.min(1, b.buildProgress)) * b.hpMax);
        b.hp = Math.min(b.hpMax, Math.max(b.hp, targetHp));
        if (b.buildProgress >= 1) {
          b.buildProgress = 1;
          b.completed = true;
          b.shield = b.shieldMax;
          p.stats.buildingsBuilt++;
          this._pushEvent('buildDone', { x: b.x, z: b.z, playerId: b.playerId });
        }
        continue;
      }

      // Passive shield recharge
      if (b.shieldMax > 0 && b.empTimer <= 0) {
        b.shield = Math.min(b.shieldMax, b.shield + 6 * dt);
      }

      // Production queue
      if (b.queue.length > 0 && b.empTimer <= 0) {
        const speedMult = p.factionId === 'swarmers' && p.techBonuses.protocol ? 1.25 : 1.0;
        const item = b.queue[0];
        item.remaining -= dt * speedMult;
        if (item.remaining <= 0) {
          b.queue.shift();
          const uDef = getUnitDef(p.factionId, item.unitDefId);
          if (uDef) {
            const ang = Math.random() * Math.PI * 2;
            const sx = b.x + Math.cos(ang) * (b.radius + 2.2);
            const sz = b.z + Math.sin(ang) * (b.radius + 2.2);
            const u = this._spawnUnit(p.id, uDef, sx, sz);
            if (u.role === 'harvester') {
              const res = this._findNearestResource(b.x, b.z);
              if (res) {
                u.state = 'gathering';
                u.targetResourceId = res.id;
              }
            } else if (b.rallyPoint) {
              u.state = 'attackMove';
              u.moveTarget = findNearestOpenPoint(this.map, b.rallyPoint.x, b.rallyPoint.z, u.radius);
            }
          }
        }
      }

      // Tech Research queue
      if (b.researchQueue && b.empTimer <= 0) {
        b.researchQueue.remaining -= dt;
        if (b.researchQueue.remaining <= 0) {
          const tech = getTechDef(p.factionId, b.researchQueue.techId);
          b.researchQueue = null;
          if (tech) {
            this._applyTechComplete(p, tech);
          }
        }
      }

      // Turret & Bunker combat
      const garrisonBonus = b.garrisonIds.length * 7;
      const totalDmg = def.damage + garrisonBonus;
      if (totalDmg > 0 && b.empTimer <= 0) {
        b.fireCooldown = Math.max(0, b.fireCooldown - dt);
        if (b.fireCooldown <= 0) {
          const range = def.range;
          const target = this._findNearestEnemyUnit(p.id, b.x, b.z, range, def.detectorRange > 0);
          if (target) {
            const uDef = getUnitDef(target.factionId, target.defId);
            let dmg = totalDmg * p.techBonuses.damageMult;
            if (target.isAir) dmg *= def.aaMultiplier;
            if (!p.hasMainBase) dmg *= 0.7;
            if (b.virusTimer > 0) dmg *= 0.72;
            const rate = def.fireRate * (b.virusTimer > 0 ? 0.7 : 1);
            b.fireCooldown = 1 / Math.max(0.25, rate);

            if (def.aoeRadius > 0) {
              this._dealAoeDamage(p.id, target.x, target.z, def.aoeRadius, dmg, null, def.slowFactor);
            } else {
              this._applyDamageToUnit(target, dmg, null, false);
            }
            if (def.empDuration > 0) target.empTimer = Math.max(target.empTimer, def.empDuration);
            if (def.slowFactor > 0) {
              target.slowTimer = Math.max(target.slowTimer, 2.5);
              target.slowFactor = Math.max(target.slowFactor, def.slowFactor);
            }
            this._pushEvent('projectile', {
              x1: b.x,
              z1: b.z,
              y1: 4.5,
              x2: target.x,
              z2: target.z,
              y2: target.isAir ? 6.0 : 1.2,
              factionId: p.factionId,
              beam: p.factionId === 'biolumes'
            });
          }
        }
      }
    }
  }

  _getBaseSpeedBonus(playerId) {
    let best = 0;
    for (const b of this.buildings) {
      if (b.playerId === playerId && b.completed && b.category === 'base') {
        const def = getBuildingDef(b.factionId, b.defId);
        if (def && def.buildSpeedBonus > best) best = def.buildSpeedBonus;
      }
    }
    return best;
  }

  _applyTechComplete(player, tech) {
    player.researchedTechs[tech.id] = true;
    if (tech.effect === 'unlock_t2') {
      player.unlockedTier = Math.max(player.unlockedTier, 2);
      this._pushAlert(player.id, 'Tier II Architecture & Units unlocked across all 9 categories!', 'success');
    } else if (tech.effect === 'unlock_t3') {
      player.unlockedTier = Math.max(player.unlockedTier, 3);
      this._pushAlert(player.id, 'Tier III Apex Core & Super-Abilities unlocked!', 'success');
    } else if (tech.effect === 'weapons') {
      player.techBonuses.damageMult += tech.bonus;
    } else if (tech.effect === 'armor') {
      player.techBonuses.armorBonus += tech.bonus;
      player.techBonuses.hpMult += 0.12;
      for (const u of this.units) {
        if (u.playerId === player.id) {
          u.armor += tech.bonus;
          u.hpMax = Math.round(u.hpMax * 1.12);
          u.hp = Math.round(u.hp * 1.12);
        }
      }
    } else if (tech.effect === 'mobility') {
      player.techBonuses.speedMult += tech.bonus;
    } else if (tech.effect === 'protocol') {
      player.techBonuses.protocol = true;
      this._pushAlert(player.id, `${tech.name} activated!`, 'success');
    }
    this._pushEvent('techDone', { playerId: player.id, techId: tech.id });
  }

  _updateSupportAndAuras(dt) {
    // Reset unit transient buffs
    for (const u of this.units) {
      u.hiveBonus = 0;
      u.supportHeal = 0;
      u.supportRateBuff = 0;
      u.supportSpeedBuff = 0;
      u.supportArmorBuff = 0;
      u.shieldAuraBonus = 0;
    }

    // Building support stations & shield bastions
    for (const b of this.buildings) {
      if (!b.completed || b.empTimer > 0) continue;
      const def = getBuildingDef(b.factionId, b.defId);
      if (!def) continue;

      if (b.category === 'support' && def.supportRadius > 0) {
        for (const u of this.units) {
          if (u.playerId !== b.playerId || u.garrisonedIn) continue;
          if (Math.hypot(u.x - b.x, u.z - b.z) <= def.supportRadius) {
            if (def.healRate > 0) u.hp = Math.min(u.hpMax, u.hp + def.healRate * dt);
            if (def.shieldRegen > 0 && u.shieldMax > 0) u.shield = Math.min(u.shieldMax, u.shield + def.shieldRegen * dt);
            u.supportRateBuff = Math.max(u.supportRateBuff, def.buffRate);
            u.supportSpeedBuff = Math.max(u.supportSpeedBuff, def.buffSpeed);
            u.supportArmorBuff = Math.max(u.supportArmorBuff, def.buffArmor);
          }
        }
      }

      if (def.shieldAura > 0) {
        for (const u of this.units) {
          if (u.playerId === b.playerId && Math.hypot(u.x - b.x, u.z - b.z) <= 16) {
            u.shieldAuraBonus = Math.max(u.shieldAuraBonus, def.shieldAura);
            if (u.shieldMax < def.shieldAura) {
              u.shieldMax = def.shieldAura;
              u.shield = Math.min(u.shieldMax, u.shield + 8 * dt);
            }
          }
        }
      }
    }

    // Swarmers Hive-Mind aura
    for (const u of this.units) {
      if (u.factionId !== 'swarmers' || u.garrisonedIn) continue;
      let allies = 0;
      for (const other of this.units) {
        if (other !== u && other.playerId === u.playerId && !other.garrisonedIn) {
          if (Math.hypot(other.x - u.x, other.z - u.z) <= 12) allies++;
          if (allies >= 2) break;
        }
      }
      if (allies >= 2) {
        const p = this.players[u.playerId];
        u.hiveBonus = p.techBonuses.protocol ? 0.3 : 0.15;
      }
    }
  }

  _updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.timer -= dt;
      if (hz.timer <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }

      if (hz.kind === 'acid' || hz.kind === 'laser_web' || hz.kind === 'tremor' || hz.kind === 'siphon_cloud') {
        for (const u of this.units) {
          if (u.playerId === hz.playerId || u.garrisonedIn) continue;
          if (hz.kind === 'tremor' && u.isAir) continue;
          if (Math.hypot(u.x - hz.x, u.z - hz.z) <= hz.radius) {
            const p = this.players[hz.playerId];
            const mult = hz.kind === 'acid' && p.factionId === 'junkweavers' && p.techBonuses.protocol ? 2.0 : 1.0;
            this._applyDamageToUnit(u, (hz.dps ?? 14) * mult * dt, null, true);
            if (hz.kind === 'laser_web' || hz.kind === 'tremor') {
              u.slowTimer = Math.max(u.slowTimer, 0.5);
              u.slowFactor = Math.max(u.slowFactor, 0.5);
            }
            if (hz.kind === 'siphon_cloud') {
              // Heal nearby Parasite allies
              for (const ally of this.units) {
                if (ally.playerId === hz.playerId && Math.hypot(ally.x - hz.x, ally.z - hz.z) <= hz.radius + 4) {
                  ally.hp = Math.min(ally.hpMax, ally.hp + 10 * dt);
                }
              }
            }
          }
        }
      } else if (hz.kind === 'pheromone') {
        for (const u of this.units) {
          if (u.playerId === hz.playerId && Math.hypot(u.x - hz.x, u.z - hz.z) <= hz.radius) {
            u.supportRateBuff = Math.max(u.supportRateBuff, 0.35);
            u.supportSpeedBuff = Math.max(u.supportSpeedBuff, 0.35);
          }
        }
      } else if (hz.kind === 'locust_global') {
        for (const u of this.units) {
          if (u.playerId === hz.playerId) {
            u.supportRateBuff = Math.max(u.supportRateBuff, 0.30);
            u.supportSpeedBuff = Math.max(u.supportSpeedBuff, 0.40);
          }
        }
      } else if (hz.kind === 'armor_aura') {
        for (const u of this.units) {
          if (u.playerId === hz.playerId && Math.hypot(u.x - hz.x, u.z - hz.z) <= hz.radius) {
            u.supportArmorBuff = Math.max(u.supportArmorBuff, 6);
          }
        }
      }
    }
  }

  _updateUnits(dt) {
    for (const u of this.units) {
      if (u.garrisonedIn) continue;
      const p = this.players[u.playerId];
      const def = getUnitDef(u.factionId, u.defId);
      if (!def) continue;

      u.fireCooldown = Math.max(0, u.fireCooldown - dt);
      u.hijackCooldown = Math.max(0, u.hijackCooldown - dt);
      u.cloakCooldown = Math.max(0, u.cloakCooldown - dt);
      u.slowTimer = Math.max(0, u.slowTimer - dt);
      if (u.slowTimer <= 0) u.slowFactor = 0;
      u.virusTimer = Math.max(0, u.virusTimer - dt);
      u.blindTimer = Math.max(0, u.blindTimer - dt);
      u.empTimer = Math.max(0, u.empTimer - dt);

      // Recharging shields (Bio-Lumes or shielded units)
      if (u.shieldMax > 0 && u.empTimer <= 0) {
        u.shield = Math.min(u.shieldMax, u.shield + 5.5 * dt);
      }

      // Phantom auto-cloak protocol
      if (u.canCloak && !u.cloaked && u.cloakCooldown <= 0 && (p.factionId === 'phantoms' && p.techBonuses.protocol)) {
        u.cloaked = true;
        u.ambushReady = true;
      }

      // State machine
      if (u.role === 'harvester' && (u.state === 'gathering' || u.state === 'returning')) {
        this._updateHarvester(u, p, def, dt);
        continue;
      }

      if (u.state === 'garrisoning') {
        const bunker = this.buildings.find((b) => b.id === u.targetId && b.completed);
        if (!bunker) {
          u.state = 'idle';
          continue;
        }
        const bDef = getBuildingDef(bunker.factionId, bunker.defId);
        if (bunker.garrisonIds.length >= (bDef?.bunkerSlots ?? 0)) {
          u.state = 'idle';
          continue;
        }
        const dist = Math.hypot(bunker.x - u.x, bunker.z - u.z);
        if (dist <= bunker.radius + 1.8) {
          bunker.garrisonIds.push(u.id);
          u.garrisonedIn = bunker.id;
          u.state = 'idle';
        } else {
          this._moveUnitToward(u, p, def, bunker.x, bunker.z, dt);
        }
        continue;
      }

      if (u.state === 'scavenging' && u.canScavenge) {
        this._updateScavenger(u, p, def, dt);
        continue;
      }

      if (u.state === 'hijacking' && u.canHijack) {
        this._updateHijacker(u, p, def, dt);
        continue;
      }

      // Combat targeting & movement
      const range = def.range * (p.factionId === 'biolumes' && p.techBonuses.protocol ? 1.2 : 1.0);
      if (u.state === 'attackTarget' && u.targetId) {
        const target = this._findEntityById(u.targetId);
        if (!target || target.playerId === u.playerId || target.garrisonedIn) {
          u.state = 'idle';
          u.targetId = null;
        } else {
          const dist = Math.hypot(target.x - u.x, target.z - u.z) - (target.radius ?? 1);
          if (dist <= range && !u.burrowed) {
            this._attackTarget(u, p, def, target);
          } else {
            this._moveUnitToward(u, p, def, target.x, target.z, dt);
          }
          continue;
        }
      }

      // Auto-acquire nearby enemies when idle or attackMove
      if ((u.state === 'idle' || u.state === 'attackMove') && !u.burrowed && u.role !== 'harvester') {
        const scanRange = Math.max(range + 4, 15);
        const enemy = this._findNearestEnemyAny(u.playerId, u.x, u.z, scanRange, def.detectorRange > 0);
        if (enemy) {
          const dist = Math.hypot(enemy.x - u.x, enemy.z - u.z) - (enemy.radius ?? 1);
          if (dist <= range) {
            this._attackTarget(u, p, def, enemy);
            continue;
          } else if (u.state === 'attackMove') {
            this._moveUnitToward(u, p, def, enemy.x, enemy.z, dt);
            continue;
          }
        }
      }

      if ((u.state === 'move' || u.state === 'attackMove') && u.moveTarget) {
        const dist = Math.hypot(u.moveTarget.x - u.x, u.moveTarget.z - u.z);
        if (dist <= 1.1) {
          u.state = 'idle';
          u.moveTarget = null;
        } else {
          this._moveUnitToward(u, p, def, u.moveTarget.x, u.moveTarget.z, dt);
        }
      }
    }
  }

  _updateHarvester(u, p, def, dt) {
    if (u.state === 'gathering') {
      let res = this.map.resources.find((r) => r.id === u.targetResourceId && r.amount > 0);
      if (!res) {
        res = this._findNearestResource(u.x, u.z);
        if (!res) {
          if (u.cargoAmount > 0) u.state = 'returning';
          else u.state = 'idle';
          return;
        }
        u.targetResourceId = res.id;
      }
      const dist = Math.hypot(res.x - u.x, res.z - u.z);
      if (dist > res.radius + 2.0) {
        this._moveUnitToward(u, p, def, res.x, res.z, dt);
      } else {
        const rate = HARVEST_RATE * p.techBonuses.speedMult * p.resourceMultiplier;
        const take = Math.min(res.amount, HARVESTER_CARRY_CAP - u.cargoAmount, rate * dt);
        res.amount -= take;
        u.cargoType = res.type;
        u.cargoAmount += take;
        if (u.cargoAmount >= HARVESTER_CARRY_CAP - 0.01 || res.amount <= 0) {
          u.state = 'returning';
        }
      }
    } else if (u.state === 'returning') {
      const depot = this._findNearestDropoff(p.id, u.x, u.z);
      if (!depot) {
        u.state = 'idle';
        return;
      }
      const dist = Math.hypot(depot.x - u.x, depot.z - u.z);
      if (dist > depot.radius + 2.2) {
        this._moveUnitToward(u, p, def, depot.x, depot.z, dt);
      } else {
        if (u.cargoType && u.cargoAmount > 0) {
          const gained = this.addResource(p, u.cargoType, u.cargoAmount);
          p.incomeRate[u.cargoType] += gained * 0.5;
        }
        u.cargoAmount = 0;
        u.state = 'gathering';
      }
    }
  }

  _updateScavenger(u, p, def, dt) {
    let wreck = this.wreckages.find((w) => w.id === u.targetWreckId);
    if (!wreck && this.wreckages.length > 0) {
      let bestDist = 45;
      for (const w of this.wreckages) {
        const d = Math.hypot(w.x - u.x, w.z - u.z);
        if (d < bestDist) {
          bestDist = d;
          wreck = w;
        }
      }
      if (wreck) u.targetWreckId = wreck.id;
    }
    if (!wreck) {
      u.state = 'idle';
      return;
    }
    const dist = Math.hypot(wreck.x - u.x, wreck.z - u.z);
    if (dist > 2.8) {
      this._moveUnitToward(u, p, def, wreck.x, wreck.z, dt);
    } else {
      const idx = this.wreckages.indexOf(wreck);
      if (idx >= 0) this.wreckages.splice(idx, 1);
      this.addResource(p, 'metal', wreck.metal);
      this.addResource(p, 'energy', wreck.energy);
      if (p.techBonuses.protocol) {
        u.hp = Math.min(u.hpMax, u.hp + 45);
      }
      // Assemble an improvised Scrap-Roach if space & enough scrap
      const roachDef = getUnitDef(p.factionId, 'ju_roach');
      if (roachDef && wreck.metal >= 35 && p.controlUsed + roachDef.controlCost <= p.controlMax) {
        this._spawnUnit(p.id, roachDef, wreck.x + 1.2, wreck.z + 1.2);
      }
      this._pushEvent('scavenge', { x: wreck.x, z: wreck.z, playerId: p.id });
      u.targetWreckId = null;
      u.state = 'idle';
    }
  }

  _updateHijacker(u, p, def, dt) {
    const target = this.units.find((x) => x.id === u.targetId && x.playerId !== u.playerId && !x.garrisonedIn);
    if (!target) {
      u.state = 'idle';
      u.targetId = null;
      return;
    }
    const dist = Math.hypot(target.x - u.x, target.z - u.z);
    if (dist > 14) {
      this._moveUnitToward(u, p, def, target.x, target.z, dt);
      return;
    }
    if (u.hijackCooldown > 0) return;

    const targetDef = getUnitDef(target.factionId, target.defId);
    const costCtrl = targetDef?.controlCost ?? 1;
    if (p.controlUsed + costCtrl > p.controlMax) {
      this._pushAlert(p.id, 'Cannot hijack: Control cap reached!', 'warn');
      u.state = 'idle';
      return;
    }
    target.playerId = p.id;
    target.state = 'idle';
    target.targetId = null;
    u.hijackCooldown = p.techBonuses.protocol ? 14 : 24;
    u.state = 'idle';
    u.targetId = null;
    this.recalculateAllCaps();
    this._pushEvent('hijack', { x1: u.x, z1: u.z, x2: target.x, z2: target.z, playerId: p.id });
  }

  _moveUnitToward(u, p, def, tx, tz, dt) {
    let speed = def.speed * p.techBonuses.speedMult;
    if (p.factionId === 'skypiercers') {
      speed *= p.techBonuses.protocol ? 1.35 : 1.15;
    }
    if (u.burrowed && p.factionId === 'subterrans' && p.techBonuses.protocol) {
      speed *= 1.35;
    }
    speed *= 1 + u.supportSpeedBuff;
    if (u.slowTimer > 0) speed *= 1 - u.slowFactor;
    if (u.virusTimer > 0) speed *= 0.72;
    if (u.empTimer > 0) speed *= 0.6;

    const dx = tx - u.x;
    const dz = tz - u.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return;

    const step = Math.min(dist, speed * dt);
    let nx = u.x + (dx / dist) * step;
    let nz = u.z + (dz / dist) * step;
    u.facing = Math.atan2(dx, dz);

    // Terrain obstacle collision (air and burrowed units bypass obstacles!)
    if (!u.isAir && !u.burrowed) {
      const obs = isPointInObstacle(this.map, nx, nz, u.radius + 0.4);
      if (obs) {
        // Slide tangentially around the obstacle
        const ox = nx - obs.x;
        const oz = nz - obs.z;
        const od = Math.hypot(ox, oz) || 1;
        const pushR = obs.radius + u.radius + 0.5;
        // Tangent choice toward destination
        const t1x = -oz / od;
        const t1z = ox / od;
        const dot = t1x * dx + t1z * dz;
        const sign = dot >= 0 ? 1 : -1;
        nx = obs.x + (ox / od) * pushR + t1x * sign * step * 0.7;
        nz = obs.z + (oz / od) * pushR + t1z * sign * step * 0.7;
      }
      // Also push around solid walls/buildings slightly
      for (const b of this.buildings) {
        if (b.id === u.targetId) continue;
        const bx = nx - b.x;
        const bz = nz - b.z;
        const bd = Math.hypot(bx, bz);
        const minR = b.radius + u.radius + 0.15;
        if (bd < minR && bd > 0.001) {
          nx = b.x + (bx / bd) * minR;
          nz = b.z + (bz / bd) * minR;
        }
      }
    }

    const clamped = clampToMap(nx, nz, 2);
    u.x = clamped.x;
    u.z = clamped.z;
  }

  _attackTarget(u, p, def, target) {
    u.facing = Math.atan2(target.x - u.x, target.z - u.z);
    if (u.fireCooldown > 0) return;

    // Bio-Lumes blinding flare miss chance
    if (u.blindTimer > 0 && Math.random() < 0.45) {
      u.fireCooldown = 1 / def.fireRate;
      return;
    }

    let dmg = def.damage * p.techBonuses.damageMult;
    // Phantom ambush bonus
    if (u.cloaked && u.ambushReady && p.factionId === 'phantoms') {
      dmg *= 1.4;
      u.ambushReady = false;
      u.cloaked = false;
      u.cloakCooldown = 4.5;
    } else if (u.cloaked) {
      u.cloaked = false;
      u.cloakCooldown = 4.5;
    }

    if (!p.hasMainBase) dmg *= 0.7;
    if (u.virusTimer > 0) dmg *= 0.72;

    const rate = def.fireRate * (1 + u.hiveBonus + u.supportRateBuff) * (u.virusTimer > 0 ? 0.75 : 1);
    u.fireCooldown = 1 / Math.max(0.25, rate);

    const isBuilding = Boolean(target.category);
    if (isBuilding) {
      let bDmg = dmg * def.siegeMult;
      if (p.factionId === 'ironclads') {
        bDmg *= p.techBonuses.protocol ? 1.55 : 1.25;
      }
      this._applyDamageToBuilding(target, bDmg, u);
    } else {
      let uDmg = dmg;
      if (target.isAir) uDmg *= def.aaMultiplier;
      if (def.aoeRadius > 0) {
        this._dealAoeDamage(p.id, target.x, target.z, def.aoeRadius, uDmg, u, def.slowFactor);
      } else {
        this._applyDamageToUnit(target, uDmg, u, false);
      }
      if (def.empDuration > 0) {
        target.empTimer = Math.max(target.empTimer, def.empDuration);
        if (p.factionId === 'skypiercers' && p.techBonuses.protocol) {
          target.shield = Math.max(0, target.shield - uDmg);
        }
      }
      if (def.blindDuration > 0) {
        target.blindTimer = Math.max(target.blindTimer, def.blindDuration);
      }
      if (def.virusDebuff) {
        target.virusTimer = Math.max(target.virusTimer, p.techBonuses.protocol ? 7.0 : 4.5);
      }
    }

    // Parasite siphoning
    if (def.lifeSteal > 0) {
      const stealMult = p.factionId === 'parasites' && p.techBonuses.protocol ? 0.5 : def.lifeSteal;
      u.hp = Math.min(u.hpMax, u.hp + dmg * stealMult);
      this.addResource(p, 'energy', 1.5);
    }

    this._pushEvent('projectile', {
      x1: u.x,
      z1: u.z,
      y1: u.isAir ? 6.0 : 1.3,
      x2: target.x,
      z2: target.z,
      y2: target.category ? 3.0 : (target.isAir ? 6.0 : 1.2),
      factionId: p.factionId,
      beam: p.factionId === 'biolumes' || p.factionId === 'parasites'
    });
  }

  _dealAoeDamage(attackerPlayerId, cx, cz, radius, baseDmg, attackerUnit, slowFactor = 0) {
    for (const u of this.units) {
      if (u.playerId === attackerPlayerId || u.garrisonedIn) continue;
      const dist = Math.hypot(u.x - cx, u.z - cz);
      if (dist <= radius) {
        const falloff = 1 - (dist / (radius + 1)) * 0.45;
        let dmg = baseDmg * falloff;
        if (u.factionId === 'ironclads') dmg *= 0.8; // Ironclad splash resistance
        this._applyDamageToUnit(u, dmg, attackerUnit, true);
        if (slowFactor > 0) {
          u.slowTimer = Math.max(u.slowTimer, 2.5);
          u.slowFactor = Math.max(u.slowFactor, slowFactor);
        }
      }
    }
    for (const b of this.buildings) {
      if (b.playerId === attackerPlayerId) continue;
      const dist = Math.hypot(b.x - cx, b.z - cz);
      if (dist <= radius + b.radius) {
        this._applyDamageToBuilding(b, baseDmg * 0.75, attackerUnit);
      }
    }
  }

  _applyDamageToUnit(target, rawDmg, attacker, isSplash) {
    if (target.hp <= 0) return;
    const armor = Math.max(0, target.armor + (target.supportArmorBuff ?? 0));
    let dmg = Math.max(2, rawDmg - armor * 0.65);
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;
  }

  _applyDamageToBuilding(target, rawDmg, attacker) {
    if (target.hp <= 0) return;
    let dmg = Math.max(3, rawDmg - target.armor * 0.7);
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;
  }

  _cleanupDead() {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.hp > 0) continue;
      const p = this.players[u.playerId];
      p.stats.unitsLost++;
      const def = getUnitDef(u.factionId, u.defId);

      // Leave wreckage for Junk-Weavers
      if (this.wreckages.length < 60) {
        this.wreckages.push({
          id: this._allocId('wk'),
          x: u.x,
          z: u.z,
          metal: Math.max(20, Math.round((def?.cost.metal ?? 40) * 0.5)),
          energy: Math.max(10, Math.round((def?.cost.energy ?? 20) * 0.4))
        });
      }

      // Junk-Weavers spawn Acid Cloud on death
      if (def?.acidOnDeath) {
        this.hazards.push({
          id: this._allocId('hz'),
          kind: 'acid',
          playerId: u.playerId,
          x: u.x,
          z: u.z,
          radius: 5.5,
          timer: 7.5,
          dps: 14
        });
      }

      this._pushEvent('explosion', { x: u.x, z: u.z, y: u.isAir ? 5.5 : 1.0, scale: u.role === 'apex' ? 1.8 : 0.9 });
      this.units.splice(i, 1);
    }

    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.hp > 0) continue;
      if (b.garrisonIds.length > 0) {
        this._ejectBunker(b);
      }
      this._pushEvent('explosion', { x: b.x, z: b.z, y: 2.0, scale: 2.2 });
      this.buildings.splice(i, 1);
    }
  }

  _checkVictory() {
    for (const p of this.players) {
      const countB = this.buildings.filter((b) => b.playerId === p.id).length;
      const countU = this.units.filter((u) => u.playerId === p.id).length;
      if (countB === 0 && countU === 0) {
        this.winner = p.id === 0 ? 1 : 0;
        this.winReason = `${p.name}'s swarm was completely annihilated.`;
        return;
      }
    }
  }

  _findNearestResource(x, z, preferredType = null) {
    let best = null;
    let bestDist = Infinity;
    for (const r of this.map.resources) {
      if (r.amount <= 0) continue;
      if (preferredType && r.type !== preferredType) continue;
      const d = Math.hypot(r.x - x, r.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    if (!best && preferredType) return this._findNearestResource(x, z, null);
    return best;
  }

  _findNearestDropoff(playerId, x, z) {
    let best = null;
    let bestDist = Infinity;
    for (const b of this.buildings) {
      if (b.playerId !== playerId || !b.completed) continue;
      if (b.category !== 'base' && b.category !== 'storage') continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  _findEntityById(id) {
    return this.units.find((u) => u.id === id) || this.buildings.find((b) => b.id === id) || null;
  }

  _isDetectedByPlayer(targetUnit, observerPlayerId) {
    if (!targetUnit.cloaked && !targetUnit.burrowed) return true;
    for (const b of this.buildings) {
      if (b.playerId !== observerPlayerId || !b.completed) continue;
      const def = getBuildingDef(b.factionId, b.defId);
      if (def?.detectorRange > 0 && Math.hypot(b.x - targetUnit.x, b.z - targetUnit.z) <= def.detectorRange) {
        return true;
      }
    }
    for (const u of this.units) {
      if (u.playerId !== observerPlayerId || u.garrisonedIn) continue;
      const def = getUnitDef(u.factionId, u.defId);
      if (def?.detectorRange > 0 && Math.hypot(u.x - targetUnit.x, u.z - targetUnit.z) <= def.detectorRange) {
        return true;
      }
    }
    return false;
  }

  _findNearestEnemyUnit(playerId, x, z, maxRange, hasDetector) {
    let best = null;
    let bestDist = maxRange;
    for (const u of this.units) {
      if (u.playerId === playerId || u.garrisonedIn) continue;
      const d = Math.hypot(u.x - x, u.z - z);
      if (d <= bestDist) {
        if ((u.cloaked || u.burrowed) && !hasDetector && !this._isDetectedByPlayer(u, playerId)) continue;
        bestDist = d;
        best = u;
      }
    }
    return best;
  }

  _findNearestEnemyAny(playerId, x, z, maxRange, hasDetector) {
    let best = this._findNearestEnemyUnit(playerId, x, z, maxRange, hasDetector);
    if (best) return best;
    let bestDist = maxRange;
    for (const b of this.buildings) {
      if (b.playerId === playerId) continue;
      const d = Math.hypot(b.x - x, b.z - z) - b.radius;
      if (d <= bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  updateFogOfWar() {
    for (const p of this.players) {
      // Downgrade visible (2) -> explored shroud (1)
      for (let i = 0; i < p.fog.length; i++) {
        if (p.fog[i] === 2) p.fog[i] = 1;
      }
      const reveal = (wx, wz, radius) => {
        const gx = Math.floor(((wx + HALF_MAP) / MAP_SIZE) * FOG_GRID);
        const gz = Math.floor(((wz + HALF_MAP) / MAP_SIZE) * FOG_GRID);
        const cellR = Math.ceil((radius / MAP_SIZE) * FOG_GRID);
        const r2 = cellR * cellR;
        for (let dz = -cellR; dz <= cellR; dz++) {
          const nz = gz + dz;
          if (nz < 0 || nz >= FOG_GRID) continue;
          for (let dx = -cellR; dx <= cellR; dx++) {
            const nx = gx + dx;
            if (nx < 0 || nx >= FOG_GRID) continue;
            if (dx * dx + dz * dz <= r2) {
              p.fog[nz * FOG_GRID + nx] = 2;
            }
          }
        }
      };

      for (const b of this.buildings) {
        if (b.playerId !== p.id) continue;
        const def = getBuildingDef(p.factionId, b.defId);
        reveal(b.x, b.z, def?.sightRange ?? 18);
      }
      for (const u of this.units) {
        if (u.playerId !== p.id || u.garrisonedIn) continue;
        const def = getUnitDef(u.factionId, u.defId);
        reveal(u.x, u.z, def?.sight ?? 16);
      }
    }
  }

  isVisibleTo(playerId, x, z) {
    const p = this.players[playerId];
    const gx = Math.max(0, Math.min(FOG_GRID - 1, Math.floor(((x + HALF_MAP) / MAP_SIZE) * FOG_GRID)));
    const gz = Math.max(0, Math.min(FOG_GRID - 1, Math.floor(((z + HALF_MAP) / MAP_SIZE) * FOG_GRID)));
    return p.fog[gz * FOG_GRID + gx] === 2;
  }

  getSnapshotForPlayer(playerId) {
    const p = this.players[playerId];
    const enemy = this.players[playerId === 0 ? 1 : 0];
    const visibleUnits = [];
    for (const u of this.units) {
      if (u.garrisonedIn) continue;
      if (u.playerId === playerId) {
        visibleUnits.push(u);
      } else if (this.isVisibleTo(playerId, u.x, u.z) && this._isDetectedByPlayer(u, playerId)) {
        visibleUnits.push(u);
      }
    }

    const visibleBuildings = [];
    for (const b of this.buildings) {
      if (b.playerId === playerId) {
        visibleBuildings.push(b);
      } else {
        const gx = Math.max(0, Math.min(FOG_GRID - 1, Math.floor(((b.x + HALF_MAP) / MAP_SIZE) * FOG_GRID)));
        const gz = Math.max(0, Math.min(FOG_GRID - 1, Math.floor(((b.z + HALF_MAP) / MAP_SIZE) * FOG_GRID)));
        if (p.fog[gz * FOG_GRID + gx] >= 1) {
          visibleBuildings.push(b);
        }
      }
    }

    return {
      time: this.time,
      tick: this.tickCount,
      winner: this.winner,
      winReason: this.winReason,
      playerId,
      player: {
        id: p.id,
        name: p.name,
        factionId: p.factionId,
        resources: { ...p.resources },
        storageMax: { ...p.storageMax },
        controlUsed: p.controlUsed,
        controlMax: p.controlMax,
        unlockedTier: p.unlockedTier,
        researchedTechs: { ...p.researchedTechs },
        abilityCooldowns: [...p.abilityCooldowns],
        unlockedAbilities: [...p.unlockedAbilities],
        hasMainBase: p.hasMainBase,
        mainBaseLostTimer: p.mainBaseLostTimer,
        incomeRate: { ...p.incomeRate },
        alerts: [...p.alerts]
      },
      opponent: {
        id: enemy.id,
        name: enemy.name,
        factionId: enemy.factionId
      },
      units: visibleUnits,
      buildings: visibleBuildings,
      resources: this.map.resources.filter((r) => r.amount > 0),
      hazards: this.hazards,
      wreckages: this.wreckages,
      fog: Array.from(p.fog),
      events: this.events
    };
  }
}
