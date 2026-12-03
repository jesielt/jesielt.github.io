// Shrubs lining bush banks: clumps of low-poly blobs, seeded prototypes drawn as instanced tiles.

const BUSH = {
  variants: 5,
  step: 2.2,       // m of shore between placements
  bandMax: 14,     // m inland the shrubs reach
  sizeMin: 0.6,    // m, clump radius
  sizeMax: 1.8,
  tile: 250,
  drawDist: 900,
};

const bushMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
bushMat.userData.shadow = 'bushes';
let bushProtos = null;

// Unit clump: 3–6 blobs, flat-ish bottom at y = 0, about 1 m radius.
function buildBushProto(v) {
  const rng = makeRng(hash3(WORLD_SEED, 0xb05, v));
  const pos = [], col = [];
  const tones = [new THREE.Color(CONFIG.colors.bush), new THREE.Color(CONFIG.colors.bush2)];
  const blobs = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < blobs; i++) {
    const a = rng() * TAU, d = rng() * 0.55, r = rngRange(rng, 0.35, 0.6);
    const ox = Math.cos(a) * d, oz = Math.sin(a) * d, oy = r * rngRange(rng, 0.5, 0.9);
    const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position.array;
    const c = tones[Math.floor(rng() * 2)].clone().multiplyScalar(rngRange(rng, 0.85, 1.1));
    for (let k = 0; k < p.length; k += 3) {
      pos.push(ox + p[k] * r, Math.max(0, oy + p[k + 1] * r * 0.85), oz + p[k + 2] * r);
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bp = new THREE.Vector3(), _bs = new THREE.Vector3();
const _bUp = new THREE.Vector3(0, 1, 0);

function buildIslandBushes(isl) {
  if (!bushProtos) bushProtos = Array.from({ length: BUSH.variants }, (_, v) => buildBushProto(v));
  const rng = makeRng(hash3(isl.ix, isl.iz, 0xb05 ^ WORLD_SEED));
  const items = [];
  let th = 0;
  while (th < TAU) {
    const r = tabAt(isl.rTab, th);
    th += BUSH.step / r;
    if (tabAt(isl.uTab, th) < 0.5) continue;
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const s = 0.4 + BUSH.bandMax * rng() ** 1.6; // denser by the water
      const a = th + (rng() - 0.5) * BUSH.step / r, d = tabAt(isl.rTab, a) - s;
      const x = isl.cx + Math.cos(a) * d, z = isl.cz + Math.sin(a) * d;
      const h = probeIsland(isl, x, z);
      if (h < 0.15) continue;
      const size = rngRange(rng, BUSH.sizeMin, BUSH.sizeMax);
      _bq.setFromAxisAngle(_bUp, rng() * TAU);
      _bm.compose(_bp.set(x, (surfaceTri(isl, x, z) >= 0 ? surfaceAt.y : h) - 0.1, z), // drawn faces, as trees.js
        _bq, _bs.set(size, size * rngRange(rng, 0.7, 1.1), size));
      items.push({ geo: bushProtos[Math.floor(rng() * BUSH.variants)], m: _bm.clone(), x, z });
    }
  }
  return chunkedInstances(isl, items, BUSH.tile, BUSH.drawDist, bushMat);
}
