// Surf on rocky shores: two layers of soft mist thrown up on each wave hit (a tall spray burst at
// impact, then a thicker low foam that lingers), animated on the GPU with no collision, and the
// CPU twin of the wave cycle for the surf sound.

const SURF = {
  hearDist: 90,     // m, surf sound range
  fadeDist: 600,    // m, mist fades out by here
  layers: [
    // Spray: bursts right at impact, mostly below ~2 m.
    { spacing: 1.4, perSpot: 2, out: 1.5, alpha: 0.85, delay: 0, lag: 0.04, linger: 0.45, rest: 0,
      size: [2.5, 3.5], lift: 0.2, rise: [0.4, 1.6], swell: 1.1, color: '0.96, 0.98, 1.0', order: 1 },
    // Foam: follows ~0.5–0.9 s later, low and dense, lingers and leaves a thin lace between waves.
    { spacing: 1.0, perSpot: 2, out: 1.2, alpha: 0.9, delay: 0.09, lag: 0.08, linger: 0.7, rest: 0.05,
      size: [1.2, 2.0], lift: 0.05, rise: [0.15, 0.7], swell: 0.9, color: '1.0, 1.0, 1.0', order: 2 },
  ],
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

const surfMats = [];

function surfMistMaterial(L) {
  const f = v => v.toFixed(3);
  return new THREE.ShaderMaterial({
    uniforms: { surfTime: oceanUniforms.time, scale: pointScale, lightTint: SKY_UNIFORMS.lightTint },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${NOISE_GLSL}
      attribute float seed;
      uniform float surfTime;
      uniform float scale;
      varying float vAlpha;
      void main() {
        float ph = fract( surfPhase( position.xz, surfTime ) - ${f(L.delay)} - seed * ${f(L.lag)} );
        float billow = smoothstep( 0.0, 0.4, ph );
        // Most sprites stay low; a few drift higher.
        vec3 p = position + vec3( 0.0, ${f(L.lift)} + billow * ( ${f(L.rise[0])} + ${f(L.rise[1])} * seed * seed ), 0.0 );
        vec4 mv = viewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * mv;
        float size = ( ${f(L.size[0])} + ${f(L.size[1])} * seed ) * ( 0.5 + ${f(L.swell)} * billow );
        float env = smoothstep( 0.0, 0.05, ph ) * ( 1.0 - smoothstep( 0.12, ${f(L.linger)}, ph ) );
        // Size 0 while invisible; capped up close to limit overdraw.
        gl_PointSize = env + ${f(L.rest)} > 0.001 ? min( size * scale / -mv.z, 220.0 ) : 0.0;
        vAlpha = max( env, ${f(L.rest)} ) * ${f(L.alpha)} * ( 1.0 - smoothstep( ${f(SURF.fadeDist * 0.5)}, ${f(SURF.fadeDist)}, -mv.z ) );
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform vec3 lightTint;
      varying float vAlpha;
      void main() {
        #include <logdepthbuf_fragment>
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        float a = vAlpha * exp( -d * d * 2.2 ) * ( 1.0 - smoothstep( 0.8, 1.0, d ) );
        if ( a < 0.004 ) discard;
        gl_FragColor = vec4( vec3( ${L.color} ) * lightTint, a );
      }`,
  });
}

// One sprite cloud per layer along the rock's waterline, scattered a little out to sea.
function buildSurfFoam(isl) {
  const rng = makeRng(hash3(isl.ix, isl.iz, 0x5f0a ^ WORLD_SEED));
  const g = new THREE.Group();
  SURF.layers.forEach((L, n) => {
    if (!surfMats[n]) surfMats[n] = surfMistMaterial(L);
    const pos = [], seed = [];
    let th = 0;
    while (th < TAU) {
      const r = tabAt(isl.rTab, th);
      th += L.spacing / r;
      const edge = surfEdgeAt(isl, th);
      if (Number.isNaN(edge)) continue;
      for (let k = 0; k < L.perSpot; k++) {
        const a = th + (rng() - 0.5) * L.spacing / r, d = r + edge + rng() * L.out;
        pos.push(isl.cx + Math.cos(a) * d, 0, isl.cz + Math.sin(a) * d);
        seed.push(rng());
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    const pts = new THREE.Points(geo, surfMats[n]);
    pts.frustumCulled = false; // spread around the whole island
    pts.renderOrder = L.order;
    g.add(pts);
  });
  return g;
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
