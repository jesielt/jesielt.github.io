// Surf on rocky shores: foam puffs with volume that swell and rise up the rock on each wave hit
// (animated on the GPU, no collision), and the CPU twin of the wave cycle for the surf sound.

const SURF = {
  spacing: 1.1,     // m of shore between puff spots
  perSpot: 4,
  tile: 200,
  drawDist: 700,
  hearDist: 90,     // m, surf sound range
};

// Same cycle as surfPhase / surfHit in ocean.js NOISE_GLSL.
function surfPhase(x, z, t) {
  const off = 0.5 + 0.25 * Math.sin(x * 0.011 + 1.7) + 0.25 * Math.sin(z * 0.013 + 0.4);
  const v = (t + off * 11) / 5.5;
  return v - Math.floor(v);
}
function surfHit(ph) {
  return smooth01(0, 0.05, ph) * (1 - smooth01(0.12, 0.45, ph));
}

// Rock waterline offset (m seaward of the shore) at angle th, from the lagoon's samples; NaN if none.
function surfEdgeAt(isl, th) {
  const E = isl.surfEdges;
  if (!E) return NaN;
  let u = (th / TAU) % 1;
  if (u < 0) u += 1;
  u *= E.length;
  const i = Math.floor(u) % E.length, j = (i + 1) % E.length, f = u - Math.floor(u);
  if (Number.isNaN(E[i])) return E[j];
  if (Number.isNaN(E[j])) return E[i];
  return E[i] + (E[j] - E[i]) * f;
}

const surfMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9aaab6, flatShading: true }); // soft facets, not ice
surfMat.onBeforeCompile = shader => {
  shader.uniforms.surfTime = oceanUniforms.time;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      uniform float surfTime;
      ${NOISE_GLSL}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      // Puff centre in the world. Each puff lags a little; most stay low and big, a few are
      // thrown high and small. Local +z points out to sea.
      vec2 pw = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xz;
      float seed = hash( pw ), seed2 = hash( pw + 17.0 ), high = seed2 * seed2;
      float ph = fract( surfPhase( pw, surfTime ) - seed * 0.12 );
      float hit = surfHit( ph );
      float rise = smoothstep( 0.0, 0.16, ph ) * ( 1.0 - smoothstep( 0.16, 0.5, ph ) );
      float size = 0.1 + 0.04 * sin( surfTime * 2.3 + seed * 40.0 ) + hit * ( 0.2 + 0.45 * seed ) * ( 1.0 - 0.6 * high );
      transformed *= size;
      transformed.y *= 1.0 + rise * 0.8; // stretched while thrown up
      transformed.y += rise * ( 0.3 + 3.0 * high ) + size * 0.25 - 0.1;
      transformed.z += rise * ( 0.2 + 0.8 * seed2 );`);
};

let surfGeo = null;

// Puffs hug the rock's waterline, a few per spot, scattered a little out to sea.
function buildSurfFoam(isl) {
  if (!surfGeo) {
    surfGeo = new THREE.IcosahedronGeometry(1, 0);
    surfGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 3.5); // covers the swell
  }
  const rng = makeRng(hash3(isl.ix, isl.iz, 0x5f0a ^ WORLD_SEED));
  const items = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let th = 0;
  while (th < TAU) {
    const r = tabAt(isl.rTab, th);
    th += SURF.spacing / r;
    const edge = surfEdgeAt(isl, th);
    if (Number.isNaN(edge)) continue;
    for (let k = 0; k < SURF.perSpot; k++) {
      const a = th + (rng() - 0.5) * SURF.spacing / r, d = r + edge - 0.3 + rng() * 1.6;
      const x = isl.cx + Math.cos(a) * d, z = isl.cz + Math.sin(a) * d;
      q.setFromAxisAngle(up, Math.atan2(Math.cos(a), Math.sin(a)) + (rng() - 0.5) * 0.6); // local +z to sea
      items.push({ geo: surfGeo, m: new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q, one), x, z });
    }
  }
  return chunkedInstances(isl, items, SURF.tile, SURF.drawDist, surfMat);
}

// Surf loudness (0..1) and brightness (0..1) heard at (x, z): wave hits on nearby rock, by distance.
function surfLevel(x, z, t) {
  const isl = islandAt(x, z);
  if (!isl || !isl.surfEdges) return [0, 0];
  const th0 = Math.atan2(z - isl.cz, x - isl.cx), r0 = tabAt(isl.rTab, th0);
  let level = 0, bright = 0;
  for (let k = -10; k <= 10; k++) {
    const th = th0 + k * 6 / r0, edge = surfEdgeAt(isl, th);
    if (Number.isNaN(edge)) continue;
    const d = tabAt(isl.rTab, th) + edge;
    const px = isl.cx + Math.cos(th) * d, pz = isl.cz + Math.sin(th) * d;
    const dist = Math.hypot(px - x, pz - z);
    if (dist > SURF.hearDist) continue;
    const ph = surfPhase(px, pz, t), hit = surfHit(ph), att = 1 / (1 + (dist / 14) ** 2);
    level += hit * att;
    bright = Math.max(bright, hit * att * (1 - smooth01(0.1, 0.45, ph)));
  }
  return [Math.min(1, level * 0.6), Math.min(1, bright * 1.5)];
}
