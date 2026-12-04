// Seabed life around the swimmer: seagrass, algae ribbons, sea fans and coral heads. Seeded per
// cell of a fixed world grid (laid out again with the seabed patch), so plants stay put.

// Two crossed ribbons with a wavy edge and a rounded tip, height 1 (ported from Namek).
function buildRibbonGeo() {
  const strip = new THREE.PlaneGeometry(1, 1, 1, 12);
  strip.translate(0, 0.5, 0);
  const p = strip.attributes.position;
  for (let v = 0; v < p.count; v++) {
    const y = p.getY(v);
    const tip = y > 0.82 ? Math.sqrt(Math.max(0, 1 - ((y - 0.82) / 0.18) ** 2)) : 1;
    p.setX(v, p.getX(v) * (0.78 + 0.22 * Math.sin(y * 17)) * tip * (0.55 + 0.45 * Math.min(1, y * 5)));
  }
  const other = strip.clone().rotateY(Math.PI / 2);
  const geo = mergePair(strip, other);
  geo.computeVertexNormals();
  return geo;
}

function mergePair(a, b) {
  const pa = a.attributes.position.array, pb = b.attributes.position.array, n = pa.length / 3;
  const pos = new Float32Array(pa.length + pb.length);
  pos.set(pa); pos.set(pb, pa.length);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex([...a.index.array, ...Array.from(b.index.array, i => i + n)]);
  return g;
}

// Fan: flat lobed disc on a short stalk, height 1.
function buildFanGeo() {
  const s = new THREE.Shape();
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (0.08 + 0.84 * i / 14), r = 0.5 + 0.06 * Math.sin(i * 2.7);
    const x = Math.cos(a) * r, y = 0.45 + Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.lineTo(0.04, 0); s.lineTo(-0.04, 0);
  return new THREE.ShapeGeometry(s);
}

function buildCoralGeo() {
  const g = new THREE.IcosahedronGeometry(0.5, 1);
  const p = g.attributes.position;
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
    const bump = 1 + 0.12 * Math.sin(x * 19) * Math.sin(z * 17) * Math.sin(y * 13);
    p.setXYZ(v, x * bump, Math.max(-0.1, y) * 0.75 * bump + 0.1, z * bump);
  }
  g.computeVertexNormals();
  return g;
}

// Sway: tips move more than the foot; per-instance phase from the position.
function swayMaterial(params, amount) {
  const m = new THREE.MeshLambertMaterial(params);
  m.onBeforeCompile = sh => {
    sh.uniforms.time = oceanUniforms.time;
    sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
      float hy = position.y;
      transformed.x += sin( time * 1.3 + ph + hy * 3.0 ) * ${amount.toFixed(2)} * hy * hy;
      transformed.z += cos( time * 1.0 + ph + hy * 2.4 ) * ${(amount * 0.6).toFixed(2)} * hy * hy;
    `);
  };
  return m;
}

const PLANT_MAX = Math.ceil(Math.PI * (CONFIG.seabed.plantRadius / CONFIG.seabed.plantCell) ** 2);
const plantKinds = (() => {
  const tuft = buildTuftGeo();
  const kinds = {
    grass: new THREE.InstancedMesh(tuft, swayMaterial({ vertexColors: true, side: THREE.DoubleSide }, 0.25), PLANT_MAX),
    ribbon: new THREE.InstancedMesh(buildRibbonGeo(), swayMaterial({ color: '#5d9a4c', side: THREE.DoubleSide }, 0.45), PLANT_MAX),
    fan: new THREE.InstancedMesh(buildFanGeo(), swayMaterial({ color: '#ffffff', side: THREE.DoubleSide }, 0.12), PLANT_MAX),
    coral: new THREE.InstancedMesh(buildCoralGeo(), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), PLANT_MAX),
  };
  for (const m of Object.values(kinds)) {
    m.count = 0;
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
  }
  return kinds;
})();
const CORAL_COLORS = ['#e9798e', '#f0955a', '#9c6cc4', '#e8c94f', '#d9584f', '#f2b8c6'].map(c => new THREE.Color(c));
const FAN_COLORS = ['#8e5bb8', '#c2506e', '#e0884a'].map(c => new THREE.Color(c));

const _spM = new THREE.Matrix4(), _spQ = new THREE.Quaternion(), _spE = new THREE.Euler(), _spP = new THREE.Vector3(), _spS = new THREE.Vector3();

function placePlant(mesh, x, y, z, yaw, w, h, color) {
  _spQ.setFromEuler(_spE.set(0, yaw, 0));
  _spM.compose(_spP.set(x, y, z), _spQ, _spS.set(w, h, w));
  const i = mesh.count++;
  mesh.setMatrixAt(i, _spM);
  if (color) mesh.setColorAt(i, color);
}

// Lays the plants out around (cx, cz). Kind by depth and shore: seagrass in shallow meadows, algae
// deeper, coral and fans on the reef off rocky shores and scattered across the shelf.
function layoutSeaPlants(cx, cz) {
  const S = CONFIG.seabed, cell = S.plantCell, R = S.plantRadius;
  const K = plantKinds;
  for (const m of Object.values(K)) m.count = 0;
  const i0 = Math.floor((cx - R) / cell), i1 = Math.floor((cx + R) / cell);
  const j0 = Math.floor((cz - R) / cell), j1 = Math.floor((cz + R) / cell);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const h0 = hash3(i, j, WORLD_SEED ^ 0x5ea1);
    const roll = (h0 & 0xffff) / 65536;
    if (roll > 0.55) continue;
    const x = (i + ((h0 >>> 16) & 0xff) / 256) * cell, z = (j + (h0 >>> 24) / 256) * cell;
    if ((x - cx) ** 2 + (z - cz) ** 2 > R * R) continue;
    const y = seabedHeight(x, z), depth = -y;
    if (depth < 0.5 || inLake(x, z)) continue; // reef crests come this shallow
    const r2 = hash3(i, j, WORLD_SEED ^ 0x5ea2) / 4294967296;
    const yaw = r2 * TAU;
    const meadow = fbm2(x / 45, z / 45, 0x5ea9);
    const isl = islandAt(x, z);
    let reef = 0;
    if (isl) {
      probeIsland(isl, x, z);
      reef = Math.max(0, 1 - probe.b - probe.u) * smooth01(-70, -10, probe.s);
      if (isl.reefAt) reef = Math.max(reef, isl.reefAt(isl, x, z));
    }
    reef = Math.max(reef, 0.35 * smooth01(0.3, 0.6, noise2(x / 25, z / 25, 0x5eae)) * (depth < 25 ? 1 : 0));
    if (roll < 0.4 * reef && depth < 28) {
      if (r2 < 0.65) {
        const s = Math.min(0.4 + 1.1 * r2, 0.3 + depth); // heads may break the surface on a crest
        placePlant(K.coral, x, y - 0.05, z, yaw, s, s * (0.6 + 0.6 * ((h0 >>> 8) & 0xff) / 256), CORAL_COLORS[h0 % CORAL_COLORS.length]);
      } else {
        const s = 0.6 + 0.9 * (r2 - 0.65) / 0.35;
        placePlant(K.fan, x, y - 0.05, z, yaw, s, s, FAN_COLORS[h0 % FAN_COLORS.length]);
      }
    } else if (meadow > 0.05 && depth > 1.2 && depth < 16 && roll < 0.5) {
      const s = 0.35 + 0.35 * r2;
      placePlant(K.grass, x, y - 0.03, z, yaw, s * 1.4, s * (1 - 0.4 * smooth01(8, 16, depth)));
    } else if (depth > 4 && roll < 0.05 + 0.1 * smooth01(5, 20, depth)) {
      const s = 1 + 2.8 * r2 * r2;
      placePlant(K.ribbon, x, y - 0.05, z, yaw, 0.35 + 0.25 * r2, s);
    }
  }
  for (const m of Object.values(K)) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

function updateSeaPlants(active, rebuilt, at) {
  for (const m of Object.values(plantKinds)) m.visible = active;
  if (active && rebuilt) layoutSeaPlants(at.x, at.z);
}
