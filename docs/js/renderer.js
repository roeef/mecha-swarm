import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MAP_SIZE, HALF_MAP, FOG_GRID } from '../shared/constants.js';
import { FACTIONS_BY_ID, getBuildingDef, getUnitDef } from '../shared/factions.js';
import {
  createTerrainGroup,
  createResourceMesh,
  createUnitMesh,
  createBuildingMesh,
  animateUnitMesh,
  animateBuildingMesh
} from './models.js';

const TEAM_COLORS = [0x38bdf8, 0xf43f5e];

export class RTSRenderer {
  constructor(webglCanvas, overlayCanvas) {
    this.canvas = webglCanvas;
    this.overlay = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.FogExp2(0x060b14, 0.0038);

    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 1, 450);
    this.renderer = new THREE.WebGLRenderer({ canvas: webglCanvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;

    // PBR Metallic Reflections via RoomEnvironment
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {}

    // Post-processing UnrealBloom pipeline
    this.composer = null;
    this.bloomPass = null;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.14, // strength
        0.22, // radius
        0.96  // threshold
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
    }

    this._setupLights();

    this.camTarget = new THREE.Vector3(-70, 0, -70);
    this.camYaw = Math.PI * 0.25;
    this.camDist = 58;
    this.camPitch = 0.88;
    this.edgePanEnabled = false;

    this.unitMeshes = new Map();
    this.buildingMeshes = new Map();
    this.resourceMeshes = new Map();
    this.hazardMeshes = new Map();
    this.wreckMeshes = new Map();
    this.vfxList = [];

    this.terrainGroup = null;
    this.fogMesh = null;
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = FOG_GRID;
    this.fogCanvas.height = FOG_GRID;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogTexture = new THREE.CanvasTexture(this.fogCanvas);
    this.fogTexture.magFilter = THREE.LinearFilter;

    this.buildGhost = null;
    this.abilityRing = null;
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.keys = new Set();
    this.mouseScreen = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.dragBox = null;

    this.resize();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0x6495c4, 0x0b1120, 0.52);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    sun.position.set(65, 115, 45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 300;
    const d = 115;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    const cyanRim = new THREE.DirectionalLight(0x38bdf8, 0.28);
    cyanRim.position.set(-75, 45, -65);
    this.scene.add(cyanRim);

    const magentaRim = new THREE.DirectionalLight(0xd946ef, 0.18);
    magentaRim.position.set(70, 35, -70);
    this.scene.add(magentaRim);
  }

  initMap(mapData, localPlayerId) {
    for (const m of this.unitMeshes.values()) this.scene.remove(m);
    for (const m of this.buildingMeshes.values()) this.scene.remove(m);
    for (const m of this.resourceMeshes.values()) this.scene.remove(m);
    for (const m of this.hazardMeshes.values()) this.scene.remove(m);
    for (const m of this.wreckMeshes.values()) this.scene.remove(m);
    for (const v of this.vfxList) this.scene.remove(v.mesh);

    this.unitMeshes.clear();
    this.buildingMeshes.clear();
    this.resourceMeshes.clear();
    this.hazardMeshes.clear();
    this.wreckMeshes.clear();
    this.vfxList = [];

    if (this.terrainGroup) this.scene.remove(this.terrainGroup);
    if (this.fogMesh) this.scene.remove(this.fogMesh);

    this.terrainGroup = createTerrainGroup(mapData);
    this.scene.add(this.terrainGroup);

    for (const r of mapData.resources) {
      const rm = createResourceMesh(r.type);
      rm.position.set(r.x, 0, r.z);
      this.scene.add(rm);
      this.resourceMeshes.set(r.id, rm);
    }

    const fogGeo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE);
    fogGeo.rotateX(-Math.PI / 2);
    const fogMat = new THREE.MeshBasicMaterial({
      map: this.fogTexture,
      transparent: true,
      depthWrite: false
    });
    this.fogMesh = new THREE.Mesh(fogGeo, fogMat);
    this.fogMesh.position.y = 0.14;
    this.fogMesh.renderOrder = 2;
    this.scene.add(this.fogMesh);

    const spawn = mapData.spawns[localPlayerId] ?? mapData.spawns[0];
    this.camTarget.set(spawn.x, 0, spawn.z);
    this.camYaw = localPlayerId === 0 ? Math.PI * 0.25 : -Math.PI * 0.75;
    this._updateCameraTransform();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
    this.overlay.width = w;
    this.overlay.height = h;
  }

  screenToWorld(sx, sy) {
    const ndc = new THREE.Vector2(
      (sx / window.innerWidth) * 2 - 1,
      -(sy / window.innerHeight) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, pt)) {
      return pt;
    }
    return null;
  }

  worldToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  updateCamera(dt) {
    const panSpeed = 48 * (this.camDist / 58);
    let moveFwd = 0;
    let moveRight = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    if (this.edgePanEnabled) {
      const m = 12;
      if (this.mouseScreen.x <= m) moveRight -= 1;
      if (this.mouseScreen.x >= window.innerWidth - m) moveRight += 1;
      if (this.mouseScreen.y <= m) moveFwd += 1;
      if (this.mouseScreen.y >= window.innerHeight - m) moveFwd -= 1;
    }

    if (this.keys.has('KeyQ')) this.camYaw -= 1.6 * dt;
    if (this.keys.has('KeyE')) this.camYaw += 1.6 * dt;

    if (moveFwd !== 0 || moveRight !== 0) {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const len = Math.hypot(moveFwd, moveRight) || 1;
      this.camTarget.x += ((fwdX * moveFwd + rightX * moveRight) / len) * panSpeed * dt;
      this.camTarget.z += ((fwdZ * moveFwd + rightZ * moveRight) / len) * panSpeed * dt;
    }

    const lim = HALF_MAP - 6;
    this.camTarget.x = Math.max(-lim, Math.min(lim, this.camTarget.x));
    this.camTarget.z = Math.max(-lim, Math.min(lim, this.camTarget.z));
    this._updateCameraTransform();
  }

  _updateCameraTransform() {
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horiz,
      vert,
      this.camTarget.z + Math.cos(this.camYaw) * horiz
    );
    this.camera.lookAt(this.camTarget);
  }

  zoom(delta) {
    this.camDist = Math.max(22, Math.min(115, this.camDist + delta * 0.04));
    this._updateCameraTransform();
  }

  jumpTo(wx, wz) {
    const lim = HALF_MAP - 6;
    this.camTarget.x = Math.max(-lim, Math.min(lim, wx));
    this.camTarget.z = Math.max(-lim, Math.min(lim, wz));
    this._updateCameraTransform();
  }

  setBuildPreview(def, worldPos, valid) {
    if (!def || !worldPos) {
      if (this.buildGhost) this.buildGhost.visible = false;
      return;
    }
    if (!this.buildGhost || this.buildGhost.userData.defId !== def.id) {
      if (this.buildGhost) this.scene.remove(this.buildGhost);
      const geo = new THREE.CylinderGeometry(def.radius, def.radius, 2.2, 20);
      const mat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45 });
      this.buildGhost = new THREE.Mesh(geo, mat);
      this.buildGhost.userData.defId = def.id;
      this.scene.add(this.buildGhost);
    }
    this.buildGhost.visible = true;
    this.buildGhost.position.set(worldPos.x, 1.1, worldPos.z);
    this.buildGhost.material.color.setHex(valid ? 0x22c55e : 0xef4444);
  }

  setAbilityPreview(abilityDef, worldPos) {
    if (!abilityDef || !worldPos) {
      if (this.abilityRing) this.abilityRing.visible = false;
      return;
    }
    const r = abilityDef.radius ?? 10;
    if (!this.abilityRing || this.abilityRing.userData.r !== r) {
      if (this.abilityRing) this.scene.remove(this.abilityRing);
      const geo = new THREE.RingGeometry(r - 0.55, r, 36);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
      this.abilityRing = new THREE.Mesh(geo, mat);
      this.abilityRing.userData.r = r;
      this.scene.add(this.abilityRing);
    }
    this.abilityRing.visible = true;
    this.abilityRing.position.set(worldPos.x, 0.25, worldPos.z);
  }

  spawnOrderMarker(x, z, color = 0x22c55e) {
    const geo = new THREE.RingGeometry(0.45, 1.35, 20);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.22, z);
    this.scene.add(mesh);
    this.vfxList.push({ kind: 'ring', mesh, life: 0.45, maxLife: 0.45 });
  }

  syncSnapshot(snapshot, selectedIds, dt) {
    if (!snapshot) return;
    const t = snapshot.time;

    this._updateFogTexture(snapshot.fog);

    // Subtle animated dust drift
    const dust = this.terrainGroup?.getObjectByName('ambientDust');
    if (dust) {
      dust.rotation.y = t * 0.015;
    }

    const activeResIds = new Set(snapshot.resources.map((r) => r.id));
    for (const [id, mesh] of this.resourceMeshes.entries()) {
      mesh.visible = activeResIds.has(id);
      const spin = mesh.getObjectByName('spinCore');
      if (spin) spin.rotation.y = t * 1.8;
    }

    const liveBIds = new Set();
    for (const b of snapshot.buildings) {
      liveBIds.add(b.id);
      let mesh = this.buildingMeshes.get(b.id);
      if (!mesh) {
        const faction = FACTIONS_BY_ID[b.factionId];
        const def = getBuildingDef(b.factionId, b.defId);
        mesh = createBuildingMesh(def, faction, TEAM_COLORS[b.playerId] ?? 0xffffff);
        mesh.position.set(b.x, 0, b.z);
        this.scene.add(mesh);
        this.buildingMeshes.set(b.id, mesh);
      }
      const sel = mesh.getObjectByName('selRing');
      if (sel) sel.visible = selectedIds.has(b.id);
      animateBuildingMesh(mesh, b, t);
    }
    for (const [id, mesh] of this.buildingMeshes.entries()) {
      if (!liveBIds.has(id)) {
        this.scene.remove(mesh);
        this.buildingMeshes.delete(id);
      }
    }

    const liveUIds = new Set();
    for (const u of snapshot.units) {
      liveUIds.add(u.id);
      let mesh = this.unitMeshes.get(u.id);
      if (!mesh) {
        const faction = FACTIONS_BY_ID[u.factionId];
        const def = getUnitDef(u.factionId, u.defId);
        mesh = createUnitMesh(def, faction, TEAM_COLORS[u.playerId] ?? 0xffffff);
        mesh.position.set(u.x, u.isAir ? 5.2 : 0, u.z);
        this.scene.add(mesh);
        this.unitMeshes.set(u.id, mesh);
      }
      mesh.position.x += (u.x - mesh.position.x) * 0.45;
      mesh.position.z += (u.z - mesh.position.z) * 0.45;
      mesh.rotation.y = u.facing;
      const sel = mesh.getObjectByName('selRing');
      if (sel) sel.visible = selectedIds.has(u.id);
      animateUnitMesh(mesh, u, t);
    }
    for (const [id, mesh] of this.unitMeshes.entries()) {
      if (!liveUIds.has(id)) {
        this.scene.remove(mesh);
        this.unitMeshes.delete(id);
      }
    }

    const liveHz = new Set();
    for (const hz of snapshot.hazards) {
      liveHz.add(hz.id);
      let mesh = this.hazardMeshes.get(hz.id);
      if (!mesh) {
        const color =
          hz.kind === 'acid' ? 0x84cc16 :
          hz.kind === 'laser_web' ? 0xa855f7 :
          hz.kind === 'siphon_cloud' ? 0xe11d48 :
          hz.kind === 'pheromone' ? 0xf59e0b : 0xf97316;
        const geo = new THREE.RingGeometry(hz.radius * 0.25, hz.radius, 32);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.45 });
        mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(hz.x, 0.22, hz.z);
        this.scene.add(mesh);
        this.hazardMeshes.set(hz.id, mesh);
      }
      mesh.rotation.y = t * 0.8;
    }
    for (const [id, mesh] of this.hazardMeshes.entries()) {
      if (!liveHz.has(id)) {
        this.scene.remove(mesh);
        this.hazardMeshes.delete(id);
      }
    }

    const liveWk = new Set();
    for (const wk of snapshot.wreckages) {
      liveWk.add(wk.id);
      if (!this.wreckMeshes.has(wk.id)) {
        const geo = new THREE.DodecahedronGeometry(0.75, 0);
        const mat = new THREE.MeshStandardMaterial({ color: 0x6b5b4b, metalness: 0.8, roughness: 0.45 });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(wk.x, 0.35, wk.z);
        m.rotation.set(wk.x, wk.z, 0.4);
        this.scene.add(m);
        this.wreckMeshes.set(wk.id, m);
      }
    }
    for (const [id, mesh] of this.wreckMeshes.entries()) {
      if (!liveWk.has(id)) {
        this.scene.remove(mesh);
        this.wreckMeshes.delete(id);
      }
    }

    for (const ev of snapshot.events) {
      this._spawnEventVfx(ev);
    }

    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.life -= dt;
      if (v.life <= 0) {
        this.scene.remove(v.mesh);
        this.vfxList.splice(i, 1);
        continue;
      }
      const prog = 1 - v.life / v.maxLife;
      if (v.kind === 'ring' || v.kind === 'boom') {
        v.mesh.scale.setScalar(1 + prog * (v.expand ?? 2.0));
        v.mesh.material.opacity = Math.max(0, 0.9 * (1 - prog));
      } else if (v.kind === 'beam') {
        v.mesh.material.opacity = Math.max(0, 0.95 * (1 - prog));
      } else if (v.kind === 'spark') {
        v.mesh.position.addScaledVector(v.vel, dt);
        v.vel.y -= 14 * dt;
        v.mesh.material.opacity = Math.max(0, 1 - prog);
      }
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this._renderOverlay2D(snapshot, selectedIds);
  }

  _updateFogTexture(fogArr) {
    const img = this.fogCtx.createImageData(FOG_GRID, FOG_GRID);
    for (let i = 0; i < fogArr.length; i++) {
      const v = fogArr[i];
      const idx = i * 4;
      img.data[idx] = 4;
      img.data[idx + 1] = 8;
      img.data[idx + 2] = 16;
      img.data[idx + 3] = v === 2 ? 0 : v === 1 ? 105 : 220;
    }
    this.fogCtx.putImageData(img, 0, 0);
    this.fogTexture.needsUpdate = true;
  }

  _spawnEventVfx(ev) {
    if (ev.type === 'projectile') {
      const f = FACTIONS_BY_ID[ev.factionId];
      const color = new THREE.Color(f?.palette.emissive ?? '#38bdf8');
      const p1 = new THREE.Vector3(ev.x1, ev.y1 ?? 1.3, ev.z1);
      const p2 = new THREE.Vector3(ev.x2, ev.y2 ?? 1.2, ev.z2);
      const diff = new THREE.Vector3().subVectors(p2, p1);
      const len = diff.length();
      if (len < 0.05) return;

      // Glowing 3D energy laser/plasma bolt (triggers UnrealBloom glow!)
      const radius = ev.beam ? 0.14 : 0.1;
      const geo = new THREE.CylinderGeometry(radius, radius, len, 6);
      const mat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.15), transparent: true, opacity: 0.92 });
      const bolt = new THREE.Mesh(geo, mat);
      bolt.position.copy(p1).addScaledVector(diff, 0.5);
      bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
      this.scene.add(bolt);
      this.vfxList.push({ kind: 'beam', mesh: bolt, life: ev.beam ? 0.24 : 0.14, maxLife: ev.beam ? 0.24 : 0.14 });
    } else if (ev.type === 'explosion' || ev.type === 'ability' || ev.type === 'burrow') {
      const colorHex = ev.type === 'burrow' ? 0xf97316 : ev.type === 'ability' ? 0x38bdf8 : 0xfbbf24;
      const geo = new THREE.SphereGeometry((ev.scale ?? 1.2) * 0.9, 12, 8);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(1.1),
        transparent: true,
        opacity: 0.82,
        wireframe: ev.type === 'ability'
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(ev.x, ev.y ?? 1.0, ev.z);
      this.scene.add(m);
      this.vfxList.push({
        kind: 'boom',
        mesh: m,
        life: 0.42,
        maxLife: 0.42,
        expand: ev.radius ? ev.radius * 0.42 : 2.3
      });

      // Multi-spark burst for explosions
      if (ev.type === 'explosion' && this.vfxList.length < 120) {
        for (let s = 0; s < 6; s++) {
          const sGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
          const sMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 1 });
          const spark = new THREE.Mesh(sGeo, sMat);
          spark.position.set(ev.x, ev.y ?? 1.0, ev.z);
          const ang = (s / 6) * Math.PI * 2 + Math.random() * 0.5;
          const spd = 4 + Math.random() * 5;
          this.scene.add(spark);
          this.vfxList.push({
            kind: 'spark',
            mesh: spark,
            vel: new THREE.Vector3(Math.cos(ang) * spd, 4 + Math.random() * 5, Math.sin(ang) * spd),
            life: 0.48,
            maxLife: 0.48
          });
        }
      }
    }
  }

  _renderOverlay2D(snapshot, selectedIds) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);

    for (const b of snapshot.buildings) {
      const isSel = selectedIds.has(b.id);
      if (!isSel && b.hp >= b.hpMax && b.completed) continue;
      const scr = this.worldToScreen(b.x, 4.6, b.z);
      if (!scr) continue;
      this._drawBar(ctx, scr.x, scr.y, 44, b.hp / b.hpMax, b.shieldMax > 0 ? b.shield / b.shieldMax : 0, b.playerId === snapshot.playerId);
      if (!b.completed) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(scr.x - 22, scr.y + 7, 44 * b.buildProgress, 3);
      }
      if (b.garrisonIds?.length > 0) {
        for (let i = 0; i < b.garrisonIds.length; i++) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(scr.x - 16 + i * 9, scr.y - 10, 6, 5);
        }
      }
    }

    for (const u of snapshot.units) {
      const isSel = selectedIds.has(u.id);
      if (!isSel && u.hp >= u.hpMax && u.shield >= u.shieldMax) continue;
      const yOff = u.isAir ? 7.2 : 2.5;
      const scr = this.worldToScreen(u.x, yOff, u.z);
      if (!scr) continue;
      this._drawBar(ctx, scr.x, scr.y, 28, u.hp / u.hpMax, u.shieldMax > 0 ? u.shield / u.shieldMax : 0, u.playerId === snapshot.playerId);
    }

    if (this.dragBox) {
      const x = Math.min(this.dragBox.x1, this.dragBox.x2);
      const y = Math.min(this.dragBox.y1, this.dragBox.y2);
      const w = Math.abs(this.dragBox.x2 - this.dragBox.x1);
      const h = Math.abs(this.dragBox.y2 - this.dragBox.y1);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }
  }

  _drawBar(ctx, cx, cy, width, hpPct, shieldPct, isFriendly) {
    const x = cx - width / 2;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
    ctx.fillRect(x - 1, cy - 1, width + 2, 6);
    ctx.fillStyle = isFriendly ? '#22c55e' : '#ef4444';
    ctx.fillRect(x, cy, width * Math.max(0, Math.min(1, hpPct)), 4);
    if (shieldPct > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, cy - 3, width * Math.max(0, Math.min(1, shieldPct)), 2);
    }
  }
}
