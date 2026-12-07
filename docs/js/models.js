import * as THREE from 'three';

const geomCache = new Map();
function box(w, h, d) {
  const k = `b_${w}_${h}_${d}`;
  if (!geomCache.has(k)) geomCache.set(k, new THREE.BoxGeometry(w, h, d));
  return geomCache.get(k);
}
function cyl(rt, rb, h, seg = 8) {
  const k = `c_${rt}_${rb}_${h}_${seg}`;
  if (!geomCache.has(k)) geomCache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
  return geomCache.get(k);
}
function sph(r, w = 8, h = 6) {
  const k = `s_${r}_${w}_${h}`;
  if (!geomCache.has(k)) geomCache.set(k, new THREE.SphereGeometry(r, w, h));
  return geomCache.get(k);
}
function cone(r, h, seg = 6) {
  const k = `cn_${r}_${h}_${seg}`;
  if (!geomCache.has(k)) geomCache.set(k, new THREE.ConeGeometry(r, h, seg));
  return geomCache.get(k);
}

function makeMat(color, metalness = 0.65, roughness = 0.35, emissive = null, emissiveIntensity = 0.6, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: emissive ?? 0x000000,
    emissiveIntensity: emissive ? emissiveIntensity : 0,
    transparent: opacity < 1,
    opacity
  });
}

export function createResourceMesh(type) {
  const group = new THREE.Group();
  if (type === 'metal') {
    const m1 = makeMat(0xb87333, 0.85, 0.28, 0x4a2c08, 0.3);
    const m2 = makeMat(0x88929e, 0.9, 0.25);
    const base = new THREE.Mesh(cyl(2.0, 2.5, 0.7, 7), m2);
    base.position.y = 0.35;
    group.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const chunk = new THREE.Mesh(box(1.1, 1.5 + (i % 2) * 0.7, 0.9), i % 2 === 0 ? m1 : m2);
      chunk.position.set(Math.cos(a) * 0.9, 1.0, Math.sin(a) * 0.9);
      chunk.rotation.set(0.3 * i, a, 0.25);
      chunk.castShadow = true;
      group.add(chunk);
    }
  } else if (type === 'energy') {
    const mRing = makeMat(0x1e293b, 0.8, 0.3);
    const mCore = makeMat(0x38d9f5, 0.2, 0.1, 0x00e5ff, 1.4);
    const ring = new THREE.Mesh(cyl(2.1, 2.5, 0.6, 10), mRing);
    ring.position.y = 0.3;
    group.add(ring);
    const core = new THREE.Mesh(cyl(0.85, 1.15, 2.2, 8), mCore);
    core.position.y = 1.25;
    core.name = 'spinCore';
    group.add(core);
    const halo = new THREE.Mesh(cyl(1.6, 1.6, 0.16, 12), mCore);
    halo.position.y = 2.0;
    group.add(halo);
  } else {
    // Bio-Quartz crystal cluster
    const mBase = makeMat(0x2a1b3d, 0.5, 0.5);
    const mCrys = makeMat(0xe056fd, 0.2, 0.1, 0xd946ef, 1.2);
    const base = new THREE.Mesh(cyl(1.8, 2.3, 0.5, 6), mBase);
    base.position.y = 0.25;
    group.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const h = i === 0 ? 3.2 : 2.1;
      const spire = new THREE.Mesh(cone(0.45, h, 5), mCrys);
      spire.position.set(i === 0 ? 0 : Math.cos(a) * 0.85, h * 0.5 + 0.3, i === 0 ? 0 : Math.sin(a) * 0.85);
      if (i > 0) spire.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      spire.castShadow = true;
      group.add(spire);
    }
  }
  return group;
}

export function createTerrainGroup(mapData) {
  const group = new THREE.Group();

  // Base battlefield floor plane with subtle grid shader feel
  const floorGeo = new THREE.PlaneGeometry(mapData.size, mapData.size, 48, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const pos = floorGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d0 = Math.hypot(x + 70, z + 70);
    const d1 = Math.hypot(x - 70, z - 70);
    const dc = Math.hypot(x, z);
    let y = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.22;
    if (d0 < 24 || d1 < 24) y += 0.9;
    if (dc < 18) y += 0.5;
    pos.setY(i, y);
  }
  floorGeo.computeVertexNormals();

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x161d29,
    metalness: 0.35,
    roughness: 0.82
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle metallic grid lines
  const grid = new THREE.GridHelper(mapData.size, 40, 0x26354a, 0x1d2838);
  grid.position.y = 0.06;
  group.add(grid);

  // Canyon ridge obstacles
  const rockMat = makeMat(0x28313f, 0.45, 0.72);
  const trimMat = makeMat(0x3b485c, 0.7, 0.4, 0x0ea5e9, 0.22);
  for (const obs of mapData.obstacles) {
    const og = new THREE.Group();
    og.position.set(obs.x, 0, obs.z);
    const main = new THREE.Mesh(cyl(obs.radius * 0.75, obs.radius, obs.height, 7), rockMat);
    main.position.y = obs.height * 0.5;
    main.castShadow = true;
    main.receiveShadow = true;
    og.add(main);

    const cap = new THREE.Mesh(cyl(obs.radius * 0.52, obs.radius * 0.75, obs.height * 0.25, 7), trimMat);
    cap.position.y = obs.height + obs.height * 0.12;
    og.add(cap);
    group.add(og);
  }

  return group;
}

export function createUnitMesh(unitDef, faction, teamColorHex) {
  const group = new THREE.Group();
  const scale = unitDef.role === 'apex' ? 1.55 : unitDef.role === 'siege' ? 1.28 : unitDef.role === 'harvester' ? 0.92 : 1.0;

  const pMat = makeMat(faction.palette.primary, 0.72, 0.32);
  const sMat = makeMat(faction.palette.secondary, 0.8, 0.4);
  const aMat = makeMat(faction.palette.accent, 0.5, 0.25, faction.palette.emissive, 0.9);
  const teamMat = makeMat(teamColorHex, 0.4, 0.3, teamColorHex, 0.8);
  const wingMat = new THREE.MeshStandardMaterial({
    color: faction.palette.emissive,
    emissive: faction.palette.emissive,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide
  });

  const body = new THREE.Group();
  body.name = 'body';

  const rig = unitDef.rig || 'ant';
  // Articulated robotic insect silhouettes per rig
  if (rig === 'beetle' || rig === 'roach') {
    const carapace = new THREE.Mesh(sph(0.85, 8, 6), pMat);
    carapace.scale.set(1.05, 0.65, 1.35);
    carapace.position.set(0, 0.75, -0.1);
    body.add(carapace);

    const head = new THREE.Mesh(box(0.75, 0.45, 0.65), sMat);
    head.position.set(0, 0.65, 0.95);
    body.add(head);

    // Pincers / horns / bulldozer blade
    const p1 = new THREE.Mesh(box(0.18, 0.22, 0.75), aMat);
    p1.position.set(-0.32, 0.6, 1.45);
    p1.rotation.y = 0.25;
    const p2 = p1.clone();
    p2.position.x = 0.32;
    p2.rotation.y = -0.25;
    body.add(p1, p2);

    if (rig === 'roach') {
      // Leaking green hazard tank on back
      const tank = new THREE.Mesh(cyl(0.28, 0.28, 0.85, 8), aMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, 1.15, -0.3);
      body.add(tank);
    }
  } else if (rig === 'mantis' || rig === 'spider') {
    const thorax = new THREE.Mesh(box(0.55, 0.45, 1.0), pMat);
    thorax.position.set(0, 0.85, 0);
    body.add(thorax);

    const abd = new THREE.Mesh(cone(0.42, 1.1, 6), sMat);
    abd.rotation.x = -Math.PI / 2.2;
    abd.position.set(0, 0.95, -0.9);
    body.add(abd);

    const head = new THREE.Mesh(cone(0.35, 0.55, 4), aMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 1.05, 0.72);
    body.add(head);

    if (rig === 'mantis') {
      // Scythe blade arms
      for (const side of [-1, 1]) {
        const scythe = new THREE.Mesh(box(0.12, 0.85, 0.35), aMat);
        scythe.position.set(side * 0.52, 0.95, 0.75);
        scythe.rotation.x = 0.6;
        body.add(scythe);
      }
    }
  } else if (rig === 'wasp' || rig === 'dragonfly' || rig === 'mosquito' || rig === 'butterfly' || rig === 'firefly' || rig === 'fly') {
    const isLong = rig === 'dragonfly' || rig === 'mosquito';
    const fuselage = new THREE.Mesh(cyl(0.26, 0.36, isLong ? 1.9 : 1.3, 7), pMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 0.85, 0);
    body.add(fuselage);

    const head = new THREE.Mesh(sph(0.32, 7, 6), sMat);
    head.position.set(0, 0.9, isLong ? 0.95 : 0.7);
    body.add(head);

    const stinger = new THREE.Mesh(cone(0.16, 0.75, 5), aMat);
    stinger.rotation.x = rig === 'mosquito' ? Math.PI / 2 : -Math.PI / 2;
    stinger.position.set(0, 0.82, rig === 'mosquito' ? 1.35 : -0.95);
    body.add(stinger);

    // Spinning / flapping wings
    const wingSpan = rig === 'butterfly' ? 1.65 : isLong ? 1.55 : 1.15;
    const wingDepth = rig === 'butterfly' ? 1.15 : 0.42;
    const wL = new THREE.Mesh(box(wingSpan, 0.05, wingDepth), wingMat);
    wL.position.set(-wingSpan * 0.55, 1.12, 0.1);
    wL.name = 'wingL';
    const wR = new THREE.Mesh(box(wingSpan, 0.05, wingDepth), wingMat);
    wR.position.set(wingSpan * 0.55, 1.12, 0.1);
    wR.name = 'wingR';
    body.add(wL, wR);
  } else if (rig === 'worm' || rig === 'centipede') {
    const segs = rig === 'centipede' ? 4 : 3;
    for (let s = 0; s < segs; s++) {
      const seg = new THREE.Mesh(cyl(0.45 - s * 0.05, 0.48 - s * 0.05, 0.65, 8), s % 2 === 0 ? pMat : sMat);
      seg.rotation.x = Math.PI / 2;
      seg.position.set(0, 0.55, 0.65 - s * 0.68);
      body.add(seg);
    }
    // Front rotary drill
    const drill = new THREE.Mesh(cone(0.42, 0.95, 7), aMat);
    drill.rotation.x = Math.PI / 2;
    drill.position.set(0, 0.55, 1.35);
    drill.name = 'drill';
    body.add(drill);
  } else {
    // Default Ant / Tick rig
    const thorax = new THREE.Mesh(box(0.58, 0.45, 0.85), pMat);
    thorax.position.set(0, 0.65, 0.1);
    body.add(thorax);

    const abdomen = new THREE.Mesh(sph(0.48, 7, 6), sMat);
    abdomen.scale.set(0.95, 0.85, 1.25);
    abdomen.position.set(0, 0.72, -0.75);
    body.add(abdomen);

    const head = new THREE.Mesh(box(0.48, 0.4, 0.48), pMat);
    head.position.set(0, 0.72, 0.75);
    body.add(head);

    const visor = new THREE.Mesh(box(0.4, 0.14, 0.14), aMat);
    visor.position.set(0, 0.78, 1.0);
    body.add(visor);
  }

  // Team crest beacon on thorax
  const crest = new THREE.Mesh(box(0.34, 0.16, 0.34), teamMat);
  crest.position.set(0, 1.22, 0.05);
  body.add(crest);

  // Articulated legs for ground rigs
  if (!unitDef.isAir) {
    const legCount = rig === 'spider' ? 4 : 3;
    for (let i = 0; i < legCount; i++) {
      const zOff = (i - (legCount - 1) / 2) * 0.55;
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(box(0.65, 0.12, 0.12), sMat);
        leg.position.set(side * 0.65, 0.35, zOff);
        leg.rotation.z = side * -0.45;
        leg.name = `leg_${side}_${i}`;
        body.add(leg);
      }
    }
  }

  body.scale.setScalar(scale);
  group.add(body);

  // Selection ring under unit
  const ringGeo = new THREE.RingGeometry(1.15 * scale, 1.45 * scale, 20);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const selRing = new THREE.Mesh(ringGeo, ringMat);
  selRing.position.y = 0.08;
  selRing.visible = false;
  selRing.name = 'selRing';
  group.add(selRing);

  return group;
}

export function createBuildingMesh(def, faction, teamColorHex) {
  const group = new THREE.Group();
  const pMat = makeMat(faction.palette.primary, 0.72, 0.34);
  const sMat = makeMat(faction.palette.secondary, 0.82, 0.42);
  const aMat = makeMat(faction.palette.accent, 0.45, 0.25, faction.palette.emissive, 0.95);
  const teamMat = makeMat(teamColorHex, 0.45, 0.3, teamColorHex, 0.85);

  const r = def.radius;
  const tier = def.tier;
  const cat = def.category;
  const struct = new THREE.Group();
  struct.name = 'struct';

  // Faction-styled foundation plinth
  const sides =
    faction.architectureStyle === 'web_spire' ? 6 :
    faction.architectureStyle === 'prism_tower' ? 8 :
    faction.architectureStyle === 'armored_bunker' ? 4 :
    faction.architectureStyle === 'modular_hive' ? 6 : 8;

  const basePad = new THREE.Mesh(cyl(r * 0.92, r * 1.05, 0.65, sides), sMat);
  basePad.position.y = 0.32;
  basePad.receiveShadow = true;
  basePad.castShadow = true;
  struct.add(basePad);

  // Team emblem collar
  const collar = new THREE.Mesh(cyl(r * 0.84, r * 0.88, 0.22, sides), teamMat);
  collar.position.y = 0.72;
  struct.add(collar);

  // Category-specific & tier-scaled architectural silhouette
  if (cat === 'base') {
    const coreH = 2.6 + tier * 1.3;
    const body = new THREE.Mesh(cyl(r * 0.52, r * 0.72, coreH, sides), pMat);
    body.position.y = 0.8 + coreH * 0.5;
    body.castShadow = true;
    struct.add(body);

    const crown = new THREE.Mesh(cyl(r * 0.25, r * 0.48, 1.1, sides), aMat);
    crown.position.y = 0.8 + coreH + 0.55;
    crown.name = 'spinTop';
    struct.add(crown);

    for (let i = 0; i < 3 + tier; i++) {
      const ang = (i / (3 + tier)) * Math.PI * 2;
      const fin = new THREE.Mesh(box(0.65, coreH * 0.75, 1.1), sMat);
      fin.position.set(Math.cos(ang) * r * 0.66, 0.8 + coreH * 0.38, Math.sin(ang) * r * 0.66);
      fin.rotation.y = -ang;
      struct.add(fin);
    }
  } else if (cat === 'offense') {
    const ped = new THREE.Mesh(cyl(r * 0.5, r * 0.68, 1.5 + tier * 0.4, sides), pMat);
    ped.position.y = 1.4;
    struct.add(ped);

    const turret = new THREE.Group();
    turret.position.y = 2.2 + tier * 0.4;
    turret.name = 'turretHead';
    const head = new THREE.Mesh(box(1.4, 0.9, 1.5), sMat);
    turret.add(head);

    const barrels = tier;
    for (let b = 0; b < barrels; b++) {
      const offset = (b - (barrels - 1) / 2) * 0.45;
      const barrel = new THREE.Mesh(cyl(0.14, 0.16, 1.9 + tier * 0.3, 6), aMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(offset, 0.05, 1.15);
      turret.add(barrel);
    }
    struct.add(turret);
  } else if (cat === 'production') {
    const bay = new THREE.Mesh(box(r * 1.45, 1.8 + tier * 0.65, r * 1.35), pMat);
    bay.position.y = 1.5 + tier * 0.3;
    bay.castShadow = true;
    struct.add(bay);

    const gate = new THREE.Mesh(box(r * 0.7, 1.2 + tier * 0.25, 0.4), aMat);
    gate.position.set(0, 1.2, r * 0.68);
    struct.add(gate);

    for (let s = 0; s < tier; s++) {
      const gantry = new THREE.Mesh(box(0.45, 1.2, r * 1.45), sMat);
      gantry.position.set((s - (tier - 1) / 2) * 1.1, 2.7 + tier * 0.55, 0);
      struct.add(gantry);
    }
  } else if (cat === 'tech') {
    const lab = new THREE.Mesh(cyl(r * 0.58, r * 0.72, 1.8 + tier * 0.5, sides), pMat);
    lab.position.y = 1.6;
    struct.add(lab);

    const dish = new THREE.Mesh(sph(0.75 + tier * 0.2, 8, 6), aMat);
    dish.position.y = 2.8 + tier * 0.55;
    dish.name = 'spinTop';
    struct.add(dish);
  } else if (cat === 'control') {
    const tower = new THREE.Mesh(cone(r * 0.55, 3.2 + tier * 1.3, sides), pMat);
    tower.position.y = 2.2 + tier * 0.6;
    struct.add(tower);

    const ring = new THREE.Mesh(cyl(r * 0.7, r * 0.7, 0.25, 12), aMat);
    ring.position.y = 2.8 + tier * 0.9;
    ring.name = 'spinTop';
    struct.add(ring);
  } else if (cat === 'storage') {
    const count = tier + 1;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = count === 2 ? 0.65 : 0.8;
      const silo = new THREE.Mesh(cyl(0.65, 0.7, 1.9 + tier * 0.45, 8), i % 2 === 0 ? pMat : aMat);
      silo.position.set(Math.cos(ang) * dist, 1.6 + tier * 0.2, Math.sin(ang) * dist);
      struct.add(silo);
    }
  } else if (cat === 'defense') {
    const wallH = tier === 1 ? 2.0 : tier === 2 ? 2.4 : 3.1;
    const bunker = new THREE.Mesh(box(r * 1.5, wallH, r * 1.5), pMat);
    bunker.position.y = wallH * 0.5 + 0.6;
    bunker.castShadow = true;
    struct.add(bunker);

    if (tier >= 2) {
      const slit = new THREE.Mesh(box(r * 1.56, 0.35, r * 1.56), aMat);
      slit.position.y = wallH * 0.72 + 0.6;
      struct.add(slit);
    }
    if (tier === 3) {
      const dome = new THREE.Mesh(sph(r * 0.65, 8, 6), aMat);
      dome.position.y = wallH + 0.75;
      struct.add(dome);
    }
  } else if (cat === 'support') {
    const hub = new THREE.Mesh(cyl(r * 0.65, r * 0.78, 1.4, sides), pMat);
    hub.position.y = 1.3;
    struct.add(hub);
    const beacon = new THREE.Mesh(cyl(0.32, 0.45, 2.2 + tier * 0.8, 8), aMat);
    beacon.position.y = 2.4 + tier * 0.4;
    beacon.name = 'spinTop';
    struct.add(beacon);
  } else if (cat === 'ability') {
    const ped = new THREE.Mesh(cyl(r * 0.65, r * 0.8, 1.8 + tier * 0.5, sides), sMat);
    ped.position.y = 1.6;
    struct.add(ped);
    const spire = new THREE.Mesh(cone(0.55 + tier * 0.12, 2.8 + tier * 1.0, 6), aMat);
    spire.position.y = 3.5 + tier * 0.7;
    spire.name = 'spinTop';
    struct.add(spire);
  }

  group.add(struct);

  // Selection ring
  const ringGeo = new THREE.RingGeometry(r * 1.08, r * 1.28, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const selRing = new THREE.Mesh(ringGeo, ringMat);
  selRing.position.y = 0.09;
  selRing.visible = false;
  selRing.name = 'selRing';
  group.add(selRing);

  return group;
}

export function animateUnitMesh(mesh, unit, time) {
  const body = mesh.getObjectByName('body');
  if (!body) return;

  // Height for air / burrowed / ground
  let targetY = unit.isAir ? 5.2 + Math.sin(time * 4 + unit.x) * 0.35 : 0;
  if (unit.burrowed) targetY = -1.15;
  mesh.position.y += (targetY - mesh.position.y) * 0.22;

  // Cloak translucency
  const alpha = unit.cloaked ? 0.32 : 1.0;
  body.traverse((child) => {
    if (child.isMesh && child.material && child.name !== 'wingL' && child.name !== 'wingR') {
      child.material.transparent = alpha < 1;
      child.material.opacity = alpha;
    }
  });

  // Wing flap / Drill spin / Leg scuttle
  const wL = body.getObjectByName('wingL');
  const wR = body.getObjectByName('wingR');
  if (wL && wR) {
    const flap = Math.sin(time * 28 + unit.x) * 0.42;
    wL.rotation.z = flap;
    wR.rotation.z = -flap;
  }

  const drill = body.getObjectByName('drill');
  if (drill) {
    drill.rotation.y += 0.25;
  }

  const moving = unit.state === 'move' || unit.state === 'attackMove' || unit.state === 'gathering' || unit.state === 'returning';
  if (moving && !unit.isAir) {
    body.traverse((child) => {
      if (child.name?.startsWith('leg_')) {
        const idx = Number(child.name.slice(-1)) || 0;
        child.rotation.y = Math.sin(time * 18 + idx * 1.8) * 0.32;
      }
    });
  }
}

export function animateBuildingMesh(mesh, b, time) {
  const struct = mesh.getObjectByName('struct');
  if (!struct) return;
  const scaleY = b.completed ? 1.0 : Math.max(0.18, b.buildProgress);
  struct.scale.y = scaleY;

  const spin = struct.getObjectByName('spinTop');
  if (spin && b.completed && b.empTimer <= 0) {
    spin.rotation.y = time * 1.4;
  }
  const turret = struct.getObjectByName('turretHead');
  if (turret && b.completed && b.empTimer <= 0) {
    turret.rotation.y = Math.sin(time * 0.8 + b.x) * 0.4;
  }
}
