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

let cachedGroundTex = null;
function getGroundTextures() {
  if (cachedGroundTex) return cachedGroundTex;

  const size = 512;
  const albCanvas = document.createElement('canvas');
  albCanvas.width = size;
  albCanvas.height = size;
  const actx = albCanvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const ectx = emCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  actx.fillStyle = '#0f1726';
  actx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle brushed metal micro-noise
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const v = 18 + (i % 14);
    actx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 20})`;
    actx.fillRect(x, y, 6, 2);
  }

  // Tiled futuristic hexagonal plating
  const r = 48;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  const drawHex = (ctx, cx, cy, rad) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const hx = cx + Math.cos(a) * rad;
      const hy = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  };

  for (let col = -1; col < 10; col++) {
    for (let row = -1; row < 10; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);

      // Plate bevel in bump
      drawHex(bctx, cx, cy, r - 3);
      bctx.fillStyle = '#a8a8a8';
      bctx.fill();
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 3;
      bctx.stroke();

      // Albedo plate
      drawHex(actx, cx, cy, r - 2);
      actx.fillStyle = (col + row) % 3 === 0 ? '#1c2c46' : '#162238';
      actx.fill();
      actx.strokeStyle = '#2d4a70';
      actx.lineWidth = 2;
      actx.stroke();

      // Glowing neon circuit seams on select hexes
      if ((col + row * 2) % 4 === 0) {
        drawHex(ectx, cx, cy, r - 2);
        ectx.strokeStyle = '#0ea5e9';
        ectx.lineWidth = 2;
        ectx.stroke();
      }
    }
  }

  const wrap = (c, isSrgb = false) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  cachedGroundTex = {
    map: wrap(albCanvas, true),
    emissiveMap: wrap(emCanvas, true),
    bumpMap: wrap(bumpCanvas, false)
  };
  return cachedGroundTex;
}

let cachedArmorTex = null;
function getArmorTexture() {
  if (cachedArmorTex) return cachedArmorTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8d2de';
  ctx.fillRect(0, 0, size, size);

  // Panel lines and rivets
  ctx.strokeStyle = '#6c7988';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * 64;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.fillStyle = '#edf2f7';
  for (let x = 16; x < size; x += 64) {
    for (let y = 16; y < size; y += 64) {
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + 32, y + 32, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedArmorTex = tex;
  return tex;
}

function makeMat(color, metalness = 0.78, roughness = 0.28, emissive = null, emissiveIntensity = 1.1, opacity = 1, useArmor = false) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    bumpMap: useArmor ? getArmorTexture() : null,
    bumpScale: useArmor ? 0.04 : 0,
    emissive: emissive ?? 0x000000,
    emissiveIntensity: emissive ? emissiveIntensity : 0,
    transparent: opacity < 1,
    opacity
  });
}

export function createResourceMesh(type) {
  const group = new THREE.Group();
  if (type === 'metal') {
    const m1 = makeMat(0xc8843c, 0.9, 0.24, 0xf59e0b, 0.35, 1, true);
    const m2 = makeMat(0x64748b, 0.92, 0.22, null, 0, 1, true);
    const mVein = makeMat(0xffb703, 0.3, 0.2, 0xff9f1c, 0.75);
    const base = new THREE.Mesh(cyl(2.1, 2.6, 0.65, 6), m2);
    base.position.y = 0.32;
    group.add(base);
    const ring = new THREE.Mesh(cyl(2.15, 2.15, 0.12, 6), mVein);
    ring.position.y = 0.65;
    group.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const chunk = new THREE.Mesh(box(1.05, 1.6 + (i % 2) * 0.7, 0.85), i % 2 === 0 ? m1 : m2);
      chunk.position.set(Math.cos(a) * 0.88, 1.05, Math.sin(a) * 0.88);
      chunk.rotation.set(0.28 * i, a, 0.22);
      chunk.castShadow = true;
      group.add(chunk);
    }
  } else if (type === 'energy') {
    const mRing = makeMat(0x162235, 0.75, 0.35, null, 0, 1, true);
    const mCore = makeMat(0x22d3ee, 0.25, 0.2, 0x06b6d4, 0.8);
    const base = new THREE.Mesh(cyl(2.1, 2.55, 0.55, 10), mRing);
    base.position.y = 0.28;
    group.add(base);
    const core = new THREE.Mesh(cyl(0.8, 1.1, 2.35, 10), mCore);
    core.position.y = 1.3;
    core.name = 'spinCore';
    group.add(core);
    const halo1 = new THREE.Mesh(cyl(1.65, 1.65, 0.16, 16), mCore);
    halo1.position.y = 2.05;
    group.add(halo1);
    const halo2 = new THREE.Mesh(cyl(1.3, 1.3, 0.12, 16), mCore);
    halo2.position.y = 1.1;
    group.add(halo2);
    const light = new THREE.PointLight(0x22d3ee, 1.1, 13, 1.8);
    light.position.y = 2.2;
    group.add(light);
  } else {
    // Bio-Quartz crystal cluster
    const mBase = makeMat(0x231638, 0.65, 0.4, null, 0, 1, true);
    const mCrys = makeMat(0xd946ef, 0.25, 0.2, 0xc026d3, 0.8);
    const base = new THREE.Mesh(cyl(1.85, 2.35, 0.5, 6), mBase);
    base.position.y = 0.25;
    group.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const h = i === 0 ? 3.5 : 2.2;
      const spire = new THREE.Mesh(cone(0.42, h, 5), mCrys);
      spire.position.set(i === 0 ? 0 : Math.cos(a) * 0.9, h * 0.5 + 0.35, i === 0 ? 0 : Math.sin(a) * 0.9);
      if (i > 0) spire.rotation.set(Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36);
      spire.castShadow = true;
      group.add(spire);
    }
    const light = new THREE.PointLight(0xd946ef, 1.1, 13, 1.8);
    light.position.y = 2.4;
    group.add(light);
  }
  return group;
}

export function createTerrainGroup(mapData) {
  const group = new THREE.Group();
  const tex = getGroundTextures();

  // Base battlefield floor plane with futuristic PBR hex-circuit texture
  const floorGeo = new THREE.PlaneGeometry(mapData.size, mapData.size, 56, 56);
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
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.25,
    emissiveMap: tex.emissiveMap,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.28,
    metalness: 0.28,
    roughness: 0.62
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle holographic grid lines
  const grid = new THREE.GridHelper(mapData.size, 40, 0x224b75, 0x162940);
  grid.position.y = 0.07;
  group.add(grid);

  // Subtle Illuminated Hexagonal Arena & Spawn Pads
  const padCenters = [
    { x: -70, z: -70, r: 22, color: 0x38bdf8 },
    { x: 70, z: 70, r: 22, color: 0xf43f5e },
    { x: 0, z: 0, r: 16, color: 0xe056fd }
  ];
  for (const pad of padCenters) {
    const ringGeo = new THREE.RingGeometry(pad.r - 0.4, pad.r, 6);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: pad.color,
      emissive: pad.color,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(pad.x, pad.r === 16 ? 0.55 : 0.95, pad.z);
    group.add(ringMesh);
  }

  // Futuristic Monolith Canyon Ridges with subtle neon circuit bands
  const rockMat = makeMat(0x233044, 0.7, 0.4, null, 0, 1, true);
  const bandMat = makeMat(0x0ea5e9, 0.3, 0.2, 0x38bdf8, 0.85);
  const capMat = makeMat(0x3a4a60, 0.82, 0.32, 0x0284c7, 0.28, 1, true);
  for (const obs of mapData.obstacles) {
    const og = new THREE.Group();
    og.position.set(obs.x, 0, obs.z);
    const main = new THREE.Mesh(cyl(obs.radius * 0.74, obs.radius, obs.height, 6), rockMat);
    main.position.y = obs.height * 0.5;
    main.castShadow = true;
    main.receiveShadow = true;
    og.add(main);

    const band = new THREE.Mesh(cyl(obs.radius * 0.86, obs.radius * 0.88, 0.35, 6), bandMat);
    band.position.y = obs.height * 0.52;
    og.add(band);

    const cap = new THREE.Mesh(cyl(obs.radius * 0.5, obs.radius * 0.74, obs.height * 0.24, 6), capMat);
    cap.position.y = obs.height + obs.height * 0.11;
    og.add(cap);
    group.add(og);
  }

  // Floating ambient energy dust particles for sci-fi depth
  const dustCount = 360;
  const dustPos = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const palette = [new THREE.Color(0x38bdf8), new THREE.Color(0xe056fd), new THREE.Color(0xf59e0b)];
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * mapData.size;
    dustPos[i * 3 + 1] = 1.5 + Math.random() * 14;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * mapData.size;
    const c = palette[i % palette.length];
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.42,
    vertexColors: true,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.name = 'ambientDust';
  group.add(dust);

  return group;
}

export function createUnitMesh(unitDef, faction, teamColorHex) {
  const group = new THREE.Group();
  const scale = unitDef.role === 'apex' ? 1.6 : unitDef.role === 'siege' ? 1.3 : unitDef.role === 'harvester' ? 0.95 : 1.04;

  const pMat = makeMat(faction.palette.primary, 0.72, 0.36, null, 0, 1, true);
  const sMat = makeMat(faction.palette.secondary, 0.78, 0.38, null, 0, 1, true);
  const aMat = makeMat(faction.palette.accent, 0.35, 0.22, faction.palette.emissive, 0.72);
  const teamMat = makeMat(teamColorHex, 0.35, 0.24, teamColorHex, 0.62);
  const wingMat = new THREE.MeshStandardMaterial({
    color: faction.palette.emissive,
    emissive: faction.palette.emissive,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide
  });

  const body = new THREE.Group();
  body.name = 'body';

  const rig = unitDef.rig || 'ant';
  if (rig === 'beetle' || rig === 'roach') {
    const carapace = new THREE.Mesh(sph(0.86, 10, 8), pMat);
    carapace.scale.set(1.06, 0.68, 1.38);
    carapace.position.set(0, 0.75, -0.1);
    carapace.castShadow = true;
    body.add(carapace);

    // Glowing dorsal seam
    const seam = new THREE.Mesh(box(0.16, 0.18, 1.35), aMat);
    seam.position.set(0, 1.24, -0.08);
    body.add(seam);

    const head = new THREE.Mesh(box(0.75, 0.45, 0.65), sMat);
    head.position.set(0, 0.65, 0.95);
    body.add(head);

    const visor = new THREE.Mesh(box(0.56, 0.14, 0.16), aMat);
    visor.position.set(0, 0.74, 1.28);
    body.add(visor);

    const p1 = new THREE.Mesh(box(0.18, 0.22, 0.82), aMat);
    p1.position.set(-0.34, 0.6, 1.48);
    p1.rotation.y = 0.25;
    const p2 = p1.clone();
    p2.position.x = 0.34;
    p2.rotation.y = -0.25;
    body.add(p1, p2);

    if (rig === 'roach') {
      const tank = new THREE.Mesh(cyl(0.28, 0.28, 0.88, 8), aMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, 1.18, -0.3);
      body.add(tank);
    }
  } else if (rig === 'mantis' || rig === 'spider') {
    const thorax = new THREE.Mesh(box(0.56, 0.46, 1.05), pMat);
    thorax.position.set(0, 0.85, 0);
    thorax.castShadow = true;
    body.add(thorax);

    const abd = new THREE.Mesh(cone(0.44, 1.15, 6), sMat);
    abd.rotation.x = -Math.PI / 2.2;
    abd.position.set(0, 0.95, -0.92);
    body.add(abd);

    const head = new THREE.Mesh(cone(0.35, 0.58, 4), aMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 1.05, 0.74);
    body.add(head);

    if (rig === 'mantis') {
      for (const side of [-1, 1]) {
        const scythe = new THREE.Mesh(box(0.12, 0.95, 0.32), aMat);
        scythe.position.set(side * 0.54, 0.95, 0.78);
        scythe.rotation.x = 0.6;
        body.add(scythe);
      }
    }
  } else if (rig === 'wasp' || rig === 'dragonfly' || rig === 'mosquito' || rig === 'butterfly' || rig === 'firefly' || rig === 'fly') {
    const isLong = rig === 'dragonfly' || rig === 'mosquito';
    const fuselage = new THREE.Mesh(cyl(0.26, 0.36, isLong ? 1.95 : 1.35, 8), pMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 0.85, 0);
    fuselage.castShadow = true;
    body.add(fuselage);

    const head = new THREE.Mesh(sph(0.32, 8, 6), sMat);
    head.position.set(0, 0.9, isLong ? 0.95 : 0.7);
    body.add(head);

    const eyeGlow = new THREE.Mesh(box(0.42, 0.16, 0.18), aMat);
    eyeGlow.position.set(0, 0.94, isLong ? 1.15 : 0.9);
    body.add(eyeGlow);

    const stinger = new THREE.Mesh(cone(0.16, 0.8, 5), aMat);
    stinger.rotation.x = rig === 'mosquito' ? Math.PI / 2 : -Math.PI / 2;
    stinger.position.set(0, 0.82, rig === 'mosquito' ? 1.38 : -0.98);
    body.add(stinger);

    // Thruster exhaust glow cone for airborne insects
    if (unitDef.isAir) {
      const thruster = new THREE.Mesh(cone(0.22, 0.65, 8), aMat);
      thruster.rotation.x = -Math.PI / 2;
      thruster.position.set(0, 0.85, -0.95);
      body.add(thruster);
    }

    const wingSpan = rig === 'butterfly' ? 1.7 : isLong ? 1.6 : 1.2;
    const wingDepth = rig === 'butterfly' ? 1.18 : 0.44;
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
      const seg = new THREE.Mesh(cyl(0.45 - s * 0.05, 0.48 - s * 0.05, 0.66, 8), s % 2 === 0 ? pMat : sMat);
      seg.rotation.x = Math.PI / 2;
      seg.position.set(0, 0.55, 0.65 - s * 0.68);
      seg.castShadow = true;
      body.add(seg);
    }
    const drill = new THREE.Mesh(cone(0.44, 0.98, 7), aMat);
    drill.rotation.x = Math.PI / 2;
    drill.position.set(0, 0.55, 1.38);
    drill.name = 'drill';
    body.add(drill);
  } else {
    const thorax = new THREE.Mesh(box(0.58, 0.45, 0.88), pMat);
    thorax.position.set(0, 0.65, 0.1);
    thorax.castShadow = true;
    body.add(thorax);

    const abdomen = new THREE.Mesh(sph(0.48, 8, 6), sMat);
    abdomen.scale.set(0.95, 0.85, 1.25);
    abdomen.position.set(0, 0.72, -0.75);
    body.add(abdomen);

    const head = new THREE.Mesh(box(0.48, 0.4, 0.48), pMat);
    head.position.set(0, 0.72, 0.75);
    body.add(head);

    const visor = new THREE.Mesh(box(0.44, 0.15, 0.16), aMat);
    visor.position.set(0, 0.78, 1.02);
    body.add(visor);
  }

  // Team crest beacon on thorax
  const crest = new THREE.Mesh(box(0.36, 0.18, 0.36), teamMat);
  crest.position.set(0, 1.24, 0.05);
  body.add(crest);

  if (!unitDef.isAir) {
    const legCount = rig === 'spider' ? 4 : 3;
    for (let i = 0; i < legCount; i++) {
      const zOff = (i - (legCount - 1) / 2) * 0.55;
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(box(0.68, 0.12, 0.13), sMat);
        leg.position.set(side * 0.66, 0.35, zOff);
        leg.rotation.z = side * -0.45;
        leg.name = `leg_${side}_${i}`;
        body.add(leg);
      }
    }
  }

  body.scale.setScalar(scale);
  group.add(body);

  // Glowing selection ring under unit
  const ringGeo = new THREE.RingGeometry(1.15 * scale, 1.48 * scale, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  const selRing = new THREE.Mesh(ringGeo, ringMat);
  selRing.position.y = 0.09;
  selRing.visible = false;
  selRing.name = 'selRing';
  group.add(selRing);

  return group;
}

export function createBuildingMesh(def, faction, teamColorHex) {
  const group = new THREE.Group();
  const pMat = makeMat(faction.palette.primary, 0.72, 0.38, null, 0, 1, true);
  const sMat = makeMat(faction.palette.secondary, 0.78, 0.4, null, 0, 1, true);
  const aMat = makeMat(faction.palette.accent, 0.3, 0.22, faction.palette.emissive, 0.72);
  const teamMat = makeMat(teamColorHex, 0.35, 0.24, teamColorHex, 0.62);

  const r = def.radius;
  const tier = def.tier;
  const cat = def.category;
  const struct = new THREE.Group();
  struct.name = 'struct';

  const sides =
    faction.architectureStyle === 'web_spire' ? 6 :
    faction.architectureStyle === 'prism_tower' ? 8 :
    faction.architectureStyle === 'armored_bunker' ? 4 :
    faction.architectureStyle === 'modular_hive' ? 6 : 8;

  const basePad = new THREE.Mesh(cyl(r * 0.94, r * 1.08, 0.65, sides), sMat);
  basePad.position.y = 0.32;
  basePad.receiveShadow = true;
  basePad.castShadow = true;
  struct.add(basePad);

  // Glowing team & energy collar
  const collar = new THREE.Mesh(cyl(r * 0.86, r * 0.9, 0.22, sides), teamMat);
  collar.position.y = 0.72;
  struct.add(collar);

  if (cat === 'base') {
    const coreH = 2.8 + tier * 1.35;
    const body = new THREE.Mesh(cyl(r * 0.52, r * 0.74, coreH, sides), pMat);
    body.position.y = 0.8 + coreH * 0.5;
    body.castShadow = true;
    struct.add(body);

    const energyRing = new THREE.Mesh(cyl(r * 0.66, r * 0.66, 0.22, 16), aMat);
    energyRing.position.y = 0.8 + coreH * 0.62;
    struct.add(energyRing);

    const crown = new THREE.Mesh(cyl(r * 0.25, r * 0.48, 1.15, sides), aMat);
    crown.position.y = 0.8 + coreH + 0.55;
    crown.name = 'spinTop';
    struct.add(crown);

    for (let i = 0; i < 3 + tier; i++) {
      const ang = (i / (3 + tier)) * Math.PI * 2;
      const fin = new THREE.Mesh(box(0.65, coreH * 0.78, 1.15), sMat);
      fin.position.set(Math.cos(ang) * r * 0.68, 0.8 + coreH * 0.38, Math.sin(ang) * r * 0.68);
      fin.rotation.y = -ang;
      struct.add(fin);
    }

    // Soft colored light pool radiating from Main Base
    const baseLight = new THREE.PointLight(faction.palette.emissive, 1.35, 18, 1.8);
    baseLight.position.y = coreH + 1.5;
    struct.add(baseLight);
  } else if (cat === 'offense') {
    const ped = new THREE.Mesh(cyl(r * 0.5, r * 0.68, 1.5 + tier * 0.4, sides), pMat);
    ped.position.y = 1.4;
    struct.add(ped);

    const turret = new THREE.Group();
    turret.position.y = 2.2 + tier * 0.4;
    turret.name = 'turretHead';
    const head = new THREE.Mesh(box(1.45, 0.9, 1.55), sMat);
    turret.add(head);

    const barrels = tier;
    for (let b = 0; b < barrels; b++) {
      const offset = (b - (barrels - 1) / 2) * 0.45;
      const barrel = new THREE.Mesh(cyl(0.14, 0.16, 2.0 + tier * 0.3, 6), aMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(offset, 0.05, 1.2);
      turret.add(barrel);
    }
    struct.add(turret);
  } else if (cat === 'production') {
    const bay = new THREE.Mesh(box(r * 1.48, 1.9 + tier * 0.65, r * 1.38), pMat);
    bay.position.y = 1.55 + tier * 0.3;
    bay.castShadow = true;
    struct.add(bay);

    const gate = new THREE.Mesh(box(r * 0.76, 1.25 + tier * 0.25, 0.42), aMat);
    gate.position.set(0, 1.25, r * 0.7);
    struct.add(gate);

    for (let s = 0; s < tier; s++) {
      const gantry = new THREE.Mesh(box(0.45, 1.25, r * 1.48), sMat);
      gantry.position.set((s - (tier - 1) / 2) * 1.1, 2.8 + tier * 0.55, 0);
      struct.add(gantry);
    }
  } else if (cat === 'tech') {
    const lab = new THREE.Mesh(cyl(r * 0.58, r * 0.74, 1.85 + tier * 0.5, sides), pMat);
    lab.position.y = 1.6;
    struct.add(lab);

    const dish = new THREE.Mesh(sph(0.8 + tier * 0.2, 10, 8), aMat);
    dish.position.y = 2.85 + tier * 0.55;
    dish.name = 'spinTop';
    struct.add(dish);
  } else if (cat === 'control') {
    const tower = new THREE.Mesh(cone(r * 0.56, 3.3 + tier * 1.3, sides), pMat);
    tower.position.y = 2.2 + tier * 0.6;
    struct.add(tower);

    const ring = new THREE.Mesh(cyl(r * 0.72, r * 0.72, 0.26, 16), aMat);
    ring.position.y = 2.8 + tier * 0.9;
    ring.name = 'spinTop';
    struct.add(ring);
  } else if (cat === 'storage') {
    const count = tier + 1;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = count === 2 ? 0.65 : 0.8;
      const silo = new THREE.Mesh(cyl(0.66, 0.72, 1.95 + tier * 0.45, 8), i % 2 === 0 ? pMat : aMat);
      silo.position.set(Math.cos(ang) * dist, 1.6 + tier * 0.2, Math.sin(ang) * dist);
      struct.add(silo);
    }
  } else if (cat === 'defense') {
    const wallH = tier === 1 ? 2.0 : tier === 2 ? 2.45 : 3.2;
    const bunker = new THREE.Mesh(box(r * 1.5, wallH, r * 1.5), pMat);
    bunker.position.y = wallH * 0.5 + 0.6;
    bunker.castShadow = true;
    struct.add(bunker);

    if (tier >= 2) {
      const slit = new THREE.Mesh(box(r * 1.56, 0.36, r * 1.56), aMat);
      slit.position.y = wallH * 0.72 + 0.6;
      struct.add(slit);
    }
    if (tier === 3) {
      const dome = new THREE.Mesh(sph(r * 0.68, 10, 8), aMat);
      dome.position.y = wallH + 0.75;
      struct.add(dome);
    }
  } else if (cat === 'support') {
    const hub = new THREE.Mesh(cyl(r * 0.65, r * 0.78, 1.4, sides), pMat);
    hub.position.y = 1.3;
    struct.add(hub);
    const beacon = new THREE.Mesh(cyl(0.32, 0.45, 2.3 + tier * 0.8, 8), aMat);
    beacon.position.y = 2.45 + tier * 0.4;
    beacon.name = 'spinTop';
    struct.add(beacon);
  } else if (cat === 'ability') {
    const ped = new THREE.Mesh(cyl(r * 0.65, r * 0.8, 1.85 + tier * 0.5, sides), sMat);
    ped.position.y = 1.6;
    struct.add(ped);
    const spire = new THREE.Mesh(cone(0.56 + tier * 0.12, 2.9 + tier * 1.0, 6), aMat);
    spire.position.y = 3.55 + tier * 0.7;
    spire.name = 'spinTop';
    struct.add(spire);

    const abLight = new THREE.PointLight(faction.palette.emissive, 1.0, 14, 1.8);
    abLight.position.y = 4.2 + tier * 0.7;
    struct.add(abLight);
  }

  group.add(struct);

  const ringGeo = new THREE.RingGeometry(r * 1.08, r * 1.3, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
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

  let targetY = unit.isAir ? 5.2 + Math.sin(time * 4 + unit.x) * 0.35 : 0;
  if (unit.burrowed) targetY = -1.15;
  mesh.position.y += (targetY - mesh.position.y) * 0.22;

  const alpha = unit.cloaked ? 0.32 : 1.0;
  body.traverse((child) => {
    if (child.isMesh && child.material && child.name !== 'wingL' && child.name !== 'wingR') {
      child.material.transparent = alpha < 1;
      child.material.opacity = alpha;
    }
  });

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
    spin.rotation.y = time * 1.6;
  }
  const turret = struct.getObjectByName('turretHead');
  if (turret && b.completed && b.empTimer <= 0) {
    turret.rotation.y = Math.sin(time * 0.8 + b.x) * 0.4;
  }
}
