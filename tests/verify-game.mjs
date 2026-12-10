import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { BUILDING_CATEGORIES, DIFFICULTIES, SIM_DT } from '../shared/constants.js';
import { FACTION_LIST, FACTIONS_BY_ID, getBuildingDef, getUnitDef } from '../shared/factions.js';
import { GameEngine } from '../shared/engine.js';
import { AIController, FACTION_DOCTRINES } from '../shared/ai.js';
import { createServer } from '../server/index.js';

function testFactionsAnd27Buildings() {
  assert.equal(FACTION_LIST.length, 8, 'Expected 8 playable factions');
  assert.equal(BUILDING_CATEGORIES.length, 9, 'Expected 9 building categories');

  const seenBuildingIds = new Set();
  const seenBuildingNames = new Set();

  for (const f of FACTION_LIST) {
    assert.ok(f.strengths.length >= 2, `${f.id} missing strengths`);
    assert.ok(f.weaknesses.length >= 2, `${f.id} missing weaknesses`);
    assert.equal(f.buildings.length, 27, `${f.id} must have 27 buildings`);
    assert.equal(f.units.length, 7, `${f.id} must have 7 units`);
    assert.equal(f.abilities.length, 3, `${f.id} must have 3 abilities`);
    assert.equal(f.techTree.length, 6, `${f.id} must have 6 tech nodes`);

    for (const cat of BUILDING_CATEGORIES) {
      const variants = f.buildingsByCategory[cat.id];
      assert.equal(variants.length, 3, `${f.id} ${cat.id} must have 3 variants`);
      variants.forEach((b, idx) => {
        assert.equal(b.tier, idx + 1);
        assert.equal(b.techReq, idx + 1);
        assert.ok(!seenBuildingIds.has(b.id), `Duplicate building id ${b.id}`);
        assert.ok(!seenBuildingNames.has(b.name), `Duplicate building name ${b.name}`);
        seenBuildingIds.add(b.id);
        seenBuildingNames.add(b.name);
        if (cat.id === 'control') {
          assert.equal(b.controlCost, 0, 'Control buildings must cost 0 control');
          assert.ok(b.controlGain > 0, 'Control buildings must grant control');
        } else {
          assert.ok(b.controlCost >= 1, `${b.id} must consume Control Points`);
        }
      });
    }
  }
  assert.equal(seenBuildingIds.size, 216, 'Expected 216 unique buildings across 8 factions');
  console.log('✓ Verified 8 factions, 9 categories × 3 tiers = 216 unique buildings, units, tech & abilities');
}

function testEconomyStorageControlAndTech() {
  const eng = new GameEngine({ factions: ['swarmers', 'ironclads'], seed: 42 });
  const p0 = eng.players[0];

  // Control Points consumed by buildings AND units
  const initialUsed = p0.controlUsed;
  assert.ok(initialUsed >= 5, 'Starting base + 4 harvesters consume control points');

  // Cannot build Tier 2 building before Tech Research
  const t2Offense = FACTIONS_BY_ID.swarmers.buildingsByCategory.offense[1];
  const failT2 = eng.issueCommand(0, { type: 'build', buildingDefId: t2Offense.id, x: -58, z: -66 });
  assert.equal(failT2.ok, false, 'Tier 2 building should require Tech Research');

  // Storage cap hard enforcement
  eng.addResource(p0, 'metal', 99999);
  assert.equal(p0.resources.metal, p0.storageMax.metal, 'Resources must be capped at StorageMax');

  // Build Control building -> increases controlMax
  const ctrl1 = FACTIONS_BY_ID.swarmers.buildingsByCategory.control[0];
  const prevCtrlMax = p0.controlMax;
  const resCtrl = eng.issueCommand(0, { type: 'build', buildingDefId: ctrl1.id, x: -54, z: -72 });
  assert.equal(resCtrl.ok, true);
  for (let i = 0; i < 200; i++) eng.step(SIM_DT);
  assert.ok(p0.controlMax > prevCtrlMax, 'Completed Control building should increase controlMax');

  // Build Tech Lab T1 -> research unlock_t2 -> unlocks Tier 2 buildings
  const lab1 = FACTIONS_BY_ID.swarmers.buildingsByCategory.tech[0];
  const resLab = eng.issueCommand(0, { type: 'build', buildingDefId: lab1.id, x: -56, z: -60 });
  assert.equal(resLab.ok, true);
  for (let i = 0; i < 200; i++) eng.step(SIM_DT);

  const techRes = eng.issueCommand(0, {
    type: 'research',
    buildingId: resLab.buildingId,
    techId: 'swarmers_unlock_t2'
  });
  assert.equal(techRes.ok, true);
  for (let i = 0; i < 300; i++) eng.step(SIM_DT);
  assert.equal(p0.unlockedTier, 2, 'Completing Tier 2 research unlocks Tier 2 buildings');

  const okT2 = eng.issueCommand(0, { type: 'build', buildingDefId: t2Offense.id, x: -58, z: -66 });
  assert.equal(okT2.ok, true, 'Tier 2 building should now be buildable');

  console.log('✓ Verified 3-resource Storage hard cap, Control Points, and Tech Progression');
}

function testMainBaseVulnerabilityAndBunkerGarrison() {
  const eng = new GameEngine({ factions: ['ironclads', 'phantoms'], seed: 99 });
  eng.players[0].unlockedTier = 2;
  eng.players[0].resources = { metal: 2000, energy: 2000, crystal: 2000 };

  // Build Defense T2 Bunker
  const bunkerDef = FACTIONS_BY_ID.ironclads.buildingsByCategory.defense[1];
  const bRes = eng.issueCommand(0, { type: 'build', buildingDefId: bunkerDef.id, x: -58, z: -60 });
  assert.equal(bRes.ok, true);
  for (let i = 0; i < 350; i++) eng.step(SIM_DT);

  const bunker = eng.buildings.find((b) => b.id === bRes.buildingId);
  assert.ok(bunker && bunker.completed);

  // Spawn an Ironclad scarab and garrison it inside the bunker
  const uDef = getUnitDef('ironclads', 'ir_scarab');
  const u = eng._spawnUnit(0, uDef, -58, -56);
  const gRes = eng.issueCommand(0, { type: 'garrison', unitIds: [u.id], bunkerId: bunker.id });
  assert.equal(gRes.ok, true);
  for (let i = 0; i < 40; i++) eng.step(SIM_DT);
  assert.equal(u.garrisonedIn, bunker.id, 'Unit should be garrisoned inside Bunker');
  assert.equal(bunker.garrisonIds.includes(u.id), true);

  // Unload bunker
  eng.issueCommand(0, { type: 'unloadBunker', bunkerId: bunker.id });
  assert.equal(u.garrisonedIn, null, 'Unit should exit bunker on unload');

  // Destroy Player 0's Main Base -> building construction disabled + countdown triggers defeat
  const mainBase = eng.buildings.find((b) => b.playerId === 0 && b.category === 'base');
  mainBase.hp = -10;
  eng.step(SIM_DT);
  assert.equal(eng.players[0].hasMainBase, false);

  const turretDef = FACTIONS_BY_ID.ironclads.buildingsByCategory.offense[0];
  const blockedBuild = eng.issueCommand(0, { type: 'build', buildingDefId: turretDef.id, x: -55, z: -55 });
  assert.equal(blockedBuild.ok, false, 'Construction must be disabled without Main Base');

  // Step 46 seconds -> defeat
  for (let i = 0; i < 950; i++) eng.step(SIM_DT);
  assert.equal(eng.winner, 1, 'Losing Main Base and letting countdown expire must defeat player');

  console.log('✓ Verified Bunker garrison/unload and Main Base destruction penalty/defeat');
}

function testFactionSignatureMechanics() {
  // 1. Sub-Terran burrow bypass & unburrow shockwave
  // 2. Phantom cloak & detector reveal
  const eng = new GameEngine({ factions: ['subterrans', 'phantoms'], seed: 11 });
  const mole = eng._spawnUnit(0, getUnitDef('subterrans', 'su_mole'), 0, 0);
  const stalker = eng._spawnUnit(1, getUnitDef('phantoms', 'ph_stalker'), 4, 0);
  eng.issueCommand(0, { type: 'toggleBurrow', unitIds: [mole.id] });
  assert.equal(mole.burrowed, true);
  assert.equal(stalker.cloaked, true);
  assert.equal(eng._isDetectedByPlayer(stalker, 0), false, 'Cloaked Phantom should be hidden without detector');

  // Unburrow mole -> seismic shockwave hits nearby stalker
  const hpBefore = stalker.hp;
  eng.issueCommand(0, { type: 'toggleBurrow', unitIds: [mole.id] });
  assert.equal(mole.burrowed, false);
  assert.ok(stalker.hp < hpBefore, 'Unburrowing must trigger seismic shockwave damage');

  // 3. Parasite hijack & Junk-Weaver acid cloud + wreck scavenging
  const eng2 = new GameEngine({ factions: ['parasites', 'junkweavers'], seed: 22 });
  const hijacker = eng2._spawnUnit(0, getUnitDef('parasites', 'pa_hijacker'), 0, 0);
  const roach = eng2._spawnUnit(1, getUnitDef('junkweavers', 'ju_roach'), 5, 0);
  eng2.issueCommand(0, { type: 'hijack', unitIds: [hijacker.id], targetId: roach.id });
  for (let i = 0; i < 20; i++) eng2.step(SIM_DT);
  assert.equal(roach.playerId, 0, 'Parasite hijacker must convert enemy unit');

  // Kill a Junk-Weaver unit -> drops wreckage AND spawns Acid Cloud
  const roach2 = eng2._spawnUnit(1, getUnitDef('junkweavers', 'ju_roach'), 12, 0);
  roach2.hp = -5;
  eng2.step(SIM_DT);
  assert.ok(eng2.wreckages.length >= 1, 'Dead combat unit must drop wreckage');
  assert.ok(eng2.hazards.some((h) => h.kind === 'acid'), 'Dead Junk-Weaver must spawn Acid Cloud');

  // Junk-Weaver scavenge wreckage
  const scav = eng2._spawnUnit(1, getUnitDef('junkweavers', 'ju_harvester'), 12, 2);
  const metalBefore = eng2.players[1].resources.metal;
  eng2.issueCommand(1, { type: 'scavenge', unitIds: [scav.id] });
  for (let i = 0; i < 40; i++) eng2.step(SIM_DT);
  assert.ok(eng2.players[1].resources.metal > metalBefore, 'Scavenging wreck must award Scrap Alloy');

  console.log('✓ Verified signature mechanics across Sub-Terrans, Phantoms, Parasites, and Junk-Weavers');
}

function testAISkirmishesAllDifficulties() {
  assert.equal(DIFFICULTIES.megagenius?.name, 'מגה גאון', 'Expected megagenius tier name');
  assert.equal(DIFFICULTIES.megagenius?.iq, 280, 'Expected megagenius IQ 280');
  assert.equal(DIFFICULTIES.legendary?.name, 'גאון אסטרטגי אגדי', 'Expected legendary tier name');
  assert.equal(DIFFICULTIES.legendary?.iq, 350, 'Expected legendary IQ 350');

  // Verify every difficulty uses lean non-spam caps
  for (const d of Object.values(DIFFICULTIES)) {
    assert.ok(d.targetBases <= 3, `${d.id} must have targetBases <= 3`);
    assert.ok(d.targetFactories <= 3, `${d.id} must have targetFactories <= 3`);
    assert.ok(d.resourceMultiplier <= 1.5, `${d.id} must have resourceMultiplier <= 1.5`);
  }

  // Verify all 8 factions have strictly distinct, unique techniques
  const docIds = new Set();
  const docNames = new Set();
  for (const f of FACTION_LIST) {
    const doc = FACTION_DOCTRINES[f.id];
    assert.ok(doc, `Faction ${f.id} must have a dedicated entry in FACTION_DOCTRINES`);
    docIds.add(doc.id);
    docNames.add(doc.name);
  }
  assert.equal(docIds.size, 8, 'All 8 factions must have strictly unique doctrine ids');
  assert.equal(docNames.size, 8, 'All 8 factions must have strictly unique doctrine names');

  const pairs = [
    ['swarmers', 'ironclads', 'beginner'],
    ['phantoms', 'skypiercers', 'easy'],
    ['subterrans', 'parasites', 'normal'],
    ['biolumes', 'junkweavers', 'hard'],
    ['ironclads', 'skypiercers', 'brutal'],
    ['phantoms', 'biolumes', 'megagenius'],
    ['swarmers', 'subterrans', 'legendary']
  ];
  for (const [f0, f1, diff] of pairs) {
    const eng = new GameEngine({ factions: [f0, f1], seed: 777 });
    const ai0 = new AIController(eng, 0, diff);
    const ai1 = new AIController(eng, 1, diff);
    for (let i = 0; i < 400; i++) {
      eng.step(SIM_DT);
      ai0.update(SIM_DT);
      ai1.update(SIM_DT);
    }
    assert.ok(eng.players[0].stats.buildingsBuilt >= 2, `${f0} AI (${diff}) should construct buildings`);
    assert.ok(eng.players[1].stats.buildingsBuilt >= 2, `${f1} AI (${diff}) should construct buildings`);
    if (diff === 'beginner') {
      assert.equal(eng.players[0].unlockedTier, 1, 'Beginner AI (IQ 70) must stay at Tier 1');
      assert.equal(eng.players[1].unlockedTier, 1, 'Beginner AI (IQ 70) must stay at Tier 1');
    }
  }

  // Quantitative check: Brutal (IQ 220) expands with a distant 2nd Main Base & builds a stronger army than Beginner (IQ 75)
  const cmpEng = new GameEngine({ factions: ['swarmers', 'swarmers'], seed: 888, resourceMultipliers: [DIFFICULTIES.beginner.resourceMultiplier, DIFFICULTIES.brutal.resourceMultiplier] });
  const begAI = new AIController(cmpEng, 0, 'beginner');
  const bruAI = new AIController(cmpEng, 1, 'brutal');
  for (let i = 0; i < 1400; i++) {
    cmpEng.step(SIM_DT);
    begAI.update(SIM_DT);
    bruAI.update(SIM_DT);
  }
  const bruSpawn = cmpEng.map.spawns[1];
  const bruBases = cmpEng.buildings.filter((b) => b.playerId === 1 && b.category === 'base');
  const hasDistantExpansion = bruBases.some((b) => Math.hypot(b.x - bruSpawn.x, b.z - bruSpawn.z) > 35);
  assert.ok(hasDistantExpansion, 'Brutal AI must construct a distant expansion Main Base (>35 units from spawn)');
  assert.ok(cmpEng.players[1].stats.unitsBuilt > cmpEng.players[0].stats.unitsBuilt, 'Brutal AI must train more units than Beginner AI');
  assert.ok(cmpEng.players[1].stats.buildingsBuilt > cmpEng.players[0].stats.buildingsBuilt, 'Brutal AI must expand more buildings than Beginner AI');

  // Quantitative check: Legendary Strategic Genius (IQ 350) outperforms Normal (IQ 135) in tech, economy, and strategic expansion without spam
  const legEng = new GameEngine({
    factions: ['ironclads', 'ironclads'],
    seed: 999,
    resourceMultipliers: [DIFFICULTIES.normal.resourceMultiplier, DIFFICULTIES.legendary.resourceMultiplier]
  });
  const normAI = new AIController(legEng, 0, 'normal');
  const legAI = new AIController(legEng, 1, 'legendary');
  for (let i = 0; i < 2000; i++) {
    legEng.step(SIM_DT);
    normAI.update(SIM_DT);
    legAI.update(SIM_DT);
  }
  const legSpawn = legEng.map.spawns[1];
  const legBases = legEng.buildings.filter((b) => b.playerId === 1 && b.category === 'base');
  const legHasDistantExpansion = legBases.some((b) => Math.hypot(b.x - legSpawn.x, b.z - legSpawn.z) > 35);
  assert.ok(legHasDistantExpansion, 'Legendary AI must construct a distant expansion Main Base (>35 units from spawn)');
  assert.ok(legEng.players[1].stats.resourcesHarvested > legEng.players[0].stats.resourcesHarvested, 'Legendary AI must harvest more resources than Normal AI');
  assert.ok(legEng.players[1].unlockedTier >= legEng.players[0].unlockedTier, 'Legendary AI must match or exceed Normal AI tech tier');
  assert.ok(Object.keys(legEng.players[1].researchedTechs).length >= Object.keys(legEng.players[0].researchedTechs).length, 'Legendary AI must research at least as many techs as Normal AI');

  console.log('✓ Verified 8 unique faction doctrines and 7 technique-scaled Bot IQ tiers (Beginner → Legendary Strategic Genius)');
}

async function testWebSocketMultiplayer() {
  const srv = createServer(0);
  const port = await srv.start();
  const url = `ws://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve) => {
      const ws = new WebSocket(url);
      ws.msgs = [];
      ws.on('message', (data) => ws.msgs.push(JSON.parse(data.toString())));
      ws.on('open', () => resolve(ws));
    });

  const c1 = await connectClient();
  const c2 = await connectClient();

  c1.send(JSON.stringify({ type: 'find_match', name: 'P1', factionId: 'swarmers' }));
  c2.send(JSON.stringify({ type: 'find_match', name: 'P2', factionId: 'biolumes' }));

  // Wait for match_start and initial state snapshots
  await new Promise((r) => setTimeout(r, 450));

  const start1 = c1.msgs.find((m) => m.type === 'match_start');
  const start2 = c2.msgs.find((m) => m.type === 'match_start');
  assert.ok(start1 && start2, 'Both PvP clients should receive match_start');
  assert.notEqual(start1.playerId, start2.playerId);

  const state1 = c1.msgs.find((m) => m.type === 'state');
  assert.ok(state1.snapshot.buildings.length === 1, 'Fog of War should hide opponent starting base');

  c1.close();
  c2.close();
  await srv.close();
  console.log('✓ Verified live WebSocket PvP matchmaking, match sync, and Fog-of-War snapshot filtering');
}

async function main() {
  testFactionsAnd27Buildings();
  testEconomyStorageControlAndTech();
  testMainBaseVulnerabilityAndBunkerGarrison();
  testFactionSignatureMechanics();
  testAISkirmishesAllDifficulties();
  await testWebSocketMultiplayer();
  console.log('\nALL VERIFICATION CHECKS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
