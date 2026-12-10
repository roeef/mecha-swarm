import { DIFFICULTIES, RESOURCES } from './constants.js?v=13';
import { FACTIONS_BY_ID } from './factions.js?v=13';
import { findNearestOpenPoint } from './map.js?v=13';

/**
 * Eight strictly distinct, faction-exclusive tactical doctrines tuned via
 * empirical GameEngine simulations. Each faction has its own economy ratio,
 * research order, core composition, engagement cadence, ability usage, and micro.
 */
export const FACTION_DOCTRINES = {
  swarmers: {
    id: 'hive_tempo_surge',
    name: 'נחיל טמפו וכיתור',
    summary: 'שדרוג נשק מוקדם, קצב גלים מהיר וכיתור כפול של חזית וכלכלה.',
    harvestRatio: { energy: 0.45, crystal: 0.35 },
    factoryDelta: 1,
    baseCap: 3,
    researchPriority: ['weapons', 'unlock_t2', 'unlock_t3', 'protocol', 'speed', 'armor'],
    coreUnits: ['sw_spitter', 'sw_striker', 'sw_queen'],
    waveSizeDelta: -2,
    allowSmallRaids: true,
    supportPriority: false,
    turretCap: 2,
    expansionStyle: 'forward'
  },
  ironclads: {
    id: 'armored_fortress_creep',
    name: 'מבצר שריון וקו מצור',
    summary: 'שדרוג שריון תחילה, גרעין מבוצר, דחיפה מרוכזת ונסיגת כבדים לתיקון.',
    harvestRatio: { energy: 0.55, crystal: 0.45 },
    factoryDelta: 0,
    baseCap: 2,
    researchPriority: ['armor', 'unlock_t2', 'unlock_t3', 'protocol', 'weapons', 'speed'],
    coreUnits: ['ir_bulwark', 'ir_artillery', 'ir_goliath'],
    waveSizeDelta: 2,
    allowSmallRaids: false,
    supportPriority: true,
    turretCap: 5,
    expansionStyle: 'natural'
  },
  phantoms: {
    id: 'cloak_cycle_assassination',
    name: 'מארב צללים והתנקשות',
    summary: 'טעינת הסוואה מחדש לפיצוץ נזק כפול והתנקשות במטרות עורף יקרות.',
    harvestRatio: { energy: 0.65, crystal: 0.65 },
    factoryDelta: 0,
    baseCap: 2,
    researchPriority: ['unlock_t2', 'weapons', 'unlock_t3', 'protocol', 'speed', 'armor'],
    coreUnits: ['ph_sniper', 'ph_mantis', 'ph_reaper'],
    waveSizeDelta: -1,
    allowSmallRaids: true,
    supportPriority: false,
    turretCap: 2,
    expansionStyle: 'natural'
  },
  skypiercers: {
    id: 'aerial_emp_hit_and_run',
    name: 'בזק אווירי ושיבוש EMP',
    summary: 'פגיעה בצריחי אויב ב-EMP, פשיטות מהירות על פועלים ונסיגת פצועים לתיקון.',
    harvestRatio: { energy: 0.85, crystal: 0.50 },
    factoryDelta: 0,
    baseCap: 3,
    researchPriority: ['speed', 'unlock_t2', 'weapons', 'unlock_t3', 'protocol', 'armor'],
    coreUnits: ['sk_interceptor', 'sk_wasp', 'sk_empwasp', 'sk_dragonfly'],
    waveSizeDelta: -1,
    allowSmallRaids: true,
    supportPriority: true,
    turretCap: 2,
    expansionStyle: 'forward'
  },
  subterrans: {
    id: 'deep_tunnel_breach',
    name: 'חדירה תת-קרקעית לעורף',
    summary: 'התחפרות בעקיפת מכשולים והגחות פתע לתוך בסיס וצבא האויב.',
    harvestRatio: { energy: 0.55, crystal: 0.50 },
    factoryDelta: 0,
    baseCap: 3,
    researchPriority: ['unlock_t2', 'armor', 'unlock_t3', 'protocol', 'weapons', 'speed'],
    coreUnits: ['su_centipede', 'su_wyrm', 'su_colossus'],
    waveSizeDelta: 0,
    allowSmallRaids: true,
    supportPriority: false,
    turretCap: 3,
    expansionStyle: 'proxy'
  },
  parasites: {
    id: 'virus_hijack_harvest',
    name: 'ווירוס, שאיבה והשתלטות',
    summary: 'ציד יחידות קרב תוך החלשה בווירוס, שאיבת חיים והשתלטות על יחידות עילית.',
    harvestRatio: { energy: 0.72, crystal: 0.65 },
    factoryDelta: 0,
    baseCap: 3,
    researchPriority: ['unlock_t2', 'unlock_t3', 'protocol', 'weapons', 'speed', 'armor'],
    coreUnits: ['pa_flea', 'pa_leech', 'pa_hijacker', 'pa_queen'],
    waveSizeDelta: 0,
    allowSmallRaids: false,
    supportPriority: false,
    turretCap: 3,
    expansionStyle: 'forward'
  },
  biolumes: {
    id: 'solar_stutter_artillery',
    name: 'ארטילריית לייזר וטווח חכם',
    summary: 'צעד-ירי מבוקר (stutter-step), סינוור אויבים קרובים וכיפות מגן פריזמטיות.',
    harvestRatio: { energy: 0.90, crystal: 0.65 },
    factoryDelta: 0,
    baseCap: 2,
    researchPriority: ['unlock_t2', 'weapons', 'unlock_t3', 'protocol', 'speed', 'armor'],
    coreUnits: ['bi_firefly', 'bi_butterfly', 'bi_artillery', 'bi_monarch'],
    waveSizeDelta: 0,
    allowSmallRaids: false,
    supportPriority: true,
    turretCap: 3,
    expansionStyle: 'natural'
  },
  junkweavers: {
    id: 'acid_wreckage_snowball',
    name: 'חומצה ומיחזור שדה קרב',
    summary: 'קרב התשה צמוד, החייאת גרוטאות מהריסות ושאיבת משאבים משרידי קרב.',
    harvestRatio: { energy: 0.50, crystal: 0.40 },
    factoryDelta: 0,
    baseCap: 3,
    researchPriority: ['armor', 'unlock_t2', 'weapons', 'unlock_t3', 'protocol', 'speed'],
    coreUnits: ['ju_roach', 'ju_welder', 'ju_colossus'],
    waveSizeDelta: 0,
    allowSmallRaids: false,
    supportPriority: false,
    turretCap: 3,
    expansionStyle: 'forward'
  }
};

const SELF_BUFF_ABILITIES = new Set(['sw_ab1', 'ir_ab1', 'ir_ab3', 'ph_ab2', 'bi_ab2']);

export class AIController {
  constructor(engine, playerId, difficultyId = 'normal') {
    this.engine = engine;
    this.playerId = playerId;
    this.difficulty = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.normal;
    this.factionId = engine.players[playerId]?.factionId ?? 'swarmers';
    this.doctrine = FACTION_DOCTRINES[this.factionId] ?? FACTION_DOCTRINES.swarmers;
    this.timer = 0.25;
    this.waveCount = 0;
    this.harassSent = false;
    this.lastRaidTime = 0;
  }

  get _depth() {
    return this.difficulty.doctrineDepth ?? 0;
  }

  update(dt) {
    if (this.engine.winner !== null) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = this.difficulty.decisionInterval;

    const p = this.engine.players[this.playerId];
    const enemy = this.engine.players[this.playerId === 0 ? 1 : 0];
    const faction = FACTIONS_BY_ID[p.factionId];
    const myBuildings = this.engine.buildings.filter((b) => b.playerId === this.playerId);
    const myUnits = this.engine.units.filter((u) => u.playerId === this.playerId && !u.garrisonedIn);
    const homeSpawn = this.engine.map.spawns[this.playerId];
    const myBases = myBuildings.filter((b) => b.category === 'base');
    const mainBase =
      myBases.find((b) => Math.hypot(b.x - homeSpawn.x, b.z - homeSpawn.z) < 28) ??
      myBases[0] ??
      myBuildings[0];

    // 1. Keep idle harvesters mining with faction-tuned resource ratios across all bases
    this._manageHarvesters(myUnits, myBases, mainBase);

    // 2. Proactive Control, Storage, Expansion Saving & Faction Infrastructure
    if (p.hasMainBase && mainBase) {
      const effectiveFacs = (this.difficulty.targetFactories ?? 1) + (this._depth >= 2 ? this.doctrine.factoryDelta : 0);
      const controlBuffer = effectiveFacs >= 3 ? 7 : 4;
      const buildingCtrl = myBuildings.some((b) => !b.completed && b.category === 'control');
      if (!buildingCtrl && p.controlUsed >= p.controlMax - controlBuffer) {
        const ctrlTier = Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 3);
        const ctrlDef = faction.buildingsByCategory.control[ctrlTier - 1];
        this._tryBuildNear(mainBase.x, mainBase.z, ctrlDef, 11, 26);
      }

      const buildingStorage = myBuildings.some((b) => !b.completed && b.category === 'storage');
      if (!buildingStorage) {
        for (const r of RESOURCES) {
          if (p.resources[r] >= p.storageMax[r] * 0.82) {
            const stDef = faction.buildingsByCategory.storage[Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 3) - 1];
            this._tryBuildNear(mainBase.x, mainBase.z, stDef, 11, 24);
            break;
          }
        }
      }

      const savingForExpansion = this._manageExpansions(p, faction, myBuildings, myBases);
      this._manageInfrastructure(p, enemy, faction, myBuildings, myBases, mainBase, homeSpawn, savingForExpansion);
      if (!savingForExpansion) this._manageResearch(p, faction, myBuildings);
      this._manageProduction(p, enemy, faction, myBuildings, myUnits, savingForExpansion);
    } else {
      this._manageResearch(p, faction, myBuildings);
      this._manageProduction(p, enemy, faction, myBuildings, myUnits, false);
    }

    // 3. Faction Doctrine Micro, Focus Fire, Abilities, Flanking & Waves
    this._manageCombat(p, faction, myBuildings, myUnits, myBases, mainBase, homeSpawn);
  }

  _manageHarvesters(myUnits, myBases, fallbackBase) {
    const harvesters = myUnits.filter((u) => u.role === 'harvester');
    const idleHarvesters = harvesters.filter((u) => u.state === 'idle');
    if (idleHarvesters.length === 0) return;

    const completedBases = myBases.filter((b) => b.completed);
    const basesPool = completedBases.length > 0 ? completedBases : fallbackBase ? [fallbackBase] : [];
    if (basesPool.length === 0) return;

    const ratio = this._depth >= 1 ? this.doctrine.harvestRatio : { energy: 0.65, crystal: 0.55 };

    for (const h of idleHarvesters) {
      let anchorBase = basesPool[0];
      if (basesPool.length > 1) {
        let minNearby = Infinity;
        for (const b of basesPool) {
          const nearbyCount = harvesters.filter(
            (other) => other !== h && other.targetResourceId && Math.hypot(other.x - b.x, other.z - b.z) < 34
          ).length;
          if (nearbyCount < minNearby) {
            minNearby = nearbyCount;
            anchorBase = b;
          }
        }
      }

      const counts = { metal: 0, energy: 0, crystal: 0 };
      for (const other of harvesters) {
        if (other.targetResourceId) {
          const node = this.engine.map.resources.find((r) => r.id === other.targetResourceId);
          if (node) counts[node.type]++;
        }
      }

      let desired = 'metal';
      if (counts.energy < counts.metal * ratio.energy) desired = 'energy';
      else if (counts.crystal < counts.metal * ratio.crystal) desired = 'crystal';

      const node = this.engine._findNearestResource(anchorBase.x, anchorBase.z, desired);
      if (node) {
        this.engine.issueCommand(this.playerId, {
          type: 'gather',
          unitIds: [h.id],
          resourceId: node.id
        });
      }
    }
  }

  _manageExpansions(p, faction, myBuildings, myBases) {
    const rawTargetBases = this.difficulty.targetBases ?? 1;
    const effectiveTargetBases =
      this._depth >= 1 ? Math.min(rawTargetBases, this.doctrine.baseCap) : rawTargetBases;
    if (effectiveTargetBases <= 1) return false;

    const hasFactory = myBuildings.some((b) => b.completed && b.category === 'production');
    const buildingExpansion = myBases.some((b) => !b.completed);
    const readyTime =
      this._depth >= 4
        ? this.doctrine.expansionStyle === 'proxy'
          ? 18
          : 22
        : 42;
    if (!hasFactory || buildingExpansion || myBases.length >= effectiveTargetBases) return false;
    if (this.engine.time < readyTime && p.resources.metal < 380) return false;

    const sites = this.engine.map.expansions?.[this.playerId] ?? [];
    const pref = this._depth >= 2 ? this.doctrine.expansionStyle : 'forward';
    const orderedSites = [...sites].sort((a, b) => {
      const score = (s) => {
        if (pref === 'proxy' && myBases.length >= 1) {
          return s.kind === 'proxy' ? 0 : s.kind === 'forward' ? 1 : 2;
        }
        if (pref === 'natural') {
          return s.kind === 'natural' ? 0 : s.kind === 'forward' ? 1 : 2;
        }
        return s.kind === 'forward' && myBases.length >= 1 ? 0 : s.kind === 'natural' ? 1 : 2;
      };
      return score(a) - score(b);
    });

    const validSites = orderedSites.filter((site) => {
      const occupied = myBases.some((b) => Math.hypot(b.x - site.x, b.z - site.z) < 26);
      if (occupied) return false;
      const enemyTooClose = this.engine.buildings.some(
        (b) => b.playerId !== this.playerId && Math.hypot(b.x - site.x, b.z - site.z) < 16
      );
      return !enemyTooClose;
    });
    if (validSites.length === 0) return false;

    const maxTier = this.difficulty.maxTier ?? 3;
    const t2BaseDef = faction.buildingsByCategory.base[1];
    const baseDef =
      p.unlockedTier >= 2 && maxTier >= 2 && t2BaseDef && this.engine.canAfford(p, t2BaseDef.cost)
        ? t2BaseDef
        : faction.buildingsByCategory.base[0];

    if (!this.engine.canAfford(p, baseDef.cost)) return this._depth >= 4;
    if (p.controlUsed + baseDef.controlCost > p.controlMax) return false;

    for (const site of validSites) {
      if (this._tryBuildNear(site.x, site.z, baseDef, 0, 12)) {
        return false;
      }
    }
    return false;
  }

  _manageInfrastructure(p, enemy, faction, myBuildings, myBases, mainBase, homeSpawn, savingForExpansion = false) {
    const countCat = (cat, minTier = 1) =>
      myBuildings.filter((b) => b.category === cat && b.tier >= minTier).length;

    const factories = countCat('production');
    const techLabs = countCat('tech');
    const turrets = countCat('offense');
    const defenses = countCat('defense');
    const supports = countCat('support');
    const abilities = countCat('ability');
    const maxTier = this.difficulty.maxTier ?? 3;
    const targetFactories =
      (this.difficulty.targetFactories ?? 1) + (this._depth >= 2 ? this.doctrine.factoryDelta : 0);

    // 1. First Factory at home
    if (factories === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[0], 10, 19);
      return;
    }

    // 2. Tech Lab early (second lab on high depth for factions that rush upgrades)
    if (techLabs === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[0], 11, 21);
    }

    if (savingForExpansion) return;

    // 3. Fortify and place a Forward Factory at each distant expansion base
    const expBases = myBases.filter((b) => b.completed && Math.hypot(b.x - homeSpawn.x, b.z - homeSpawn.z) > 35);
    const maxExpTurrets = this.factionId === 'ironclads' ? 3 : 2;
    for (const eb of expBases) {
      const nearbyTurrets = myBuildings.filter((b) => b.category === 'offense' && Math.hypot(b.x - eb.x, b.z - eb.z) < 24).length;
      if (nearbyTurrets < maxExpTurrets) {
        const tDef = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, maxTier, 2) - 1];
        this._tryBuildTowardCenter(eb.x, eb.z, tDef, 9, 18);
      }

      const nearbyFac = myBuildings.some((b) => b.category === 'production' && Math.hypot(b.x - eb.x, b.z - eb.z) < 26);
      if (!nearbyFac && factories < targetFactories + 1) {
        const fTier = Math.min(p.unlockedTier, maxTier, 3);
        this._tryBuildNear(eb.x, eb.z, faction.buildingsByCategory.production[fTier - 1], 9, 18);
      }

      if (this.doctrine.supportPriority || this.difficulty.expandAggression >= 0.75) {
        const nearbySupport = myBuildings.some((b) => b.category === 'support' && Math.hypot(b.x - eb.x, b.z - eb.z) < 24);
        if (!nearbySupport) {
          this._tryBuildNear(eb.x, eb.z, faction.buildingsByCategory.support[0], 8, 16);
        }
      }
    }

    // 4. Scale lean faction factories up to targetFactories
    if (factories < targetFactories && (this.engine.time > 18 || p.resources.metal >= 240)) {
      const fTier = Math.min(p.unlockedTier, maxTier, 3);
      const facDef = faction.buildingsByCategory.production[fTier - 1];
      this._tryBuildNear(mainBase.x, mainBase.z, facDef, 12, 25);
    }

    // 5. Higher-tier factories & labs when unlocked
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('production', 2) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[1], 13, 25);
    }
    if (p.unlockedTier >= 3 && maxTier >= 3 && countCat('production', 3) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[2], 14, 27);
    }
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('tech', 2) === 0 && p.resources.metal >= 240) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[1], 13, 25);
    }

    // 6. Counterplay turrets, fortifications, support stations & ability structures (built AFTER core production)
    const needsAAOrDetector =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' ||
        enemy.factionId === 'phantoms' ||
        enemy.factionId === 'subterrans');

    const homeTurretMin = this._depth >= 1 ? Math.min(2, this.doctrine.turretCap) : 1;
    if (turrets < homeTurretMin && this.engine.time > 26) {
      const tTier = needsAAOrDetector && p.unlockedTier >= 2 && maxTier >= 2 ? 2 : 1;
      const def = faction.buildingsByCategory.offense[tTier - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 13, 23);
    }

    const extraTurretTarget = this._depth >= 2 ? this.doctrine.turretCap : 2;
    if (turrets < extraTurretTarget && this.engine.time > 38 && this.difficulty.expandAggression >= 0.4) {
      const def = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, maxTier, 3) - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 14, 28);
    }

    if (defenses < (this.factionId === 'ironclads' ? 2 : 1) && p.unlockedTier >= 2 && maxTier >= 2) {
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, faction.buildingsByCategory.defense[1], 13, 22);
    }

    const wantsSupport = this.doctrine.supportPriority || (this.difficulty.useRetreatMicro && this.engine.time > 42);
    if (supports === 0 && wantsSupport && this.engine.time > 28) {
      this._tryBuildNear(
        mainBase.x,
        mainBase.z,
        faction.buildingsByCategory.support[Math.min(p.unlockedTier, maxTier, 2) - 1],
        11,
        20
      );
    }

    if (this.difficulty.useAbilities && abilities < Math.min(p.unlockedTier, maxTier) && this.engine.time > 34) {
      const abDef = faction.buildingsByCategory.ability[abilities];
      if (abDef) this._tryBuildNear(mainBase.x, mainBase.z, abDef, 12, 24);
    }
  }

  _manageResearch(p, faction, myBuildings) {
    const idleLabs = myBuildings.filter((b) => b.completed && b.category === 'tech' && !b.researchQueue);
    if (idleLabs.length === 0) return;

    const maxTier = this.difficulty.maxTier ?? 3;
    const priorityOrder = this.doctrine.researchPriority;

    for (const lab of idleLabs) {
      const candidates = faction.techTree.filter((t) => {
        if (p.researchedTechs[t.id]) return false;
        if (lab.tier < t.reqLabTier) return false;
        if (t.tier > p.unlockedTier) return false;
        if (t.effect === 'unlock_t2' && maxTier < 2) return false;
        if (t.effect === 'unlock_t3' && maxTier < 3) return false;
        if (t.effect === 'protocol' && maxTier < 3) return false;
        if (myBuildings.some((b) => b.playerId === this.playerId && b.researchQueue?.techId === t.id)) return false;
        return this.engine.canAfford(p, t.cost);
      });
      if (candidates.length === 0) continue;

      candidates.sort((a, b) => {
        if (this._depth >= 3) {
          const ia = priorityOrder.indexOf(a.effect);
          const ib = priorityOrder.indexOf(b.effect);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        }
        const score = (t) => (t.effect.startsWith('unlock') ? 0 : t.effect === 'protocol' ? 1 : 2);
        return score(a) - score(b);
      });
      this.engine.issueCommand(this.playerId, {
        type: 'research',
        buildingId: lab.id,
        techId: candidates[0].id
      });
    }
  }

  _manageProduction(p, enemy, faction, myBuildings, myUnits, savingForExpansion = false) {
    const maxQueue = this.difficulty.microLevel >= 1.1 ? 3 : 2;
    const factories = myBuildings.filter((b) => b.completed && b.category === 'production' && b.queue.length < maxQueue);
    if (factories.length === 0) return;

    const harvesters = myUnits.filter((u) => u.role === 'harvester').length;
    const queuedHarvesters = myBuildings.reduce(
      (acc, b) => acc + b.queue.filter((q) => q.unitDefId.includes('harvester')).length,
      0
    );

    const harvDef = faction.units.find((u) => u.role === 'harvester');
    const busyFacs = new Set();
    if ((!savingForExpansion || harvesters < 8) && harvesters + queuedHarvesters < this.difficulty.targetHarvesters) {
      let harvFac = factories[0];
      if (factories.length > 1) {
        let bestCount = Infinity;
        for (const f of factories) {
          const nearby = myUnits.filter((u) => u.role === 'harvester' && Math.hypot(u.x - f.x, u.z - f.z) < 34).length;
          if (nearby < bestCount) {
            bestCount = nearby;
            harvFac = f;
          }
        }
      }
      if (this.engine.canAfford(p, harvDef.cost) && p.controlUsed + harvDef.controlCost <= p.controlMax) {
        const res = this.engine.issueCommand(this.playerId, {
          type: 'train',
          buildingId: harvFac.id,
          unitDefId: harvDef.id
        });
        if (res.ok && harvFac.queue.length >= maxQueue) busyFacs.add(harvFac.id);
      }
    }

    if (savingForExpansion && myUnits.filter((u) => u.role !== 'harvester').length >= 3) return;

    const combatUnits = faction.units.filter((u) => u.role !== 'harvester' && u.tier <= p.unlockedTier);
    const enemyNeedsCounter =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' || enemy.factionId === 'phantoms' || enemy.factionId === 'subterrans');

    const enemyId = this.playerId === 0 ? 1 : 0;
    let enemyAirStealthCount = 0;
    let enemyDefenseCount = 0;
    if (this.difficulty.useAdaptiveCounters) {
      enemyAirStealthCount = this.engine.units.filter(
        (u) => u.playerId === enemyId && (u.isAir || u.canCloak || u.canBurrow)
      ).length;
      enemyDefenseCount = this.engine.buildings.filter(
        (b) => b.playerId === enemyId && (b.category === 'offense' || b.category === 'defense')
      ).length;
    }

    const coreSet = this._depth >= 1 ? new Set(this.doctrine.coreUnits) : null;

    for (const f of factories) {
      if (busyFacs.has(f.id)) continue;
      const eligible = combatUnits.filter((u) => u.tier <= f.tier);
      if (eligible.length === 0) continue;

      const sorted = [...eligible].sort((a, b) => {
        let sa = a.tier * 2.4;
        let sb = b.tier * 2.4;
        if (coreSet?.has(a.id)) sa += 2.6;
        if (coreSet?.has(b.id)) sb += 2.6;
        if (enemyNeedsCounter && a.role === 'antiair') sa += 2.6;
        if (enemyNeedsCounter && b.role === 'antiair') sb += 2.6;
        if (this.difficulty.useAdaptiveCounters && enemyAirStealthCount >= 2) {
          if (a.role === 'antiair') sa += 3.5;
          if (b.role === 'antiair') sb += 3.5;
        }
        if (this.difficulty.useAdaptiveCounters && enemyDefenseCount >= 4) {
          if (a.role === 'siege') sa += 2.6;
          if (b.role === 'siege') sb += 2.6;
        }
        return sb - sa;
      });

      const chosen = sorted.find((u) => this.engine.canAfford(p, u.cost) && p.controlUsed + u.controlCost <= p.controlMax);
      if (chosen) {
        this.engine.issueCommand(this.playerId, {
          type: 'train',
          buildingId: f.id,
          unitDefId: chosen.id
        });
      }
    }
  }

  _manageCombat(p, faction, myBuildings, myUnits, myBases, mainBase, homeSpawn) {
    const combatUnits = myUnits.filter((u) => u.role !== 'harvester');
    if (combatUnits.length === 0) return;

    const enemyId = this.playerId === 0 ? 1 : 0;
    const enemyUnits = this.engine.units.filter((foe) => foe.playerId === enemyId && !foe.garrisonedIn);
    const enemyBuildings = this.engine.buildings.filter((b) => b.playerId === enemyId);

    // 1. Defend friendly buildings under threat
    let intruder = null;
    let threatenedBuilding = null;
    for (const b of myBuildings) {
      for (const foe of enemyUnits) {
        if (Math.hypot(foe.x - b.x, foe.z - b.z) < 34) {
          intruder = foe;
          threatenedBuilding = b;
          break;
        }
      }
      if (intruder) break;
    }

    if (intruder && threatenedBuilding) {
      const defenders = combatUnits.filter(
        (u) => u.state === 'idle' || Math.hypot(u.x - threatenedBuilding.x, u.z - threatenedBuilding.z) < 62
      );
      if (defenders.length > 0) {
        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: defenders.map((u) => u.id),
          x: intruder.x,
          z: intruder.z
        });
      }
      if (this._depth >= 3 && myBuildings.filter((b) => b.category === 'offense').length < this.doctrine.turretCap + 3) {
        const tDef = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 2) - 1];
        this._tryBuildNear(threatenedBuilding.x, threatenedBuilding.z, tDef, 7, 15);
      }
    }

    // 2. Bunker garrisoning when threatened, unload when safe
    if (this.difficulty.useBunkers) {
      const bunkers = myBuildings.filter((b) => b.completed && b.category === 'defense' && b.tier === 2);
      for (const bk of bunkers) {
        const enemyNear = enemyUnits.some((foe) => Math.hypot(foe.x - bk.x, foe.z - bk.z) < 34);
        if (enemyNear && bk.garrisonIds.length < 4) {
          const candidates = combatUnits
            .filter((u) => !u.isAir && u.role !== 'apex' && Math.hypot(u.x - bk.x, u.z - bk.z) < 22)
            .slice(0, 4 - bk.garrisonIds.length);
          if (candidates.length > 0) {
            this.engine.issueCommand(this.playerId, {
              type: 'garrison',
              unitIds: candidates.map((u) => u.id),
              bunkerId: bk.id
            });
          }
        } else if (!enemyNear && bk.garrisonIds.length > 0) {
          this.engine.issueCommand(this.playerId, { type: 'unloadBunker', bunkerId: bk.id });
        }
      }
    }

    const enemyMainBase = enemyBuildings.find((b) => b.category === 'base');
    const enemyBuilding = enemyMainBase || enemyBuildings[0];
    const enemySecondaryBuilding = enemyBuildings.find((b) => !enemyBuilding || b.id !== enemyBuilding.id);
    const enemyHarv = enemyUnits.find((u) => u.role === 'harvester');
    const fallbackSpawn = this.engine.map.spawns[enemyId];
    const tx = enemyBuilding ? enemyBuilding.x : fallbackSpawn.x;
    const tz = enemyBuilding ? enemyBuilding.z : fallbackSpawn.z;

    // 3. Signature Faction Doctrine Micro (strictly distinct per faction, unlocked at depth >= 2)
    if (this._depth >= 2) {
      this._applyFactionMicro(myBuildings, myUnits, combatUnits, enemyUnits, mainBase, tx, tz);
    }

    // 4. Generic injured-unit retreat to support station on Hard+ for factions without custom micro override
    if (
      this.difficulty.useRetreatMicro &&
      this.factionId !== 'ironclads' &&
      this.factionId !== 'skypiercers' &&
      this.factionId !== 'junkweavers'
    ) {
      const supportHubs = myBuildings.filter((b) => b.completed && b.category === 'support');
      if (supportHubs.length > 0) {
        const hub = supportHubs[0];
        for (const u of combatUnits) {
          if (u.hp / u.hpMax < 0.3 && u.state !== 'move' && Math.hypot(u.x - hub.x, u.z - hub.z) > 14) {
            this.engine.issueCommand(this.playerId, { type: 'move', unitIds: [u.id], x: hub.x, z: hub.z });
          }
        }
      }
    }

    // 5. Smart Faction Ability Targeting (self-buffs on OWN army, wrecks for Junk-Weavers, turrets for EMP, clusters on Legendary)
    if (this.difficulty.useAbilities) {
      this._castFactionAbility(p, faction, combatUnits, enemyUnits, enemyBuildings, intruder, enemyHarv, tx, tz);
    }

    // 6. Surgical Finish-Off Focus Fire (ONLY ranged units with a wounded <35% HP or apex target strictly inside u.range)
    if (this.difficulty.useFocusFire && enemyUnits.length > 0) {
      for (const u of combatUnits) {
        if (u.state === 'move' || u.burrowed || u.range < 10) continue;
        let best = null;
        let bestScore = -1;
        for (const foe of enemyUnits) {
          if (Math.hypot(foe.x - u.x, foe.z - u.z) > u.range) continue;
          const hpRatio = foe.hpMax > 0 ? foe.hp / foe.hpMax : 1;
          if (hpRatio >= 0.35 && foe.role !== 'apex') continue;
          const score = (foe.role === 'apex' ? 100 : 50) + (1 - hpRatio) * 60;
          if (score > bestScore) {
            bestScore = score;
            best = foe;
          }
        }
        if (best && (u.state !== 'attackTarget' || u.targetId !== best.id)) {
          this.engine.issueCommand(this.playerId, {
            type: 'attackTarget',
            unitIds: [u.id],
            targetId: best.id
          });
        }
      }
    }

    // 7. Engagement Tempo, Raids, Reinforcements & Main Waves tailored per Doctrine
    const readyUnits = combatUnits.filter((u) => u.state === 'idle');

    // 7A. Flanking from distant completed expansion bases
    const expBases = myBases.filter((b) => b.completed && Math.hypot(b.x - homeSpawn.x, b.z - homeSpawn.z) > 35);
    for (const eb of expBases) {
      const flankSquad = readyUnits.filter((u) => Math.hypot(u.x - eb.x, u.z - eb.z) < 30);
      if (flankSquad.length >= 4) {
        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: flankSquad.map((u) => u.id),
          x: enemyHarv ? enemyHarv.x : tx,
          z: enemyHarv ? enemyHarv.z : tz
        });
      }
    }

    // 7B. Early pressure / assassination raid (only for factions whose doctrine supports raids!)
    const harassSize = this.doctrine.allowSmallRaids ? (this.difficulty.harassSize ?? 0) : 0;
    if (!this.harassSent && harassSize > 0 && this.waveCount === 0 && readyUnits.length >= harassSize) {
      this.harassSent = true;
      this.lastRaidTime = this.engine.time;
      const raidPt =
        this.factionId === 'phantoms' || this.factionId === 'skypiercers' || this.factionId === 'swarmers'
          ? enemyHarv || enemySecondaryBuilding
          : enemyBuilding;
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.slice(0, harassSize).map((u) => u.id),
        x: raidPt ? raidPt.x : tx,
        z: raidPt ? raidPt.z : tz
      });
      return;
    }

    // 7C. Legendary recurring tactical raid (raids harvesters for ambush/air/swarm/tunnel; reinforces main push for Ironclads/Bio-Lumes)
    if (this.difficulty.useRepeatedRaids && this.engine.time - this.lastRaidTime >= 28 && readyUnits.length >= 5) {
      this.lastRaidTime = this.engine.time;
      const raidSquad = [...readyUnits].sort((a, b) => b.speed - a.speed).slice(0, 5);
      const targetPt =
        this.doctrine.allowSmallRaids
          ? enemyHarv || enemySecondaryBuilding
          : this.factionId === 'parasites'
            ? enemyUnits.find((u) => u.role !== 'harvester') || enemyBuilding
            : enemyBuilding;
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: raidSquad.map((u) => u.id),
        x: targetPt ? targetPt.x : tx,
        z: targetPt ? targetPt.z : tz
      });
      return;
    }

    // 7D. Active push reinforcement streaming (Brutal+)
    const activeAttackersNearEnemy = combatUnits.filter(
      (u) => u.state !== 'idle' && Math.hypot(u.x - tx, u.z - tz) < 65
    ).length;
    if (this._depth >= 4 && activeAttackersNearEnemy >= 3 && readyUnits.length >= 2) {
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.map((u) => u.id),
        x: tx,
        z: tz
      });
      return;
    }

    // 7E. Main Wave Launch (sized and directed by each faction's unique doctrine)
    const waveDelta = this._depth >= 2 ? this.doctrine.waveSizeDelta : 0;
    const waveSize = Math.max(4, this.difficulty.attackWaveSize + waveDelta + Math.min(3, this.waveCount));
    if (readyUnits.length >= waveSize) {
      this.waveCount++;

      // Parasites hunt enemy combat armies first so lifeSteal + hijack snowball!
      if (this._depth >= 2 && this.factionId === 'parasites' && enemyUnits.length > 0) {
        const huntTarget = enemyUnits.find((u) => u.role !== 'harvester') || enemyUnits[0];
        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: readyUnits.map((u) => u.id),
          x: huntTarget.x,
          z: huntTarget.z
        });
        return;
      }

      // Coordinated split pincer ONLY when wave >= 10 and faction doesn't insist on single armored column (Ironclads stay unified!)
      if (this.difficulty.usePincerAttack && this.factionId !== 'ironclads' && readyUnits.length >= 10) {
        const sortedBySpeed = [...readyUnits].sort((a, b) => b.speed - a.speed);
        const flankCount = Math.max(3, Math.round(sortedBySpeed.length * 0.35));
        const flankForce = sortedBySpeed.slice(0, flankCount);
        const mainForce = sortedBySpeed.slice(flankCount);
        const flankTarget = enemyHarv || enemySecondaryBuilding;
        const fx = flankTarget ? flankTarget.x : tx + (tx >= 0 ? -24 : 24);
        const fz = flankTarget ? flankTarget.z : tz + (tz >= 0 ? -24 : 24);

        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: mainForce.map((u) => u.id),
          x: tx,
          z: tz
        });
        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: flankForce.map((u) => u.id),
          x: fx,
          z: fz
        });
      } else {
        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: readyUnits.map((u) => u.id),
          x: tx,
          z: tz
        });
      }
    }
  }

  _applyFactionMicro(myBuildings, myUnits, combatUnits, enemyUnits, mainBase, tx, tz) {
    switch (this.factionId) {
      case 'phantoms': {
        // Cloak-cycle assassination: manually re-cloak off cooldown to re-arm 2x ambushReady burst
        for (const u of combatUnits) {
          if (u.canCloak && !u.cloaked && u.cloakCooldown <= 0) {
            this.engine.issueCommand(this.playerId, { type: 'toggleCloak', unitIds: [u.id] });
          }
        }
        break;
      }
      case 'biolumes': {
        // Cooldown-gated stutter-step kiting: step back ONLY while fireCooldown > 0.25 so laser DPS never drops
        for (const u of combatUnits) {
          if (u.range < 16) continue;
          const near = enemyUnits.find((f) => Math.hypot(f.x - u.x, f.z - u.z) < 10);
          if (!near) continue;
          if (u.fireCooldown > 0.25) {
            const dx = u.x - near.x;
            const dz = u.z - near.z;
            const d = Math.hypot(dx, dz) || 1;
            this.engine.issueCommand(this.playerId, {
              type: 'move',
              unitIds: [u.id],
              x: u.x + (dx / d) * 5.5,
              z: u.z + (dz / d) * 5.5
            });
          } else if (u.state === 'move') {
            this.engine.issueCommand(this.playerId, {
              type: 'attackMove',
              unitIds: [u.id],
              x: near.x,
              z: near.z
            });
          }
        }
        break;
      }
      case 'subterrans': {
        // Deep-tunnel ambush: burrow across mid-map bypassing obstacles/turrets, emerge inside enemy cluster/base, emergency retreat <22% HP
        for (const u of combatUnits) {
          if (!u.canBurrow) continue;
          const nearFoe =
            enemyUnits.some((f) => Math.hypot(f.x - u.x, f.z - u.z) < 11) ||
            Math.hypot(u.x - tx, u.z - tz) < 16;
          if (u.hp / u.hpMax < 0.22 && !u.burrowed && mainBase) {
            this.engine.issueCommand(this.playerId, { type: 'toggleBurrow', unitIds: [u.id] });
            this.engine.issueCommand(this.playerId, { type: 'move', unitIds: [u.id], x: mainBase.x, z: mainBase.z });
          } else if (u.burrowed && nearFoe && u.hp / u.hpMax > 0.35) {
            this.engine.issueCommand(this.playerId, { type: 'toggleBurrow', unitIds: [u.id] });
          } else if (
            !u.burrowed &&
            u.state === 'attackMove' &&
            !nearFoe &&
            (!mainBase || Math.hypot(u.x - mainBase.x, u.z - mainBase.z) > 24)
          ) {
            this.engine.issueCommand(this.playerId, { type: 'toggleBurrow', unitIds: [u.id] });
          }
        }
        break;
      }
      case 'parasites': {
        // Actively channel Mind-Hijack onto the highest-HP/tier enemy combat unit nearby
        for (const u of combatUnits) {
          if (!u.canHijack || u.hijackCooldown > 0 || u.state === 'hijacking') continue;
          const bestTarget = enemyUnits
            .filter((foe) => foe.role !== 'harvester' && Math.hypot(foe.x - u.x, foe.z - u.z) < 26)
            .sort((a, b) => b.hpMax - a.hpMax)[0];
          if (bestTarget) {
            this.engine.issueCommand(this.playerId, { type: 'hijack', unitIds: [u.id], targetId: bestTarget.id });
          }
        }
        break;
      }
      case 'junkweavers': {
        // Dispatch idle or damaged (<40% HP) Junk-Weaver brawlers to scavenge battlefield wreckage
        if (this.engine.wreckages.length > 0) {
          const scavs = myUnits
            .filter((u) => u.canScavenge && u.role !== 'harvester' && (u.state === 'idle' || u.hp / u.hpMax < 0.4))
            .slice(0, 2);
          if (scavs.length > 0) {
            this.engine.issueCommand(this.playerId, {
              type: 'scavenge',
              unitIds: scavs.map((u) => u.id)
            });
          }
        }
        break;
      }
      case 'ironclads': {
        // Pull damaged heavy armored units (<30% HP) back to Support Repair Bay so expensive armor never goes to waste
        const sup = myBuildings.find((b) => b.completed && b.category === 'support');
        if (sup) {
          for (const u of combatUnits) {
            if (u.hpMax >= 240 && u.hp / u.hpMax < 0.3 && u.state !== 'move' && Math.hypot(u.x - sup.x, u.z - sup.z) > 13) {
              this.engine.issueCommand(this.playerId, { type: 'move', unitIds: [u.id], x: sup.x, z: sup.z });
            }
          }
        }
        break;
      }
      case 'skypiercers': {
        // Preserve fragile aerial glass cannons (<40% HP) by retreating to Support Repair Bay
        const sup = myBuildings.find((b) => b.completed && b.category === 'support');
        if (sup) {
          for (const u of combatUnits) {
            if (u.isAir && u.hp / u.hpMax < 0.4 && u.state !== 'move' && Math.hypot(u.x - sup.x, u.z - sup.z) > 13) {
              this.engine.issueCommand(this.playerId, { type: 'move', unitIds: [u.id], x: sup.x, z: sup.z });
            }
          }
        }
        break;
      }
      case 'swarmers':
      default:
        break;
    }
  }

  _castFactionAbility(p, faction, combatUnits, enemyUnits, enemyBuildings, intruder, enemyHarv, tx, tz) {
    for (let idx = 2; idx >= 0; idx--) {
      if (!p.unlockedAbilities[idx] || p.abilityCooldowns[idx] > 0) continue;
      const ab = faction.abilities[idx];
      if (!this.engine.canAfford(p, ab.cost)) continue;

      let ax = tx;
      let az = tz;

      if (SELF_BUFF_ABILITIES.has(ab.id)) {
        const engagedUnit = combatUnits.find((u) => enemyUnits.some((f) => Math.hypot(f.x - u.x, f.z - u.z) < 22));
        if (!engagedUnit) continue;
        ax = engagedUnit.x;
        az = engagedUnit.z;
      } else if (ab.id === 'ju_ab2') {
        if (this.engine.wreckages.length < 3) continue;
        ax = this.engine.wreckages[0].x;
        az = this.engine.wreckages[0].z;
      } else if (ab.id === 'sk_ab1') {
        const turret = enemyBuildings.find((b) => b.category === 'offense' && this.engine.isVisibleTo(this.playerId, b.x, b.z));
        const visFoe = turret || enemyUnits.find((u) => this.engine.isVisibleTo(this.playerId, u.x, u.z));
        if (!visFoe) continue;
        ax = visFoe.x;
        az = visFoe.z;
      } else if (ab.id === 'sw_ab2' || ab.id === 'su_ab2') {
        const backline = enemyHarv || enemyBuildings.find((b) => b.category !== 'offense');
        if (!backline) continue;
        ax = backline.x;
        az = backline.z;
      } else if (this.difficulty.useSmartAbilities) {
        const visibleFoes = [
          ...enemyUnits.filter((u) => this.engine.isVisibleTo(this.playerId, u.x, u.z)),
          ...enemyBuildings.filter((b) => this.engine.isVisibleTo(this.playerId, b.x, b.z))
        ];
        let bestCand = null;
        let bestCluster = -1;
        for (const cand of visibleFoes) {
          const cluster = enemyUnits.filter((foe) => Math.hypot(foe.x - cand.x, foe.z - cand.z) <= 14).length;
          if (cluster > bestCluster) {
            bestCluster = cluster;
            bestCand = cand;
          }
        }
        if (!bestCand) continue;
        ax = bestCand.x;
        az = bestCand.z;
      } else {
        const tgt =
          intruder ||
          enemyUnits.find((u) => this.engine.isVisibleTo(this.playerId, u.x, u.z)) ||
          enemyBuildings.find((b) => this.engine.isVisibleTo(this.playerId, b.x, b.z));
        if (!tgt) continue;
        ax = tgt.x;
        az = tgt.z;
      }

      const res = this.engine.issueCommand(this.playerId, {
        type: 'ability',
        abilityIndex: idx,
        x: ax,
        z: az
      });
      if (res.ok) break;
    }
  }

  _tryBuildNear(cx, cz, def, minR, maxR) {
    if (!def) return false;
    const p = this.engine.players[this.playerId];
    if (def.techReq > p.unlockedTier || !this.engine.canAfford(p, def.cost)) return false;
    if (p.controlUsed + def.controlCost > p.controlMax) return false;

    for (let attempt = 0; attempt < 16; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minR + Math.random() * (maxR - minR);
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const pt = findNearestOpenPoint(this.engine.map, x, z, def.radius + 1);
      const res = this.engine.issueCommand(this.playerId, {
        type: 'build',
        buildingDefId: def.id,
        x: pt.x,
        z: pt.z
      });
      if (res.ok) return true;
    }
    return false;
  }

  _tryBuildTowardCenter(cx, cz, def, minR, maxR) {
    if (!def) return false;
    const toCenterAngle = Math.atan2(-cz, -cx);
    const p = this.engine.players[this.playerId];
    if (def.techReq > p.unlockedTier || !this.engine.canAfford(p, def.cost)) return false;
    if (p.controlUsed + def.controlCost > p.controlMax) return false;

    for (let attempt = 0; attempt < 16; attempt++) {
      const ang = toCenterAngle + (Math.random() - 0.5) * 1.4;
      const dist = minR + Math.random() * (maxR - minR);
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const pt = findNearestOpenPoint(this.engine.map, x, z, def.radius + 1);
      const res = this.engine.issueCommand(this.playerId, {
        type: 'build',
        buildingDefId: def.id,
        x: pt.x,
        z: pt.z
      });
      if (res.ok) return true;
    }
    return false;
  }
}
