import { DIFFICULTIES, RESOURCES } from './constants.js';
import { FACTIONS_BY_ID } from './factions.js';
import { findNearestOpenPoint } from './map.js';

export class AIController {
  constructor(engine, playerId, difficultyId = 'normal') {
    this.engine = engine;
    this.playerId = playerId;
    this.difficulty = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.normal;
    this.timer = 0.3;
    this.waveCount = 0;
    this.harassSent = false;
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
    const mainBase = myBuildings.find((b) => b.category === 'base') ?? myBuildings[0];

    // 1. Keep idle harvesters working across metal, energy, crystal
    this._manageHarvesters(myUnits, myBuildings);

    // 2. Proactive Control & Storage management (without duplicate spam)
    if (p.hasMainBase && mainBase) {
      const controlBuffer = (this.difficulty.targetFactories ?? 1) >= 3 ? 6 : 4;
      const buildingCtrl = myBuildings.some((b) => !b.completed && b.category === 'control');
      if (!buildingCtrl && p.controlUsed >= p.controlMax - controlBuffer) {
        const ctrlTier = Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 3);
        const ctrlDef = faction.buildingsByCategory.control[ctrlTier - 1];
        this._tryBuildNear(mainBase.x, mainBase.z, ctrlDef, 12, 26);
      }

      const buildingStorage = myBuildings.some((b) => !b.completed && b.category === 'storage');
      if (!buildingStorage) {
        for (const r of RESOURCES) {
          if (p.resources[r] >= p.storageMax[r] * 0.8) {
            const stDef = faction.buildingsByCategory.storage[Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 3) - 1];
            this._tryBuildNear(mainBase.x, mainBase.z, stDef, 12, 24);
            break;
          }
        }
      }

      // 3. Build core infrastructure (Production scaling, Tech, Defense, Support, Offense, Ability)
      this._manageInfrastructure(p, enemy, faction, myBuildings, mainBase);
    }

    // 4. Research tech progression & combat upgrades
    this._manageResearch(p, faction, myBuildings);

    // 5. Train harvesters & combat army across ALL available factories
    this._manageProduction(p, enemy, faction, myBuildings, myUnits);

    // 6. Combat micro, base defense, early raids, reinforcements & tactical abilities
    this._manageCombat(p, faction, myBuildings, myUnits, mainBase);
  }

  _manageHarvesters(myUnits, myBuildings) {
    const harvesters = myUnits.filter((u) => u.role === 'harvester');
    const idleHarvesters = harvesters.filter((u) => u.state === 'idle');
    if (idleHarvesters.length === 0) return;

    const base = myBuildings.find((b) => b.category === 'base') ?? myBuildings[0];
    const ax = base ? base.x : 0;
    const az = base ? base.z : 0;

    const counts = { metal: 0, energy: 0, crystal: 0 };
    for (const h of harvesters) {
      if (h.targetResourceId) {
        const node = this.engine.map.resources.find((r) => r.id === h.targetResourceId);
        if (node) counts[node.type]++;
      }
    }

    for (const h of idleHarvesters) {
      let desired = 'metal';
      if (counts.energy <= counts.metal * 0.7) desired = 'energy';
      if (counts.crystal <= counts.energy * 0.6) desired = 'crystal';

      const node = this.engine._findNearestResource(ax, az, desired);
      if (node) {
        counts[node.type]++;
        this.engine.issueCommand(this.playerId, {
          type: 'gather',
          unitIds: [h.id],
          resourceId: node.id
        });
      }
    }
  }

  _manageInfrastructure(p, enemy, faction, myBuildings, mainBase) {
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

    // 1. First Factory immediately
    if (factories === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[0], 10, 19);
      return;
    }

    // 2. Build Tech Lab early so easy/normal/hard/brutal unlock T2/T3 quickly
    if (techLabs === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[0], 11, 21);
    }

    // 3. Scale multi-factory output up to difficulty.targetFactories
    if (factories < targetFactories && (this.engine.time > 18 || p.resources.metal >= 240)) {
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

    // Ensure higher-tier factories & labs are added when unlocked
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('production', 2) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[1], 13, 25);
    }
    if (p.unlockedTier >= 3 && maxTier >= 3 && countCat('production', 3) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[2], 14, 27);
    }
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('tech', 2) === 0 && p.resources.metal >= 260) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[1], 13, 25);
    }

    // Perimeter defense turrets, bunkers, support stations & ability spires
    const extraTurretTarget = p.factionId === 'ironclads' ? 5 : 4;
    if (turrets < extraTurretTarget && this.engine.time > 35 && this.difficulty.expandAggression >= 0.35) {
      const def = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, maxTier, 3) - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 14, 28);
    }

    if (defenses < (p.factionId === 'ironclads' ? 2 : 1) && p.unlockedTier >= 2 && maxTier >= 2) {
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, faction.buildingsByCategory.defense[1], 13, 22);
    }

    if (supports === 0 && this.engine.time > 40 && this.difficulty.expandAggression >= 0.35) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.support[Math.min(p.unlockedTier, maxTier, 2) - 1], 11, 20);
    }

    if (this.difficulty.useAbilities && abilities < Math.min(p.unlockedTier, maxTier) && this.engine.time > 32) {
      const abDef = faction.buildingsByCategory.ability[abilities];
      if (abDef) this._tryBuildNear(mainBase.x, mainBase.z, abDef, 12, 24);
    }

    // Upgrade Main Base for faster construction & extra control
    if (p.unlockedTier >= 2 && maxTier >= 2 && countCat('base', 2) === 0 && p.resources.metal > 440) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.base[1], 15, 28);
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

  _manageProduction(p, enemy, faction, myBuildings, myUnits) {
    const maxQueue = this.difficulty.microLevel >= 0.8 ? 3 : 2;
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
      const f = factories[0];
      if (this.engine.canAfford(p, harvDef.cost) && p.controlUsed + harvDef.controlCost <= p.controlMax) {
        const res = this.engine.issueCommand(this.playerId, {
          type: 'train',
          buildingId: f.id,
          unitDefId: harvDef.id
        });
        if (res.ok && f.queue.length >= maxQueue) busyFacs.add(f.id);
      }
    }

    // Train combat units across ALL remaining factories without returning early
    const combatUnits = faction.units.filter((u) => u.role !== 'harvester' && u.tier <= p.unlockedTier);
    const enemyNeedsCounter =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' || enemy.factionId === 'phantoms' || enemy.factionId === 'subterrans');

    for (const f of factories) {
      if (busyFacs.has(f.id)) continue;
      const eligible = combatUnits.filter((u) => u.tier <= f.tier);
      if (eligible.length === 0) continue;

      const sorted = [...eligible].sort((a, b) => {
        let sa = a.tier * 2.2;
        let sb = b.tier * 2.2;
        if (enemyNeedsCounter && a.role === 'antiair') sa += 2.5;
        if (enemyNeedsCounter && b.role === 'antiair') sb += 2.5;
        if (a.role === 'apex' || a.role === 'siege') sa += 1.2;
        if (b.role === 'apex' || b.role === 'siege') sb += 1.2;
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

  _manageCombat(p, faction, myBuildings, myUnits, mainBase) {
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
      if (this.difficulty.microLevel >= 0.6 && myBuildings.filter((b) => b.category === 'offense').length < 6) {
        const tDef = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, this.difficulty.maxTier ?? 3, 2) - 1];
        this._tryBuildNear(threatenedBuilding.x, threatenedBuilding.z, tDef, 7, 15);
      }
    }

    // 2. Faction special micro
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

    // Tactical abilities during combat (against enemy clusters or enemy buildings)
    if (this.difficulty.useAbilities) {
      const abilityTarget =
        intruder ||
        this.engine.units.find((u) => u.playerId !== this.playerId && !u.garrisonedIn && this.engine.isVisibleTo(this.playerId, u.x, u.z)) ||
        this.engine.buildings.find((b) => b.playerId !== this.playerId && this.engine.isVisibleTo(this.playerId, b.x, b.z));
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

    // Choose high-priority attack coordinates (Enemy Main Base > any Enemy Building > Enemy Spawn)
    const enemyMainBase = this.engine.buildings.find((b) => b.playerId !== this.playerId && b.category === 'base');
    const enemyBuilding = enemyMainBase || this.engine.buildings.find((b) => b.playerId !== this.playerId);
    const fallbackSpawn = this.engine.map.spawns[this.playerId === 0 ? 1 : 0];
    const tx = enemyBuilding ? enemyBuilding.x : fallbackSpawn.x;
    const tz = enemyBuilding ? enemyBuilding.z : fallbackSpawn.z;

    const readyUnits = combatUnits.filter((u) => u.state === 'idle');

    // 3A. Early harassment raid (normal/hard/brutal)
    const harassSize = this.difficulty.harassSize ?? 0;
    if (!this.harassSent && harassSize > 0 && this.waveCount === 0 && readyUnits.length >= harassSize) {
      this.harassSent = true;
      const enemyHarv = this.engine.units.find((u) => u.playerId !== this.playerId && u.role === 'harvester');
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.slice(0, harassSize).map((u) => u.id),
        x: enemyHarv ? enemyHarv.x : tx,
        z: enemyHarv ? enemyHarv.z : tz
      });
      return;
    }

    // 3B. Active push reinforcements: keep pressure on if an assault squad is already near enemy base
    const activeAttackersNearEnemy = combatUnits.filter(
      (u) => u.state !== 'idle' && Math.hypot(u.x - tx, u.z - tz) < 58
    ).length;
    if (this.difficulty.microLevel >= 0.6 && activeAttackersNearEnemy >= 3 && readyUnits.length >= 2) {
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.map((u) => u.id),
        x: tx,
        z: tz
      });
      return;
    }

    // 3C. Launch main attack waves
    const swarmBonus = p.factionId === 'swarmers' ? 2 : 0;
    const waveSize = Math.max(4, this.difficulty.attackWaveSize + swarmBonus + Math.min(4, this.waveCount));
    if (readyUnits.length >= waveSize) {
      this.waveCount++;
      this.engine.issueCommand(this.playerId, {
        type: 'attackMove',
        unitIds: readyUnits.map((u) => u.id),
        x: tx,
        z: tz
      });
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
