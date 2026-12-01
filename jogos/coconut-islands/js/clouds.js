// Low-poly cumulus drifting east to west with the trade winds (east = +x). A fixed set of clouds
// wraps around the player in a square field; shading is baked per face from the sun direction.

const CLOUDS = {
  count: 90,
  field: 9000,       // m, side of the wrapping square around the player
  altMin: 500,       // m
  altMax: 1100,
  sizeMin: 30,       // m, cloud length; skewed toward small, a few large banks
  sizeMax: 900,
  sizeSkew: 2.4,
  clump: 0.45,       // chance a cloud forms next to the previous one
  speed: 9,          // m/s westward
  variants: 8,
  lit: '#ffffff',
  shade: '#b9c9da',  // underside and faces turned from the sun
};

const cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const _cLit = new THREE.Color(CLOUDS.lit), _cShade = new THREE.Color(CLOUDS.shade), _cMix = new THREE.Color();

// Unit cloud: overlapping flattened blobs along x, flat bottom at y = 0, about 1 unit long.
function buildCloudProto(rng) {
  const pos = [];
  const blobs = 3 + Math.floor(rng() * 9);
  const tall = rngRange(rng, 0.6, 1.5); // flat streaks to towering heaps
  for (let i = 0; i < blobs; i++) {
    const t = i / (blobs - 1) - 0.5;
    const r = (0.1 + 0.2 * rng()) * (1 - 0.8 * Math.abs(t)) * (4 / Math.max(4, blobs)) ** 0.4;
    const g = new THREE.IcosahedronGeometry(1, 1);
    const a = g.attributes.position.array;
    const ox = t * 0.8 + (rng() - 0.5) * 0.1, oz = (rng() - 0.5) * 0.35, oy = r * 0.35 * tall;
    for (let k = 0; k < a.length; k += 3) {
      pos.push(ox + a[k] * r * 1.3, Math.max(0, oy + a[k + 1] * r * 0.75 * tall), oz + a[k + 2] * r);
    }
    g.dispose();
  }
  // Baked light: flat colour per face from its normal against the sun.
  const col = [], n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let k = 0; k < pos.length; k += 9) {
    u.set(pos[k + 3] - pos[k], pos[k + 4] - pos[k + 1], pos[k + 5] - pos[k + 2]);
    v.set(pos[k + 6] - pos[k], pos[k + 7] - pos[k + 1], pos[k + 8] - pos[k + 2]);
    n.crossVectors(u, v).normalize();
    const light = Math.min(1, Math.max(0, 0.55 + 0.45 * n.dot(SUN_DIR) + 0.25 * n.y));
    _cMix.copy(_cShade).lerp(_cLit, light);
    for (let q = 0; q < 3; q++) col.push(_cMix.r, _cMix.g, _cMix.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

const cloudRng = makeRng(hash3(WORLD_SEED, 0xc10d, 7));
const cloudMeshes = Array.from({ length: CLOUDS.variants }, () => {
  const m = new THREE.InstancedMesh(buildCloudProto(cloudRng), cloudMat, CLOUDS.count);
  m.count = 0;
  m.frustumCulled = false; // instances move every frame around the player
  scene.add(m);
  return m;
});
const clouds = [];
for (let i = 0; i < CLOUDS.count; i++) {
  const prev = clouds[i - 1], size = CLOUDS.sizeMin + (CLOUDS.sizeMax - CLOUDS.sizeMin) * cloudRng() ** CLOUDS.sizeSkew;
  const near = prev && cloudRng() < CLOUDS.clump;
  clouds.push({
    mesh: cloudMeshes[Math.floor(cloudRng() * CLOUDS.variants)],
    x: near ? prev.x + (cloudRng() - 0.3) * (prev.size + size) : cloudRng() * CLOUDS.field,
    z: near ? prev.z + (cloudRng() - 0.5) * (prev.size + size) * 0.6 : cloudRng() * CLOUDS.field,
    y: near ? prev.y + (cloudRng() - 0.5) * 80 : rngRange(cloudRng, CLOUDS.altMin, CLOUDS.altMax),
    size,
    wide: rngRange(cloudRng, 0.35, 0.9),  // width / length
    high: rngRange(cloudRng, 0.3, 0.75),  // height / length
    yaw: (cloudRng() - 0.5) * 0.6,        // mostly aligned with the wind
  });
}
let cloudDrift = 0;
const _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _cp = new THREE.Vector3(), _cs = new THREE.Vector3();
const _cUp = new THREE.Vector3(0, 1, 0);

// Coordinate wrapped into [-field/2, field/2) around c.
function wrapAround(v, c) {
  const F = CLOUDS.field;
  return c + ((((v - c) % F) + F * 1.5) % F) - F / 2;
}

function updateClouds(dt, eye) {
  cloudDrift += CLOUDS.speed * dt;
  for (const m of cloudMeshes) m.count = 0;
  for (const c of clouds) {
    _cq.setFromAxisAngle(_cUp, c.yaw);
    _cm.compose(
      _cp.set(wrapAround(c.x - cloudDrift, eye.x), c.y, wrapAround(c.z, eye.z)),
      _cq,
      _cs.set(c.size, c.size * c.high, c.size * c.wide),
    );
    c.mesh.setMatrixAt(c.mesh.count++, _cm);
  }
  for (const m of cloudMeshes) m.instanceMatrix.needsUpdate = true;
}
