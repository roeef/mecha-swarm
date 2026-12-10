import { DIFFICULTIES, RESOURCES } from './constants.js?v=12';
import { FACTIONS_BY_ID } from './factions.js?v=12';
import { findNearestOpenPoint } from './map.js?v=12';

export class AIController {
  constructor(engine, playerId, difficultyId = 'normal') {
    this.engine = engine;
    this.playerId = playerId;
    this.difficulty = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.normal;
    this.timer = 0.25;
    this.waveCount = 0;
    this.harassSent = false;
    this.lastRaidTime = 0;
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
    const mainBase = myBases.find((b) => Math.hypot(b.x - homeSpawn.x, b.z - homeSpawn.z) < 28) ?? myBases[0] ?? myBuildings[0];

    // 1. Keep idle harvesters mining across ALL completed bases
    this._manageHarvesters(myUnits, myBases, mainBase);

    // 2. Proactive Control, Storage, Distant Expansions & Core Infrastructure
    if (p.hasMainBase && mainBase) {
      const targetFac = this.difficulty.targetFactories ?? 1;
      const controlBuffer = targetFac >= 6 ? 10 : targetFac >= 3 ? 6 : 4;
      const buildingCtrl = myBuildings.some((b) => !b.completed && b.category === 'control');
      if (!buildingCtrl && p.controlUsed >= p.controlMax - controlBuffer) {
        const ctrlTier = Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 3);
        const ctrlDef = faction.buildingsByCategory.control[ctrlTier - 1];
        this._tryBuildNear(mainBase.x, mainBase.z, ctrlDef, 11, 26);
      }

      const buildingStorage = myBuildings.some((b) => !b.completed && b.category === 'storage');
      if (!buildingStorage) {
        for (const r of RESOURCES) {
          if (p.resources[r] >= p.storageMax[r] * 0.8) {
            const stDef = faction.buildingsByCategory.storage[Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 3) - 1];
            this._tryBuildNear(mainBase.x, mainBase.z, stDef, 11, 24);
            break;
          }
        }
      }

      // Build distant expansion bases & fortify them
      const savingForExpansion = this._manageExpansions(p, faction, myBuildings, myBases, homeSpawn);

      // Core infrastructure at home & forward bases
      this._manageInfrastructure(p, enemy, faction, myBuildings, myBases, mainBase, homeSpawn, savingForExpansion);

      // 3. Research tech progression & combat upgrades
      this._manageResearch(p, faction, myBuildings);

      // 4. Train harvesters & combat army across ALL factories (including forward expansion factories)
      this._manageProduction(p, enemy, faction, myBuildings, myUnits, myBases, savingForExpansion);
    } else {
      // 3. Research tech progression & combat upgrades
      this._manageResearch(p, faction, myBuildings);

      // 4. Train harvesters & combat army across ALL factories (including forward expansion factories)
      this._manageProduction(p, enemy, faction, myBuildings, myUnits, myBases, false);
    }

    // 5. Combat micro: bunkers, retreat-to-repair, flanking from distant bases, raids & waves
    this._manageCombat(p, faction, myBuildings, myUnits, myBases, mainBase, homeSpawn);
  }

  _manageHarvesters(myUnits, myBases, fallbackBase) {
    const harvesters = myUnits.filter((u) => u.role === 'harvester');
    const idleHarvesters = harvesters.filter((u) => u.state === 'idle');
    if (idleHarvesters.length === 0) return;

    const completedBases = myBases.filter((b) => b.completed);
    const basesPool = completedBases.length > 0 ? completedBases : fallbackBase ? [fallbackBase] : [];
    if (basesPool.length === 0) return;

    // Count harvesters near each base & resource type so expansions get workers too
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
      if (counts.energy <= counts.metal * 0.7) desired = 'energy';
      if (counts.crystal <= counts.energy * 0.6) desired = 'crystal';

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

  _manageExpansions(p, faction, myBuildings, myBases, homeSpawn) {
    const targetBases = this.difficulty.targetBases ?? 1;
    if (targetBases <= 1) return false;

    const hasFactory = myBuildings.some((b) => b.completed && b.category === 'production');
    const buildingExpansion = myBases.some((b) => !b.completed);
    const readyTime = this.difficulty.useProxyBase ? 18 : (this.difficulty.microLevel ?? 0) >= 0.85 ? 24 : 40;
    if (!hasFactory || buildingExpansion || myBases.length >= targetBases) return false;
    if (this.engine.time < readyTime && p.resources.metal < 380) return false;

    const sites = this.engine.map.expansions?.[this.playerId] ?? [];
    // Choose an unoccupied distant expansion site (prioritizing proxy/forward when unlocked)
    const orderedSites = [...sites].sort((a, b) => {
      const score = (s) => {
        if (this.difficulty.useProxyBase && myBases.length >= 2) {
          return s.kind === 'proxy' ? 0 : s.kind === 'forward' ? 1 : 2;
        }
        return s.kind === 'forward' && myBases.length >= 1 ? 0 : s.kind === 'natural' ? 1 : 2;
      };
      return score(a) - score(b);
    });

    const validSites = orderedSites.filter((site) => {
      const occupied = myBases.some((b) => Math.hypot(b.x - site.x, b.z - site.z) < 26);
      if (occupied) return false;
      const enemyTooClose = this.engine.buildings.some((b) => b.playerId !== this.playerId && Math.hypot(b.x - site.x, b.z - site.z) < 16);
      return !enemyTooClose;
    });
    if (validSites.length === 0) return false;

    const maxTier = this.difficulty.maxTier ?? 3;
    const t2BaseDef = faction.buildingsByCategory.base[1];
    const baseDef =
      p.unlockedTier >= 2 && maxTier >= 2 && t2BaseDef && this.engine.canAfford(p, t2BaseDef.cost)
        ? t2BaseDef
        : faction.buildingsByCategory.base[0];

    if (!this.engine.canAfford(p, baseDef.cost)) return true;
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
    const targetFactories = this.difficulty.targetFactories ?? 1;

    // 1. First Factory at home
    if (factories === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[0], 10, 19);
      return;
    }

    // 2. Tech Lab early (except beginner stays T1, though can still research weapons/armor!)
    if (techLabs === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[0], 11, 21);
    }
    if (this.difficulty.useTechRush && techLabs < 2 && factories >= 2 && this.engine.time > 14) {
      const tTier = Math.min(p.unlockedTier, maxTier, 3);
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[tTier - 1], 11, 22);
    }

    if (savingForExpansion) return;

    // 3. Fortify and place a Forward Factory at each distant expansion base!
    const expBases = myBases.filter((b) => b.completed && Math.hypot(b.x - homeSpawn.x, b.z - homeSpawn.z) > 35);
    const maxExpTurrets = this.difficulty.useProxyBase ? 3 : 2;
    for (const eb of expBases) {
      const nearbyTurrets = myBuildings.filter((b) => b.category === 'offense' && Math.hypot(b.x - eb.x, b.z - eb.z) < 24).length;
      if (nearbyTurrets < maxExpTurrets) {
        const tDef = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, maxTier, 2) - 1];
        this._tryBuildTowardCenter(eb.x, eb.z, tDef, 9, 18);
      }

      if (this.difficulty.useProxyBase && p.unlockedTier >= 2 && maxTier >= 2) {
        const nearbyBunker = myBuildings.some((b) => b.category === 'defense' && Math.hypot(b.x - eb.x, b.z - eb.z) < 24);
        if (!nearbyBunker) {
          this._tryBuildTowardCenter(eb.x, eb.z, faction.buildingsByCategory.defense[1], 8, 16);
        }
      }

      const nearbyFac = myBuildings.some((b) => b.category === 'production' && Math.hypot(b.x - eb.x, b.z - eb.z) < 26);
      if (!nearbyFac && factories < targetFactories + 1) {
        const fTier = Math.min(p.unlockedTier, maxTier, 3);
        this._tryBuildNear(eb.x, eb.z, faction.buildingsByCategory.production[fTier - 1], 9, 18);
      }

      const nearbySupport = myBuildings.some((b) => b.category === 'support' && Math.hypot(b.x - eb.x, b.z - eb.z) < 24);
      if (!nearbySupport && this.difficulty.expandAggression >= 0.6) {
        this._tryBuildNear(eb.x, eb.z, faction.buildingsByCategory.support[0], 8, 16);
      }
    }

    // 4. Scale multi-factory output at home up to targetFactories
    if (factories < targetFactories && (this.engine.time > 16 || p.resources.metal >= 220)) {
      const fTier = Math.min(p.unlockedTier, maxTier, 3);
      const facDef = faction.buildingsByCategory.production[fTier - 1];
      this._tryBuildNear(mainBase.x, mainBase.z, facDef, 12, 25);
    }

    // Counterplay turrets against air/stealth/burrow
    const needsAAOrDetector =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' ||
        enemy.factionId === 'phantoms' ||
        enemy.factionId === 'subterrans');

    if (turrets < 2) {
      const tTier = needsAAOrDetector && p.unlockedTier >= 2 && maxTier >= 2 ? 2 : 1;
      const def = faction.buildingsByCategory.offense[tTier - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 13, 23);
    }

    // Ensure higher-tier factories & labs when unlocked
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('production', 2) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[1], 13, 25);
    }
    if (p.unlockedTier >= 3 && maxTier >= 3 && countCat('production', 3) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[2], 14, 27);
    }
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('tech', 2) === 0 && p.resources.metal >= 240) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[1], 13, 25);
    }

    // Perimeter defense turrets, bunkers, support stations & ability spires
    const extraTurretTarget = p.factionId === 'ironclads' ? 6 : 4;
    if (turrets < extraTurretTarget && this.engine.time > 30 && this.difficulty.expandAggression >= 0.35) {
      const def = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, maxTier, 3) - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 14, 28);
    }

    if (defenses < (p.factionId === 'ironclads' ? 2 : 1) && p.unlockedTier >= 2 && maxTier >= 2) {
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, faction.buildingsByCategory.defense[1], 13, 22);
    }

    if (supports === 0 && this.engine.time > 35 && this.difficulty.expandAggression >= 0.35) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.support[Math.min(p.unlockedTier, maxTier, 2) - 1], 11, 20);
    }

    if (this.difficulty.useAbilities && abilities < Math.min(p.unlockedTier, maxTier) && this.engine.time > 28) {
      const abDef = faction.buildingsByCategory.ability[abilities];
      if (abDef) this._tryBuildNear(mainBase.x, mainBase.z, abDef, 12, 24);
    }
  }

  _manageResearch(p, faction, myBuildings) {
    const idleLabs = myBuildings.filter((b) => b.completed && b.category === 'tech' && !b.researchQueue);
    if (idleLabs.length === 0) return;

    const maxTier = this.difficulty.maxTier ?? 3;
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

  _manageProduction(p, enemy, faction, myBuildings, myUnits, myBases, savingForExpansion = false) {
    const maxQueue = this.difficulty.microLevel >= 1.1 ? 4 : this.difficulty.microLevel >= 0.8 ? 3 : 2;
    const factories = myBuildings.filter((b) => b.completed && b.category === 'production' && b.queue.length < maxQueue);
    if (factories.length === 0) return;

    const harvesters = myUnits.filter((u) => u.role === 'harvester').length;
    const queuedHarvesters = myBuildings.reduce(
      (acc, b) => acc + b.queue.filter((q) => q.unitDefId.includes('harvester')).length,
      0
    );

    const harvDef = faction.units.find((u) => u.role === 'harvester');
    const busyFacs = new Set();
    if (harvesters + queuedHarvesters < this.difficulty.targetHarvesters) {
      // Prefer training a harvester at an expansion factory with few nearby harvesters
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

    // Train combat units across ALL factories simultaneously
    const combatUnits = faction.units.filter((u) => u.role !== 'harvester' && u.tier <= p.unlockedTier);
    const enemyNeedsCounter =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' || enemy.factionId === 'phantoms' || enemy.factionId === 'subterrans');

    let enemyAirStealthCount = 0;
    let enemyDefenseCount = 0;
    if (this.difficulty.useAdaptiveCounters) {
      const enemyId = this.playerId === 0 ? 1 : 0;
      enemyAirStealthCount = this.engine.units.filter(
        (u) => u.playerId === enemyId && (u.isAir || u.canCloak || u.canBurrow)
      ).length;
      enemyDefenseCount = this.engine.buildings.filter(
        (b) => b.playerId === enemyId && (b.category === 'offense' || b.category === 'defense')
      ).length;
    }

    for (const f of factories) {
      if (busyFacs.has(f.id)) continue;
      const eligible = combatUnits.filter((u) => u.tier <= f.tier);
      if (eligible.length === 0) continue;

      const sorted = [...eligible].sort((a, b) => {
        let sa = a.tier * 2.3;
        let sb = b.tier * 2.3;
        if (enemyNeedsCounter && a.role === 'antiair') sa += 2.5;
        if (enemyNeedsCounter && b.role === 'antiair') sb += 2.5;
        if (this.difficulty.useAdaptiveCounters && enemyAirStealthCount > 0) {
          if (a.role === 'antiair') sa += 3.5;
          if (b.role === 'antiair') sb += 3.5;
        }
        if (this.difficulty.useAdaptiveCounters && enemyDefenseCount >= 4) {
          if (a.role === 'siege') sa += 2.6;
          if (b.role === 'siege') sb += 2.6;
        }
        if (a.role === 'apex' || a.role === 'siege') sa += 1.4;
        if (b.role === 'apex' || b.role === 'siege') sb += 1.4;
        if (p.factionId === 'swarmers' && a.tier === 1) sa += 1.2;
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

    // 1. Defend ANY friendly building under threat
    let intruder = null;
    let threatenedBuilding = null;
    for (const b of myBuildings) {
      for (const foe of this.engine.units) {
        if (foe.playerId === this.playerId || foe.garrisonedIn) continue;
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
      if (this.difficulty.microLevel >= 0.65 && myBuildings.filter((b) => b.category === 'offense').length < 7) {
        const tDef = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 2) - 1];
        this._tryBuildNear(threatenedBuilding.x, threatenedBuilding.z, tDef, 7, 15);
      }
    }

    // 2. Bunker garrisoning when threatened, unload when safe
    if (this.difficulty.useBunkers) {
      const bunkers = myBuildings.filter((b) => b.completed && b.category === 'defense' && b.tier === 2);
      for (const bk of bunkers) {
        const enemyNear = this.engine.units.some(
          (foe) => foe.playerId !== this.playerId && !foe.garrisonedIn && Math.hypot(foe.x - bk.x, foe.z - bk.z) < 34
        );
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

    // 3. Retreat-to-repair micro for injured T2/T3 units
    if (this.difficulty.useRetreatMicro) {
      const supportHubs = myBuildings.filter((b) => b.completed && b.category === 'support');
      if (supportHubs.length > 0) {
        for (const u of combatUnits) {
          if (u.hp / u.hpMax < 0.35 && u.state !== 'move' && u.role !== 'harvester') {
            const hub = supportHubs[0];
            if (Math.hypot(u.x - hub.x, u.z - hub.z) > 14) {
              this.engine.issueCommand(this.playerId, {
                type: 'move',
                unitIds: [u.id],
                x: hub.x,
                z: hub.z
              });
            }
          }
        }
      }
    }

    // 4. Faction special micro
    if (this.difficulty.microLevel >= 0.45) {
      if (p.factionId === 'subterrans') {
        for (const u of combatUnits) {
          if (!u.canBurrow) continue;
          const nearEnemy = this.engine._findNearestEnemyAny(this.playerId, u.x, u.z, 11, true);
          if (u.burrowed && nearEnemy) {
            this.engine.issueCommand(this.playerId, { type: 'toggleBurrow', unitIds: [u.id] });
          } else if (!u.burrowed && u.state === 'attackMove' && !nearEnemy) {
            this.engine.issueCommand(this.playerId, { type: 'toggleBurrow', unitIds: [u.id] });
          }
        }
      }

      if (p.factionId === 'junkweavers' && this.engine.wreckages.length > 0) {
        const idleScavs = combatUnits.filter((u) => u.canScavenge && u.state === 'idle');
        if (idleScavs.length > 0) {
          this.engine.issueCommand(this.playerId, {
            type: 'scavenge',
            unitIds: [idleScavs[0].id]
          });
        }
      }

      if (p.factionId === 'parasites') {
        for (const u of combatUnits) {
          if (!u.canHijack || u.hijackCooldown > 0 || u.state === 'hijacking') continue;
          const target = this.engine.units.find(
            (foe) => foe.playerId !== this.playerId && foe.role !== 'harvester' && !foe.garrisonedIn && Math.hypot(foe.x - u.x, foe.z - u.z) < 22
          );
          if (target) {
            this.engine.issueCommand(this.playerId, { type: 'hijack', unitIds: [u.id], targetId: target.id });
          }
        }
      }
    }

    // 5. Tactical abilities during combat
    if (this.difficulty.useAbilities) {
      let abilityTarget = null;
      if (this.difficulty.useSmartAbilities) {
        const visibleFoes = [
          ...this.engine.units.filter((u) => u.playerId !== this.playerId && !u.garrisonedIn && this.engine.isVisibleTo(this.playerId, u.x, u.z)),
          ...this.engine.buildings.filter((b) => b.playerId !== this.playerId && this.engine.isVisibleTo(this.playerId, b.x, b.z))
        ];
        let bestCluster = -1;
        for (const cand of visibleFoes) {
          const cluster = this.engine.units.filter(
            (foe) => foe.playerId !== this.playerId && !foe.garrisonedIn && Math.hypot(foe.x - cand.x, foe.z - cand.z) <= 14
          ).length;
          if (cluster > bestCluster) {
            bestCluster = cluster;
            abilityTarget = cand;
          }
        }
      }
      if (!abilityTarget) {
        abilityTarget =
          intruder ||
          this.engine.units.find((u) => u.playerId !== this.playerId && !u.garrisonedIn && this.engine.isVisibleTo(this.playerId, u.x, u.z)) ||
          this.engine.buildings.find((b) => b.playerId !== this.playerId && this.engine.isVisibleTo(this.playerId, b.x, b.z));
      }
      if (abilityTarget) {
        for (let idx = 2; idx >= 0; idx--) {
          if (p.unlockedAbilities[idx] && p.abilityCooldowns[idx] <= 0) {
            const ab = faction.abilities[idx];
            if (this.engine.canAfford(p, ab.cost)) {
              const res = this.engine.issueCommand(this.playerId, {
                type: 'ability',
                abilityIndex: idx,
                x: abilityTarget.x,
                z: abilityTarget.z
              });
              if (res.ok) break;
            }
          }
        }
      }
    }

    // 5B. Focus Fire priority targets within combat range
    if (this.difficulty.useFocusFire) {
      const enemyId = this.playerId === 0 ? 1 : 0;
      const enemyUnits = this.engine.units.filter((foe) => foe.playerId === enemyId && !foe.garrisonedIn);
      if (enemyUnits.length > 0) {
        const rolePriority = { apex: 100, siege: 75, specialist: 65, harvester: 55 };
        for (const u of combatUnits) {
          let best = null;
          let bestScore = -1;
          for (const foe of enemyUnits) {
            if (Math.hypot(foe.x - u.x, foe.z - u.z) > 18) continue;
            const hpRatio = foe.hpMax > 0 ? foe.hp / foe.hpMax : 1;
            const score = (rolePriority[foe.role] ?? 40) + (1 - hpRatio) * 35;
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
    }

    // Priority target selection
    const enemyMainBase = this.engine.buildings.find((b) => b.playerId !== this.playerId && b.category === 'base');
    const enemyBuilding = enemyMainBase || this.engine.buildings.find((b) => b.playerId !== this.playerId);
    const enemySecondaryBuilding = this.engine.buildings.find(
      (b) => b.playerId !== this.playerId && (!enemyBuilding || b.id !== enemyBuilding.id)
    );
    const enemyHarv = this.engine.units.find((u) => u.playerId !== this.playerId && u.role === 'harvester');
    const fallbackSpawn = this.engine.map.spawns[this.playerId === 0 ? 1 : 0];
    const tx = enemyBuilding ? enemyBuilding.x : fallbackSpawn.x;
    const tz = enemyBuilding ? enemyBuilding.z : fallbackSpawn.z;

    const readyUnits = combatUnits.filter((u) => u.state === 'idle');

    // 6A. Independent Flanking Attack from distant expansion bases!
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

    // 6B. Early harassment & recurring economy raids
    const harassSize = this.difficulty.harassSize ?? 0;
    if (!this.harassSent && harassSize > 0 && this.waveCount === 0 && readyUnits.length >= harassSize) {
      this.harassSent = true;
      this.lastRaidTime = this.engine.time;
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.slice(0, harassSize).map((u) => u.id),
        x: enemyHarv ? enemyHarv.x : tx,
        z: enemyHarv ? enemyHarv.z : tz
      });
      return;
    }

    if (
      this.difficulty.useRepeatedRaids &&
      this.harassSent &&
      this.engine.time - this.lastRaidTime >= 28 &&
      readyUnits.length >= 5
    ) {
      this.lastRaidTime = this.engine.time;
      const fastestSquad = [...readyUnits].sort((a, b) => b.speed - a.speed).slice(0, 5);
      const raidTarget = enemyHarv || enemySecondaryBuilding;
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: fastestSquad.map((u) => u.id),
        x: raidTarget ? raidTarget.x : tx,
        z: raidTarget ? raidTarget.z : tz
      });
      return;
    }

    // 6C. Active push reinforcements
    const activeAttackersNearEnemy = combatUnits.filter(
      (u) => u.state !== 'idle' && Math.hypot(u.x - tx, u.z - tz) < 62
    ).length;
    if (this.difficulty.microLevel >= 0.65 && activeAttackersNearEnemy >= 3 && readyUnits.length >= 2) {
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.map((u) => u.id),
        x: tx,
        z: tz
      });
      return;
    }

    // 6D. Launch main attack waves (with coordinated pincer flank when enabled)
    const swarmBonus = p.factionId === 'swarmers' ? 2 : 0;
    const waveSize = Math.max(4, this.difficulty.attackWaveSize + swarmBonus + Math.min(4, this.waveCount));
    if (readyUnits.length >= waveSize) {
      this.waveCount++;
      if (this.difficulty.usePincerAttack && readyUnits.length >= 6) {
        const sortedBySpeed = [...readyUnits].sort((a, b) => b.speed - a.speed);
        const flankCount = Math.max(2, Math.round(sortedBySpeed.length * 0.35));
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
