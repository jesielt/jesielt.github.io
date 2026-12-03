// Loose stones and boulders on the seabed around the swimmer, seeded per cell of a fixed world grid
// (laid out again with the seabed patch). More of them, and larger, on the reef off rocky shores.
const SEA_ROCK_CELL = 3.5; // m, at most one stone per cell
const SEA_ROCK_MAX = Math.ceil(Math.PI * (CONFIG.seabed.plantRadius / SEA_ROCK_CELL) ** 2);
const SEA_ROCK_TONES = ['#8a8378', '#9a9184', '#756f66', '#a39a8a', '#6b6a66'].map(c => new THREE.Color(c));

const seaRocks = (() => {
  const geo = new THREE.DodecahedronGeometry(0.5, 0);
  const p = geo.attributes.position;
  // Irregular faces: each corner pushed in or out by a fixed hash of its position.
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
    const k = 0.8 + 0.4 * ((hash3(Math.round(x * 97), Math.round(y * 97), Math.round(z * 97)) & 0xff) / 255);
    p.setXYZ(v, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), SEA_ROCK_MAX);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
})();

const _seaRockM = new THREE.Matrix4(), _seaRockQ = new THREE.Quaternion(), _seaRockE = new THREE.Euler();
const _seaRockP = new THREE.Vector3(), _seaRockS = new THREE.Vector3(), _seaRockC = new THREE.Color();
const _seaRockTint = new THREE.Color(CONFIG.colors.bedRock);

function layoutSeaRocks(cx, cz) {
  const R = CONFIG.seabed.plantRadius, cell = SEA_ROCK_CELL, mesh = seaRocks;
  mesh.count = 0;
  const i0 = Math.floor((cx - R) / cell), i1 = Math.floor((cx + R) / cell);
  const j0 = Math.floor((cz - R) / cell), j1 = Math.floor((cz + R) / cell);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const h0 = hash3(i, j, WORLD_SEED ^ 0x5e0c);
    const roll = (h0 & 0xffff) / 65536;
    if (roll > 0.5) continue;
    const x = (i + ((h0 >>> 16) & 0xff) / 256) * cell, z = (j + (h0 >>> 24) / 256) * cell;
    if ((x - cx) ** 2 + (z - cz) ** 2 > R * R) continue;
    const y = seabedHeight(x, z);
    if (y > -0.8 || inLake(x, z)) continue;
    const isl = islandAt(x, z);
    let reef = 0;
    if (isl) {
      probeIsland(isl, x, z);
      reef = Math.max(0, 1 - probe.b - probe.u) * smooth01(-60, -5, probe.s);
    }
    if (roll > 0.09 + 0.4 * reef) continue;
    const h1 = hash3(i, j, WORLD_SEED ^ 0x5e0d), r1 = (h1 & 0xffff) / 65536, r2 = (h1 >>> 16) / 65536;
    // Mostly pebbles to stones; a few boulders, more on the reef.
    const size = r1 < 0.04 + 0.1 * reef ? 1.4 + 1.4 * r2 : 0.15 + 0.9 * r2 * r2;
    const flat = 0.45 + 0.4 * r1;
    _seaRockQ.setFromEuler(_seaRockE.set((r2 - 0.5) * 0.5, r1 * TAU, (r1 - 0.5) * 0.4));
    _seaRockM.compose(_seaRockP.set(x, y + size * flat * 0.2, z), _seaRockQ, _seaRockS.set(size, size * flat, size * (0.7 + 0.5 * r2)));
    const n = mesh.count++;
    mesh.setMatrixAt(n, _seaRockM);
    _seaRockC.copy(SEA_ROCK_TONES[h1 % SEA_ROCK_TONES.length]).lerp(_seaRockTint, 0.5 * reef);
    mesh.setColorAt(n, _seaRockC);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function updateSeaRocks(active, rebuilt, at) {
  seaRocks.visible = active;
  if (active && rebuilt) layoutSeaRocks(at.x, at.z);
}
