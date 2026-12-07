import { DIFFICULTIES, RESOURCES } from './constants.js';
import { FACTIONS_BY_ID } from './factions.js';
import { findNearestOpenPoint } from './map.js';

export class AIController {
  constructor(engine, playerId, difficultyId = 'normal') {
    this.engine = engine;
    this.playerId = playerId;
    this.difficulty = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.normal;
    this.timer = 0.5;
    this.waveCount = 0;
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

    // 2. Proactive Control & Storage management
    if (p.hasMainBase && mainBase) {
      if (p.controlUsed >= p.controlMax - 2) {
        const ctrlTier = Math.min(p.unlockedTier, 3);
        const ctrlDef = faction.buildingsByCategory.control[ctrlTier - 1];
        this._tryBuildNear(mainBase.x, mainBase.z, ctrlDef, 14, 28);
      }

      for (const r of RESOURCES) {
        if (p.resources[r] >= p.storageMax[r] * 0.85) {
          const stDef = faction.buildingsByCategory.storage[Math.min(p.unlockedTier, 3) - 1];
          const existingUnderConstruction = myBuildings.some((b) => !b.completed && b.category === 'storage');
          if (!existingUnderConstruction) {
            this._tryBuildNear(mainBase.x, mainBase.z, stDef, 12, 24);
          }
          break;
        }
      }

      // 3. Build core infrastructure (Production, Tech, Defense, Support, Offense, Ability)
      this._manageInfrastructure(p, enemy, faction, myBuildings, mainBase);
    }

    // 4. Research tech progression & combat upgrades
    this._manageResearch(p, faction, myBuildings);

    // 5. Train harvesters & combat army
    this._manageProduction(p, enemy, faction, myBuildings, myUnits);

    // 6. Combat micro, defense, faction abilities & attack waves
    this._manageCombat(p, faction, myBuildings, myUnits, mainBase);
  }

  _manageHarvesters(myUnits, myBuildings) {
    const harvesters = myUnits.filter((u) => u.role === 'harvester');
    const idleHarvesters = harvesters.filter((u) => u.state === 'idle');
    if (idleHarvesters.length === 0) return;

    const base = myBuildings.find((b) => b.category === 'base') ?? myBuildings[0];
    const ax = base ? base.x : 0;
    const az = base ? base.z : 0;

    // Count harvesters per resource type
    const counts = { metal: 0, energy: 0, crystal: 0 };
    for (const h of harvesters) {
      if (h.targetResourceId) {
        const node = this.engine.map.resources.find((r) => r.id === h.targetResourceId);
        if (node) counts[node.type]++;
      }
    }

    for (const h of idleHarvesters) {
      let desired = 'metal';
      if (counts.energy <= counts.metal * 0.65) desired = 'energy';
      if (counts.crystal <= counts.energy * 0.55) desired = 'crystal';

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

    // First Factory
    if (factories === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[0], 11, 20);
      return;
    }

    // First Tech Lab
    if (techLabs === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[0], 12, 22);
    }

    // Counterplay: only hard/brutal bots build smart AA/detector counters
    const needsAAOrDetector =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' ||
        enemy.factionId === 'phantoms' ||
        enemy.factionId === 'subterrans');

    if (turrets < 2) {
      const tTier = needsAAOrDetector && p.unlockedTier >= 2 ? 2 : 1;
      const def = faction.buildingsByCategory.offense[tTier - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 14, 24);
    }

    // Upgrade to T2 / T3 Factories & Labs when unlocked (bounded by difficulty.maxTier)
    if (p.unlockedTier >= 2 && this.difficulty.maxTier >= 2 && countCat('production', 2) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[1], 13, 24);
    }
    if (p.unlockedTier >= 2 && this.difficulty.maxTier >= 2 && countCat('tech', 2) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.tech[1], 13, 25);
    }
    if (p.unlockedTier >= 3 && this.difficulty.maxTier >= 3 && countCat('production', 3) === 0) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.production[2], 14, 26);
    }

    // Faction-weighted extras
    const extraTurretTarget = p.factionId === 'ironclads' ? 4 : 3;
    if (turrets < extraTurretTarget && this.engine.time > 45 && this.difficulty.expandAggression >= 0.3) {
      const def = faction.buildingsByCategory.offense[Math.min(p.unlockedTier, this.difficulty.maxTier, 3) - 1];
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, def, 15, 28);
    }

    if (defenses < (p.factionId === 'ironclads' ? 2 : 1) && p.unlockedTier >= 2 && this.difficulty.maxTier >= 2) {
      this._tryBuildTowardCenter(mainBase.x, mainBase.z, faction.buildingsByCategory.defense[1], 13, 22);
    }

    if (supports === 0 && this.engine.time > 50 && this.difficulty.expandAggression >= 0.3) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.support[Math.min(p.unlockedTier, this.difficulty.maxTier, 2) - 1], 11, 20);
    }

    if (this.difficulty.useAbilities && abilities < Math.min(p.unlockedTier, this.difficulty.maxTier) && this.engine.time > 40) {
      const abDef = faction.buildingsByCategory.ability[abilities];
      if (abDef) this._tryBuildNear(mainBase.x, mainBase.z, abDef, 12, 24);
    }

    // Upgrade Main Base or expand when economy is strong
    if (p.unlockedTier >= 2 && countCat('base', 2) === 0 && p.resources.metal > 460) {
      this._tryBuildNear(mainBase.x, mainBase.z, faction.buildingsByCategory.base[1], 16, 28);
    }
  }

  _manageResearch(p, faction, myBuildings) {
    const idleLabs = myBuildings.filter((b) => b.completed && b.category === 'tech' && !b.researchQueue);
    if (idleLabs.length === 0) return;

    for (const lab of idleLabs) {
      const candidates = faction.techTree.filter((t) => {
        if (p.researchedTechs[t.id]) return false;
        if (lab.tier < t.reqLabTier) return false;
        if (t.tier > p.unlockedTier) return false;
        if (t.effect === 'unlock_t2' && (this.difficulty.maxTier ?? 3) < 2) return false;
        if (t.effect === 'unlock_t3' && (this.difficulty.maxTier ?? 3) < 3) return false;
        if (t.tier >= (this.difficulty.maxTier ?? 3) && t.effect === 'protocol' && (this.difficulty.maxTier ?? 3) < 3) return false;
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
    const factories = myBuildings.filter((b) => b.completed && b.category === 'production' && b.queue.length < 2);
    if (factories.length === 0) return;

    const harvesters = myUnits.filter((u) => u.role === 'harvester').length;
    const queuedHarvesters = myBuildings.reduce(
      (acc, b) => acc + b.queue.filter((q) => q.unitDefId.includes('harvester')).length,
      0
    );

    const harvDef = faction.units.find((u) => u.role === 'harvester');
    if (harvesters + queuedHarvesters < this.difficulty.targetHarvesters) {
      const f = factories[0];
      if (this.engine.canAfford(p, harvDef.cost) && p.controlUsed + harvDef.controlCost <= p.controlMax) {
        this.engine.issueCommand(this.playerId, {
          type: 'train',
          buildingId: f.id,
          unitDefId: harvDef.id
        });
        return;
      }
    }

    // Train combat units weighted by unlocked tier and opponent faction
    const combatUnits = faction.units.filter((u) => u.role !== 'harvester' && u.tier <= p.unlockedTier);
    const enemyNeedsCounter =
      this.difficulty.useCounters &&
      (enemy.factionId === 'skypiercers' || enemy.factionId === 'phantoms' || enemy.factionId === 'subterrans');

    for (const f of factories) {
      const eligible = combatUnits.filter((u) => u.tier <= f.tier);
      if (eligible.length === 0) continue;

      // Prefer higher-tier units or AA counter units when affordable
      const sorted = [...eligible].sort((a, b) => {
        let sa = a.tier * 2;
        let sb = b.tier * 2;
        if (enemyNeedsCounter && a.role === 'antiair') sa += 2.5;
        if (enemyNeedsCounter && b.role === 'antiair') sb += 2.5;
        if (p.factionId === 'swarmers' && a.tier === 1) sa += 1.5;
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

    // 1. Defend base if enemy units are close to our buildings
    let intruder = null;
    if (mainBase) {
      for (const foe of this.engine.units) {
        if (foe.playerId === this.playerId || foe.garrisonedIn) continue;
        if (Math.hypot(foe.x - mainBase.x, foe.z - mainBase.z) < 34) {
          intruder = foe;
          break;
        }
      }
    }

    if (intruder) {
      const idleOrHome = combatUnits.filter((u) => u.state === 'idle' || Math.hypot(u.x - mainBase.x, u.z - mainBase.z) < 55);
      if (idleOrHome.length > 0) {
        this.engine.issueCommand(this.playerId, {
          type: 'attackMove',
          unitIds: idleOrHome.map((u) => u.id),
          x: intruder.x,
          z: intruder.z
        });
      }
    }

    // 2. Faction special micro
    if (this.difficulty.microLevel >= 0.45) {
      // Sub-Terrans: burrow advancing squads, unburrow near enemies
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

      // Junk-Weavers: scavenge nearby wreckage
      if (p.factionId === 'junkweavers' && this.engine.wreckages.length > 0) {
        const idleScavs = combatUnits.filter((u) => u.canScavenge && u.state === 'idle');
        if (idleScavs.length > 0) {
          this.engine.issueCommand(this.playerId, {
            type: 'scavenge',
            unitIds: [idleScavs[0].id]
          });
        }
      }

      // Parasites: hijack enemy combat units
      if (p.factionId === 'parasites') {
        for (const u of combatUnits) {
          if (!u.canHijack || u.hijackCooldown > 0 || u.state === 'hijacking') continue;
          const target = this.engine.units.find(
            (foe) => foe.playerId !== this.playerId && foe.role !== 'harvester' && !foe.garrisonedIn && Math.hypot(foe.x - u.x, foe.z - u.z) < 20
          );
          if (target) {
            this.engine.issueCommand(this.playerId, { type: 'hijack', unitIds: [u.id], targetId: target.id });
          }
        }
      }

      // Tactical abilities during combat (only when difficulty.useAbilities is true)
      const targetEnemy =
        intruder ||
        this.engine.units.find((u) => u.playerId !== this.playerId && !u.garrisonedIn && this.engine.isVisibleTo(this.playerId, u.x, u.z));
      if (this.difficulty.useAbilities && targetEnemy) {
        for (let idx = 2; idx >= 0; idx--) {
          if (p.unlockedAbilities[idx] && p.abilityCooldowns[idx] <= 0) {
            const ab = faction.abilities[idx];
            if (this.engine.canAfford(p, ab.cost)) {
              const res = this.engine.issueCommand(this.playerId, {
                type: 'ability',
                abilityIndex: idx,
                x: targetEnemy.x,
                z: targetEnemy.z
              });
              if (res.ok) break;
            }
          }
        }
      }
    }

    // 3. Launch attack waves when enough combat units accumulate
    const swarmBonus = p.factionId === 'swarmers' ? 2 : 0;
    const waveSize = Math.max(4, this.difficulty.attackWaveSize + swarmBonus + Math.min(4, this.waveCount));
    const readyUnits = combatUnits.filter((u) => u.state === 'idle');
    if (readyUnits.length >= waveSize) {
      this.waveCount++;
      const enemyBase = this.engine.buildings.find((b) => b.playerId !== this.playerId);
      const fallbackSpawn = this.engine.map.spawns[this.playerId === 0 ? 1 : 0];
      const tx = enemyBase ? enemyBase.x : fallbackSpawn.x;
      const tz = enemyBase ? enemyBase.z : fallbackSpawn.z;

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
