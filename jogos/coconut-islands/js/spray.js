// Side spray at speed, ported from Namek (espirro.js). In profile each jet is a triangle
// anchored to the sea: short edge in front (rising water breaking into droplets and mist),
// leaning outward; long edge lying on the water, trailing back; height tapers to zero.
// Five walls per side at different angles give volume; a sixth, lying flat, is the foam bed.
// Sizes in h (eye height over the water).
const SPRAY = {
  minSpeed: 6,      // m/s; no spray below
  front: 1.2,       // start ahead of the eye (× h)
  side: 0.5,        // start off to the side (× h)
  length: 3.5,      // long edge, backward (× h)
  open: 1.2,        // lateral spread along it (× h)
  height: 0.9,      // short edge height (× h)
  mistPerSecond: 55,
  maxMist: 300,
  dropsPerSecond: 1900,
};
let sprayPower = 0;  // 0..1, smoothed
let sprayTarget = 0; // unsmoothed; drives the foam sound
const _dir = new THREE.Vector3(0, 0, -1);
const _side = new THREE.Vector3();
const _origin = new THREE.Vector3();

// ---------- water walls ----------
const SEG_U = 26, SEG_V = 7; // u: front -> back, v: sea -> top
const WALLS = [];
for (const side of [-1, 1]) {
  // [outward tilt (deg), lateral offset (× h), relative height, phase]
  [[18, 0.0, 1.15, 0.0], [30, 0.06, 1.05, 2.7], [42, 0.12, 0.95, 5.3], [54, 0.18, 0.85, 7.1], [66, 0.24, 0.75, 1.3],
   [88, 0.0, 1.1, 3.9]].forEach(([tilt, dSide, alt, phase]) => {
    WALLS.push({ side, tilt: tilt * Math.PI / 180, dSide, alt, phase: phase + (side > 0 ? 9 : 0), bed: tilt > 80 });
  });
}
const jetsGeo = new THREE.BufferGeometry();
{
  const perWall = (SEG_U + 1) * (SEG_V + 1);
  const uv = new Float32Array(WALLS.length * perWall * 2);
  const phase = new Float32Array(WALLS.length * perWall);
  const idx = [];
  WALLS.forEach((w, k) => {
    for (let i = 0; i <= SEG_U; i++) {
      for (let j = 0; j <= SEG_V; j++) {
        const v = k * perWall + i * (SEG_V + 1) + j;
        uv[v * 2] = i / SEG_U;
        uv[v * 2 + 1] = j / SEG_V;
        phase[v] = w.phase;
        if (i < SEG_U && j < SEG_V) {
          const a = v, b = v + 1, c = v + SEG_V + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
    }
  });
  jetsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WALLS.length * perWall * 3), 3));
  jetsGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  jetsGeo.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  jetsGeo.setIndex(idx);
}
const jetsUniforms = { time: { value: 0 }, power: { value: 0 }, lightTint: SKY_UNIFORMS.lightTint };
const jets = new THREE.Mesh(jetsGeo, new THREE.ShaderMaterial({
  uniforms: jetsUniforms,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float phase;
    varying vec2 vUv;
    varying float vPhase;
    void main() {
      vUv = uv;
      vPhase = phase;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform float time;
    uniform float power;
    uniform vec3 lightTint;
    varying vec2 vUv;
    varying float vPhase;
    float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float noise( vec2 p ) {
      vec2 i = floor( p ), f = fract( p );
      f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( h( i ), h( i + vec2( 1.0, 0.0 ) ), f.x ),
                  mix( h( i + vec2( 0.0, 1.0 ) ), h( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
    }
    void main() {
      #include <logdepthbuf_fragment>
      float u = vUv.x;
      float v = vUv.y;
      vec2 p = vec2( u * 5.0 - time * 3.5 + vPhase, v * 2.5 - time * 1.5 + vPhase );
      float n = noise( p * vec2( 1.0, 1.4 ) ) * 0.5
              + noise( p * 2.7 + time * 1.1 ) * 0.3
              + noise( p * 6.5 - time * 2.2 ) * 0.2;
      float front = smoothstep( 0.0, 0.14, u + ( n - 0.5 ) * 0.22 );
      float top = 1.0 - smoothstep( 0.6, 1.0, v + ( n - 0.5 ) * 0.6 );
      float tail = 1.0 - smoothstep( 0.7, 1.0, u );
      float foam = 1.0 - smoothstep( 0.0, 0.4, v + ( n - 0.5 ) * 0.25 );
      float body = 0.6 + 0.4 * smoothstep( 0.25, 0.7, n );
      float a = front * top * tail * min( 1.0, body + foam * 0.4 ) * power;
      if ( a < 0.01 ) discard;
      // Sea tint in the middle, white foam at the base.
      vec3 col = mix( vec3( 0.72, 0.92, 0.97 ), vec3( 0.98, 1.0, 1.0 ),
                      clamp( smoothstep( 0.25, 0.75, n ) + foam * 0.7, 0.0, 1.0 ) );
      gl_FragColor = vec4( col * lightTint, a );
    }`,
}));
jets.frustumCulled = false;
jets.renderOrder = 1;
jets.visible = false;
scene.add(jets);

// Wall point (u: short edge 0 -> end 1; v: sea 0 -> top 1).
function wallPoint(w, u, v, out) {
  const h = CONFIG.eyeHeight;
  const time = jetsUniforms.time.value;
  const fwd = h * (SPRAY.front - SPRAY.length * u);
  const lateral = h * (SPRAY.side + w.dSide * u + SPRAY.open * u + 0.15 * Math.sin(Math.PI * u));
  const wobble = 1 + 0.15 * Math.sin(time * 9 + u * 12 + w.phase);
  const alt = h * SPRAY.height * w.alt * Math.pow(1 - u, 0.8) * wobble * sprayPower * v;
  out.set(_origin.x, 0, _origin.z).addScaledVector(_dir, fwd).addScaledVector(_side, lateral * w.side);
  out.y += alt * Math.cos(w.tilt) + (w.bed ? 0.03 * h : 0);
  out.addScaledVector(_side, alt * Math.sin(w.tilt) * w.side);
  return out;
}

const _pp = new THREE.Vector3();
function buildJets() {
  const pos = jetsGeo.attributes.position.array;
  const perWall = (SEG_U + 1) * (SEG_V + 1);
  WALLS.forEach((w, k) => {
    for (let i = 0; i <= SEG_U; i++) {
      for (let j = 0; j <= SEG_V; j++) {
        wallPoint(w, i / SEG_U, j / SEG_V, _pp);
        const v = (k * perWall + i * (SEG_V + 1) + j) * 3;
        pos[v] = _pp.x; pos[v + 1] = _pp.y; pos[v + 2] = _pp.z;
      }
    }
  });
  jetsGeo.attributes.position.needsUpdate = true;
}

// ---------- particles (mist and droplets) ----------
function makeParticles(max) {
  return {
    max,
    pos: new Float32Array(max * 3),
    vel: new Float32Array(max * 3),
    life: new Float32Array(max),
    dur: new Float32Array(max),
    size: new Float32Array(max),
    alpha: new Float32Array(max),
    next: 0,
    pending: 0,
  };
}
const pointScale = { value: 1 };
function particleMesh(ps, sizeExpr, fragAlpha, order) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(ps.pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(ps.size, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(ps.alpha, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { scale: pointScale, lightTint: SKY_UNIFORMS.lightTint },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float size;
      attribute float alpha;
      uniform float scale;
      varying float vAlpha;
      void main() {
        vAlpha = alpha;
        vec4 mv = modelViewMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * mv;
        gl_PointSize = alpha > 0.0 ? ${sizeExpr} : 0.0;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform vec3 lightTint;
      varying float vAlpha;
      void main() {
        #include <logdepthbuf_fragment>
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        float a = ${fragAlpha} * vAlpha;
        if ( a < 0.005 ) discard;
        gl_FragColor = vec4( vec3( 0.97, 1.0, 1.0 ) * lightTint, a );
      }`,
  }));
  pts.frustumCulled = false;
  pts.renderOrder = order;
  scene.add(pts);
  return geo;
}
const mist = makeParticles(SPRAY.maxMist);
const mistGeo = particleMesh(mist, 'min( size * scale / -mv.z, 120.0 )', 'exp( -d * d * 3.5 ) * ( 1.0 - smoothstep( 0.8, 1.0, d ) )', 1);
const drops = makeParticles(2400);
const dropsGeo = particleMesh(drops, 'clamp( size * scale / -mv.z, 1.5, 14.0 )', '( 1.0 - smoothstep( 0.5, 1.0, d ) )', 2);

function spawn(ps, x, y, z, vx, vy, vz, dur, size) {
  const i = ps.next;
  ps.next = (i + 1) % ps.max;
  ps.pos[i * 3] = x; ps.pos[i * 3 + 1] = y; ps.pos[i * 3 + 2] = z;
  ps.vel[i * 3] = vx; ps.vel[i * 3 + 1] = vy; ps.vel[i * 3 + 2] = vz;
  ps.life[i] = ps.dur[i] = dur;
  ps.size[i] = size;
}

// Mist is born at the short edge, from base to top.
function spawnMist() {
  const w = WALLS[Math.floor(Math.random() * WALLS.length)];
  wallPoint(w, Math.random() * 0.2, Math.random(), _pp);
  const h = CONFIG.eyeHeight, v = jetski.vel;
  const out = h * (1 + Math.random() * 2);
  spawn(mist, _pp.x, _pp.y, _pp.z,
    _side.x * out * w.side + v.x * 0.6, h * (0.5 + Math.random()), _side.z * out * w.side + v.z * 0.6,
    0.8 + Math.random() * 0.9, h * (0.2 + Math.random() * 0.3));
}

// Droplets and foam flecks jump off the short edge and the top, then fall.
function spawnDrop() {
  const w = WALLS[Math.floor(Math.random() * WALLS.length)];
  if (Math.random() < 0.5) wallPoint(w, Math.random() * 0.15, Math.random(), _pp);
  else wallPoint(w, Math.random() * 0.7, 0.8 + Math.random() * 0.2, _pp);
  const h = CONFIG.eyeHeight, v = jetski.vel;
  const out = h * (1.5 + Math.random() * 4);
  const mess = h * 2;
  spawn(drops, _pp.x, _pp.y, _pp.z,
    _side.x * out * w.side + (Math.random() - 0.5) * mess + v.x * 0.8,
    h * (1 + Math.random() * 3.5),
    _side.z * out * w.side + (Math.random() - 0.5) * mess + v.z * 0.8,
    0.35 + Math.random() * 0.5,
    h * (Math.random() < 0.8 ? 0.02 + Math.random() * 0.03 : 0.06 + Math.random() * 0.06));
}

function updateDrops(dt) {
  if (sprayPower > 0.05) {
    drops.pending += SPRAY.dropsPerSecond * sprayPower * dt;
    while (drops.pending >= 1) { drops.pending -= 1; spawnDrop(); }
  } else drops.pending = 0;
  for (let i = 0; i < drops.max; i++) {
    if (drops.life[i] <= 0) { drops.alpha[i] = 0; continue; }
    drops.life[i] -= dt;
    drops.vel[i * 3 + 1] -= 9.8 * dt;
    drops.pos[i * 3] += drops.vel[i * 3] * dt;
    drops.pos[i * 3 + 1] += drops.vel[i * 3 + 1] * dt;
    drops.pos[i * 3 + 2] += drops.vel[i * 3 + 2] * dt;
    if (drops.life[i] <= 0 || drops.pos[i * 3 + 1] < 0) { drops.life[i] = 0; drops.alpha[i] = 0; continue; }
    drops.alpha[i] = Math.min(1, drops.life[i] / drops.dur[i] * 2.5) * 0.9;
  }
  dropsGeo.attributes.position.needsUpdate = true;
  dropsGeo.attributes.size.needsUpdate = true;
  dropsGeo.attributes.alpha.needsUpdate = true;
}

function updateMist(dt) {
  if (sprayPower > 0.05) {
    mist.pending += SPRAY.mistPerSecond * sprayPower * dt;
    while (mist.pending >= 1) { mist.pending -= 1; spawnMist(); }
  } else mist.pending = 0;
  const damp = Math.exp(-1.2 * dt);
  for (let i = 0; i < mist.max; i++) {
    if (mist.life[i] <= 0) { mist.alpha[i] = 0; continue; }
    mist.life[i] -= dt;
    if (mist.life[i] <= 0) { mist.alpha[i] = 0; continue; }
    mist.vel[i * 3] *= damp;
    mist.vel[i * 3 + 2] *= damp;
    mist.vel[i * 3 + 1] -= 1 * dt;
    mist.pos[i * 3] += mist.vel[i * 3] * dt;
    mist.pos[i * 3 + 1] = Math.max(0.05, mist.pos[i * 3 + 1] + mist.vel[i * 3 + 1] * dt);
    mist.pos[i * 3 + 2] += mist.vel[i * 3 + 2] * dt;
    const t = mist.life[i] / mist.dur[i]; // 1 = new, 0 = end
    mist.alpha[i] = Math.min(1, (1 - t) * 6) * t * 0.24; // fast in, slow out
    mist.size[i] += dt * CONFIG.eyeHeight * 0.6;
  }
  mistGeo.attributes.position.needsUpdate = true;
  mistGeo.attributes.size.needsUpdate = true;
  mistGeo.attributes.alpha.needsUpdate = true;
}

function updateSpray(dt) {
  if (!(dt > 0)) return;
  const j = CONFIG.jetski;
  const eye = eyePosition();
  _origin.copy(eye);
  jetskiForward(_dir);
  _side.set(-_dir.z, 0, _dir.x);

  // Grows with speed (full at dash top speed); carving adds some.
  const speed = Math.max(0, jetski.speed);
  sprayTarget = speed > SPRAY.minSpeed
    ? Math.min(1, (speed - SPRAY.minSpeed) / (j.speedDash - SPRAY.minSpeed) + Math.abs(jetski.steer) * 0.2)
    : 0;
  sprayPower = smoothTo(sprayPower, sprayTarget, sprayTarget > sprayPower ? 6 : 3, dt);

  jetsUniforms.time.value += dt;
  jetsUniforms.power.value = sprayPower;
  jets.visible = sprayPower > 0.01;
  if (jets.visible) buildJets();

  pointScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  updateDrops(dt);
  updateMist(dt);
}
