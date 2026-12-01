// Low-poly cumulus drifting east to west with the trade winds (east = +x). A fixed set of clouds
// wraps around the player in a square field; shading is baked per face from the sun direction.

const CLOUDS = {
  count: 70,
  field: 9000,       // m, side of the wrapping square around the player
  altMin: 550,       // m
  altMax: 950,
  sizeMin: 70,       // m, cloud length
  sizeMax: 260,
  speed: 9,          // m/s westward
  variants: 5,
  lit: '#ffffff',
  shade: '#b9c9da',  // underside and faces turned from the sun
};

const cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const _cLit = new THREE.Color(CLOUDS.lit), _cShade = new THREE.Color(CLOUDS.shade), _cMix = new THREE.Color();

// Unit cloud: overlapping flattened blobs along x, flat bottom at y = 0, about 1 unit long.
function buildCloudProto(rng) {
  const pos = [];
  const blobs = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < blobs; i++) {
    const t = blobs === 1 ? 0 : i / (blobs - 1) - 0.5;
    const r = 0.16 + 0.14 * rng() * (1 - Math.abs(t));
    const g = new THREE.IcosahedronGeometry(1, 1);
    const a = g.attributes.position.array;
    const ox = t * 0.75, oz = (rng() - 0.5) * 0.25, oy = r * 0.35;
    for (let k = 0; k < a.length; k += 3) {
      pos.push(ox + a[k] * r * 1.3, Math.max(0, oy + a[k + 1] * r * 0.75), oz + a[k + 2] * r);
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
const clouds = Array.from({ length: CLOUDS.count }, () => ({
  mesh: cloudMeshes[Math.floor(cloudRng() * CLOUDS.variants)],
  x: cloudRng() * CLOUDS.field,
  z: cloudRng() * CLOUDS.field,
  y: rngRange(cloudRng, CLOUDS.altMin, CLOUDS.altMax),
  size: rngRange(cloudRng, CLOUDS.sizeMin, CLOUDS.sizeMax),
  yaw: (cloudRng() - 0.5) * 0.5, // mostly aligned with the wind
}));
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
      _cs.set(c.size, c.size * 0.55, c.size * 0.6),
    );
    c.mesh.setMatrixAt(c.mesh.count++, _cm);
  }
  for (const m of cloudMeshes) m.instanceMatrix.needsUpdate = true;
}
