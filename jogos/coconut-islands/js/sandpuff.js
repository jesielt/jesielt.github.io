// Small bursts of sand grains (a crab digging in or out): short ballistic flight, fading out.

const SAND_PUFF = {
  max: 300,        // grains at once
  life: [0.5, 0.9], // s
  speed: [0.5, 1.4], // m/s sideways
  rise: [1.4, 2.6],  // m/s upward
  gravity: 7,      // m/s²
  size: 0.07,      // m
  color: '#b8935a', // darker than dry sand, so the grains read against the beach
};

const sandPuff = {
  grains: [], // { x, y, z, vx, vy, vz, t, life }
  pos: new Float32Array(SAND_PUFF.max * 3),
  alpha: new Float32Array(SAND_PUFF.max),
};

const sandPuffGeo = new THREE.BufferGeometry();
sandPuffGeo.setAttribute('position', new THREE.BufferAttribute(sandPuff.pos, 3));
sandPuffGeo.setAttribute('alpha', new THREE.BufferAttribute(sandPuff.alpha, 1));
const sandPuffPoints = new THREE.Points(sandPuffGeo, new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(SAND_PUFF.color) }, size: { value: SAND_PUFF.size }, lightTint: SKY_UNIFORMS.lightTint },
  // The renderer uses a logarithmic depth buffer: without its chunks the grains test against the
  // wrong depth and hide under the sand.
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float alpha;
    varying float vAlpha;
    uniform float size;
    void main() {
      vAlpha = alpha;
      vec4 mv = modelViewMatrix * vec4( position, 1.0 );
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp( size * 900.0 / -mv.z, 1.5, 12.0 );
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform vec3 color;
    uniform vec3 lightTint;
    varying float vAlpha;
    void main() {
      #include <logdepthbuf_fragment>
      if ( length( gl_PointCoord - 0.5 ) > 0.5 ) discard;
      gl_FragColor = vec4( color * lightTint, vAlpha );
    }`,
  transparent: true,
  depthWrite: false,
}));
sandPuffPoints.frustumCulled = false;
scene.add(sandPuffPoints);

// `n` grains thrown up and out from (x, y, z).
function spawnSandPuff(x, y, z, n) {
  const S = SAND_PUFF;
  for (let i = 0; i < n && sandPuff.grains.length < S.max; i++) {
    const a = Math.random() * TAU, v = rngRange(Math.random, ...S.speed);
    sandPuff.grains.push({ x, y, z, vx: Math.cos(a) * v, vy: rngRange(Math.random, ...S.rise), vz: Math.sin(a) * v,
      t: 0, life: rngRange(Math.random, ...S.life) });
  }
}

function updateSandPuff(dt) {
  const G = sandPuff.grains;
  for (let i = G.length - 1; i >= 0; i--) {
    const g = G[i];
    g.t += dt;
    if (g.t >= g.life) { G.splice(i, 1); continue; }
    g.vy -= SAND_PUFF.gravity * dt;
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
  }
  for (let i = 0; i < G.length; i++) {
    const g = G[i];
    sandPuff.pos[i * 3] = g.x; sandPuff.pos[i * 3 + 1] = g.y; sandPuff.pos[i * 3 + 2] = g.z;
    sandPuff.alpha[i] = 1 - g.t / g.life;
  }
  sandPuffGeo.setDrawRange(0, G.length);
  sandPuffGeo.attributes.position.needsUpdate = true;
  sandPuffGeo.attributes.alpha.needsUpdate = true;
}
