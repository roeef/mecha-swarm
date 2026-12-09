import { MAP_SIZE, HALF_MAP } from './constants.js?v=10';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMap(seed = 1337) {
  const rng = mulberry32(seed);
  const spawns = [
    { playerId: 0, x: -70, z: -70 },
    { playerId: 1, x: 70, z: 70 }
  ];

  // Symmetrical expansion coordinates near outer mineral clusters
  const expansions = {
    0: [
      { x: -64, z: -26, kind: 'natural' },
      { x: -44, z: 58, kind: 'forward' },
      { x: -20, z: -64, kind: 'natural' },
      { x: 44, z: -58, kind: 'proxy' }
    ],
    1: [
      { x: 64, z: 26, kind: 'natural' },
      { x: 44, z: -58, kind: 'forward' },
      { x: 20, z: 64, kind: 'natural' },
      { x: -44, z: 58, kind: 'proxy' }
    ]
  };

  // Symmetrical canyon ridges / rock walls creating chokepoints that air & burrowed units bypass
  const obstacles = [
    // Inner flank walls around center arena
    { id: 'obs_1', x: -24, z: 18, radius: 7.5, height: 8.5 },
    { id: 'obs_2', x: 24, z: -18, radius: 7.5, height: 8.5 },
    { id: 'obs_3', x: -18, z: -26, radius: 6.5, height: 7.5 },
    { id: 'obs_4', x: 18, z: 26, radius: 6.5, height: 7.5 },
    // Outer chokepoint ridges guarding natural expansions
    { id: 'obs_5', x: -46, z: 8, radius: 8.5, height: 9.0 },
    { id: 'obs_6', x: 46, z: -8, radius: 8.5, height: 9.0 },
    { id: 'obs_7', x: -8, z: -52, radius: 7.5, height: 8.0 },
    { id: 'obs_8', x: 8, z: 52, radius: 7.5, height: 8.0 },
    // Corner flank ridges near bases
    { id: 'obs_9', x: -50, z: -42, radius: 5.5, height: 7.0 },
    { id: 'obs_10', x: 50, z: 42, radius: 5.5, height: 7.0 }
  ];

  // Add 2 minor mirrored terrain rocks
  for (let i = 0; i < 2; i++) {
    const rx = (rng() * 30 - 15) + (i === 0 ? -36 : -14);
    const rz = (rng() * 20 - 10) + (i === 0 ? 48 : 66);
    const rad = 4.2 + rng() * 1.5;
    const h = 5.5 + rng() * 2.5;
    obstacles.push({ id: `obs_m_${i}a`, x: rx, z: rz, radius: rad, height: h });
    obstacles.push({ id: `obs_m_${i}b`, x: -rx, z: -rz, radius: rad, height: h });
  }

  const resources = [];
  let resId = 1;
  const addMirroredPair = (x, z, type, amount) => {
    resources.push({
      id: `res_${resId++}`,
      type,
      x,
      z,
      amount,
      maxAmount: amount,
      radius: type === 'crystal' ? 2.1 : 2.3
    });
    if (Math.abs(x) > 0.5 || Math.abs(z) > 0.5) {
      resources.push({
        id: `res_${resId++}`,
        type,
        x: -x,
        z: -z,
        amount,
        maxAmount: amount,
        radius: type === 'crystal' ? 2.1 : 2.3
      });
    }
  };

  // Starting base resource clusters (safe home economy)
  addMirroredPair(-84, -64, 'metal', 1800);
  addMirroredPair(-78, -56, 'metal', 1800);
  addMirroredPair(-62, -84, 'metal', 1600);
  addMirroredPair(-82, -78, 'energy', 1400);
  addMirroredPair(-56, -78, 'energy', 1300);
  addMirroredPair(-64, -56, 'crystal', 1000);

  // Natural expansion clusters (mid-safe)
  addMirroredPair(-76, -18, 'metal', 2200);
  addMirroredPair(-82, -10, 'metal', 2200);
  addMirroredPair(-72, -4, 'energy', 1800);
  addMirroredPair(-62, -14, 'crystal', 1300);

  // Secondary high-ground expansion
  addMirroredPair(-24, -76, 'metal', 2100);
  addMirroredPair(-16, -82, 'energy', 1750);
  addMirroredPair(-30, -68, 'crystal', 1350);

  // Contested central high-yield Bio-Quartz & Volt-Plasma deposits
  addMirroredPair(-10, 6, 'crystal', 1800);
  addMirroredPair(-6, -10, 'energy', 2000);
  addMirroredPair(0, 0, 'crystal', 2600);

  // Outer wing mineral veins
  addMirroredPair(-58, 48, 'metal', 2400);
  addMirroredPair(-50, 56, 'energy', 1900);
  addMirroredPair(-44, 44, 'crystal', 1500);

  return {
    seed,
    size: MAP_SIZE,
    halfSize: HALF_MAP,
    spawns,
    expansions,
    obstacles,
    resources
  };
}

export function getTerrainHeight(x, z) {
  // Subtle terraced sci-fi plateau height function
  const dist0 = Math.hypot(x + 70, z + 70);
  const dist1 = Math.hypot(x - 70, z - 70);
  const basePlateau = dist0 < 24 || dist1 < 24 ? 1.2 : 0;
  const centerPad = Math.hypot(x, z) < 18 ? 0.6 : 0;
  const ripple = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.25;
  return basePlateau + centerPad + ripple;
}

export function isPointInObstacle(map, x, z, padding = 0) {
  for (const obs of map.obstacles) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    const r = obs.radius + padding;
    if (dx * dx + dz * dz < r * r) {
      return obs;
    }
  }
  return null;
}

export function clampToMap(x, z, margin = 4) {
  const lim = HALF_MAP - margin;
  return {
    x: Math.max(-lim, Math.min(lim, x)),
    z: Math.max(-lim, Math.min(lim, z))
  };
}

export function findNearestOpenPoint(map, x, z, radius = 2.0) {
  const c = clampToMap(x, z, radius + 2);
  if (!isPointInObstacle(map, c.x, c.z, radius)) return c;
  for (let ring = 2; ring <= 24; ring += 2) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const nx = c.x + Math.cos(ang) * ring;
      const nz = c.z + Math.sin(ang) * ring;
      const clamped = clampToMap(nx, nz, radius + 2);
      if (!isPointInObstacle(map, clamped.x, clamped.z, radius)) {
        return clamped;
      }
    }
  }
  return c;
}
