// Puffins on tall cliffs. Seeded colonies of nests on the cliff top; the birds sit by them, fly off
// when the walker comes close, and now and then fly out to sea, plunge in to fish, float a while and
// come back. Low, grunting "arr" calls. Only colonies near the eye are simulated.

const PUFFIN = {
  max: 90,            // birds at once
  wake: 400,          // m from the eye to a colony: colonies show from a jet ski passing offshore
  sleep: 460,
  scare: [5, 12],     // m, tame and wary islands
  speed: 8,           // m/s in flight
  fish: [15, 50],     // s between fishing trips
  call: [2, 8],       // s between calls of a colony
  callDist: 80,       // m
  callVol: 0.16,
  scale: 1.5,         // model size factor
  launch: [6, 4],     // m out and up to the first waypoint (~34°): clears the cliff lip
  clearance: 0.6,     // m, lowest flight above the ground away from the nest
};

// Puffin ~0.39 m tall. Built along a body axis `a` (feet to crown) with `f` toward the belly:
// sitting maps a to +y and f to +z; flying lays a along +z (head first) with the belly down.
function buildPuffinGeo(flying) {
  const pos = [], col = [], wing = [];
  const map = flying ? (x, a, f) => [x, -f, a - 0.18] : (x, a, f) => [x, a, f];
  const tri = (p, q, r, k, w = 0) => {
    for (const v of [p, q, r]) { pos.push(...map(...v)); col.push(k.r, k.g, k.b); wing.push(w); }
  };
  const C = h => new THREE.Color(h);
  const white = C('#f1eee4'), black = C('#1e1d23'), red = C('#e0502a'), yellow = C('#f0a434'), orange = C('#ee7a2e');
  // Body and head: 8-sided loft. [a, radius, belly offset]
  const rings = [[0.02, 0.015, 0], [0.07, 0.07, 0.01], [0.15, 0.08, 0.01], [0.22, 0.06, 0], [0.255, 0.05, 0.005],
    [0.31, 0.055, 0.01], [0.36, 0.045, 0.005], [0.385, 0.01, 0]];
  const pt = (rg, k) => { const p = k / 8 * TAU; return [Math.sin(p) * rg[1], rg[0], Math.cos(p) * rg[1] + rg[2]]; };
  const shade = (a, phi) => {
    const side = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
    if (a < 0.25) return side < 1.0 ? white : black;
    return a < 0.355 && side > 0.6 && side < 2.2 ? white : black; // white cheeks, black crown and collar
  };
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < 8; k++) {
      const p0 = pt(rings[i], k), p1 = pt(rings[i], k + 1), q0 = pt(rings[i + 1], k), q1 = pt(rings[i + 1], k + 1);
      const c = shade((rings[i][0] + rings[i + 1][0]) / 2, (k + 0.5) / 8 * TAU);
      tri(p0, p1, q1, c);
      tri(p0, q1, q0, c);
    }
  }
  // Beak: a tall wedge, red above and yellow below.
  const lt = [-0.022, 0.335, 0.045], rt = [0.022, 0.335, 0.045], lb = [-0.022, 0.285, 0.045], rb = [0.022, 0.285, 0.045];
  const tip = [0, 0.302, 0.115];
  tri(lt, rt, tip, red); tri(lb, rb, tip, yellow); tri(lt, lb, tip, red); tri(rt, rb, tip, red);
  for (const s of [1, -1]) {
    tri([s * 0.051, 0.344, 0.02], [s * 0.051, 0.33, 0.032], [s * 0.051, 0.33, 0.008], black); // eye
    tri([s * 0.03, 0.005, -0.01], [s * 0.05, 0.005, 0.06], [s * 0.01, 0.005, 0.06], orange); // foot
    if (flying) tri([s * 0.05, 0.21, 0], [s * 0.05, 0.12, 0], [s * 0.3, 0.15, -0.01], black, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  if (flying) {
    g.setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
    g.setAttribute('aWing', new THREE.InstancedBufferAttribute(new Float32Array(PUFFIN.max * 2), 2)); // phase, beat
  }
  return g;
}

// Burrow: dark hole in a ring of dry grass.
function buildNestGeo() {
  const pos = [], col = [];
  const tri = (p, q, r, k) => { for (const v of [p, q, r]) { pos.push(...v); col.push(k.r, k.g, k.b); } };
  const hole = new THREE.Color('#2b1f17'), straw = new THREE.Color('#b59a5a'), dry = new THREE.Color('#8f7a45');
  for (let k = 0; k < 7; k++) {
    const a0 = k / 7 * TAU, a1 = (k + 1) / 7 * TAU;
    const i0 = [Math.cos(a0) * 0.13, 0.05, Math.sin(a0) * 0.13], i1 = [Math.cos(a1) * 0.13, 0.05, Math.sin(a1) * 0.13];
    const o0 = [Math.cos(a0) * 0.32, 0, Math.sin(a0) * 0.32], o1 = [Math.cos(a1) * 0.32, 0, Math.sin(a1) * 0.32];
    tri([0, 0.01, 0], i1, i0, hole);
    tri(i0, i1, o1, k % 2 ? straw : dry);
    tri(i0, o1, o0, k % 2 ? dry : straw);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const puffinMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const puffinFlyMat = puffinMat.clone();
puffinFlyMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = 'uniform float time;\nattribute float wing;\nattribute vec2 aWing;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    transformed.y += sin( time * 18.0 + aWing.x ) * ( abs( position.x ) - 0.05 ) * 0.9 * aWing.y * wing;
  `);
};

const puffinSitMesh = new THREE.InstancedMesh(buildPuffinGeo(false), puffinMat, PUFFIN.max);
const puffinFlyMesh = new THREE.InstancedMesh(buildPuffinGeo(true), puffinFlyMat, PUFFIN.max);
const nestMesh = new THREE.InstancedMesh(buildNestGeo(), puffinMat, PUFFIN.max);
for (const m of [puffinSitMesh, puffinFlyMesh, nestMesh]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; scene.add(m); }

// Seeded colonies on the island's tallest cliff runs.
function puffinColonies(isl) {
  if (isl.puffinColonies) return isl.puffinColonies;
  const f = islandFauna(isl), list = [], P = FAUNA.puffin;
  isl.puffinColonies = list;
  if (!f.puffins) return list;
  const spots = [];
  for (let k = 0; k < TAB; k++) {
    const th = k / TAB * TAU;
    if (cliffShare(isl, th) > 0.85 && tabAt(isl.cTab, th) >= P.minCliff) spots.push(th);
  }
  if (!spots.length) return list;
  const range = isl.puffinRange || P.colonies;
  const rng = makeRng(f.salt ^ 0x9f1f), n = Math.floor(rngRange(rng, range[0], range[1] + 1));
  for (let c = 0; c < n; c++) {
    const th = spots[Math.floor(rng() * spots.length)], r = tabAt(isl.rTab, th);
    const count = Math.floor(rngRange(rng, P.size[0], P.size[1] + 1)), nests = [];
    for (let i = 0; i < Math.ceil(count / 2); i++) {
      const a = th + (rng() - 0.5) * 14 / r, d = tabAt(isl.rTab, a) - rngRange(rng, 0.8, 2.5);
      nests.push({ x: isl.cx + Math.cos(a) * d, z: isl.cz + Math.sin(a) * d, y: 0, yaw: rng() * TAU });
    }
    // Shore normal from the radius slope: off radial where the coast runs at a slant.
    const dr = (tabAt(isl.rTab, th + 0.01) - tabAt(isl.rTab, th - 0.01)) / 0.02;
    const nx = r * Math.cos(th) + dr * Math.sin(th), nz = r * Math.sin(th) - dr * Math.cos(th);
    list.push({ isl, th, sea: Math.atan2(nx, nz), x: isl.cx + Math.cos(th) * r, z: isl.cz + Math.sin(th) * r, count, nests, birds: null, callT: 0 });
  }
  return list;
}

const colonies = []; // active
const _pufIsl = [];
let puffinScan = 0, puffinBirds = 0;

function wakeColony(col) {
  const out = col.sea; // yaw facing the sea
  for (const n of col.nests) n.y = surfaceHeight(n.x, n.z);
  col.birds = Array.from({ length: col.count }, (_, i) => {
    const n = col.nests[i % col.nests.length], a = Math.random() * TAU, d = 0.3 + Math.random() * 0.3;
    const x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d;
    const home = { x, y: surfaceHeight(x, z), z };
    return {
      home, pos: new THREE.Vector3(home.x, home.y, home.z), vel: new THREE.Vector3(), goal: new THREE.Vector3(),
      mode: 'sit', plan: '', t: rngRange(Math.random, 2, PUFFIN.fish[1]), look: out + (Math.random() - 0.5) * 1.2,
      sea: out, ph: Math.random() * TAU,
    };
  });
  col.callT = rngRange(Math.random, PUFFIN.call[0], PUFFIN.call[1]);
  puffinBirds += col.count;
  colonies.push(col);
}

function scanPuffins(eye) {
  for (let i = colonies.length - 1; i >= 0; i--) {
    const c = colonies[i];
    if (!c.isl.group || Math.hypot(c.x - eye.x, c.z - eye.z) > PUFFIN.sleep) {
      puffinBirds -= c.count;
      c.birds = null;
      colonies.splice(i, 1);
    }
  }
  for (const isl of faunaIslandsNear(eye.x, eye.z, PUFFIN.wake, _pufIsl)) {
    for (const c of puffinColonies(isl)) {
      if (c.birds || puffinBirds + c.count > PUFFIN.max) continue;
      if (Math.hypot(c.x - eye.x, c.z - eye.z) < PUFFIN.wake) wakeColony(c);
    }
  }
}

// Point over the sea off the colony: `dist` m out, `y` m high.
function seaPoint(b, dist, y) {
  const s = b.sea + (Math.random() - 0.5) * 0.6;
  return b.goal.set(b.home.x + Math.sin(s) * dist, y, b.home.z + Math.cos(s) * dist);
}

// Waypoint straight out to sea and above the nest, PUFFIN.launch away.
function launchPoint(b) {
  const [out, up] = PUFFIN.launch;
  return b.goal.set(b.home.x + Math.sin(b.sea) * out, b.home.y + up, b.home.z + Math.cos(b.sea) * out);
}

// Leaves the nest seaward and climbing; the trip (`plan`) starts at the launch point.
function takeOff(b, plan) {
  b.mode = 'fly';
  b.plan = 'launch';
  b.after = plan;
  b.vel.set(Math.sin(b.sea) * 2, 2, Math.cos(b.sea) * 2);
  launchPoint(b);
}

function startTrip(b) {
  b.plan = b.after;
  if (b.plan === 'fish') seaPoint(b, rngRange(Math.random, 20, 45), 5);
  else seaPoint(b, rngRange(Math.random, 25, 45), b.home.y + 4);
}

// Back by the launch point, then down to the nest at the same steep angle.
function goHome(b) {
  b.mode = 'fly';
  b.plan = 'approach';
  launchPoint(b);
}

// Steers toward the goal; true on arrival.
function flyTo(b, dt, speed, reach) {
  const dx = b.goal.x - b.pos.x, dy = b.goal.y - b.pos.y, dz = b.goal.z - b.pos.z, d = Math.hypot(dx, dy, dz);
  if (d < reach) return true;
  const v = speed * Math.min(1, 0.35 + d / 6), k = 1 - Math.exp(-3 * dt);
  b.vel.x += (dx / d * v - b.vel.x) * k;
  b.vel.y += (dy / d * v - b.vel.y) * k;
  b.vel.z += (dz / d * v - b.vel.z) * k;
  b.pos.addScaledVector(b.vel, dt);
  return false;
}

function stepPuffin(b, dt, col, foot, p, scare) {
  b.t -= dt;
  const near = foot && Math.hypot(b.home.x - p.x, b.home.z - p.z) < scare;
  switch (b.mode) {
    case 'sit':
      if (near) {
        takeOff(b, 'flee');
        if (col.callT > 1) col.callT = Math.random() * 0.4;
      } else if (b.t <= 0) {
        if (isDaytime(gameTime.hour)) takeOff(b, 'fish');
        else b.t = rngRange(Math.random, PUFFIN.fish[0], PUFFIN.fish[1]);
      }
      if (Math.random() < dt * 0.3) b.look = b.sea + (Math.random() - 0.5) * 1.6;
      break;
    case 'fly':
      if (!flyTo(b, dt, PUFFIN.speed, b.plan === 'home' ? 0.6 : b.plan === 'launch' || b.plan === 'approach' ? 1 : 2)) break;
      if (b.plan === 'launch') {
        startTrip(b);
      } else if (b.plan === 'fish') {
        b.mode = 'dive';
        b.goal.set(b.pos.x + b.vel.x * 0.4, -1.5, b.pos.z + b.vel.z * 0.4);
      } else if (b.plan === 'flee') {
        b.mode = 'circle';
        b.t = rngRange(Math.random, 6, 12);
        b.centre = b.pos.clone();
      } else if (b.plan === 'approach') {
        b.plan = 'home';
        b.goal.set(b.home.x, b.home.y, b.home.z);
      } else {
        b.mode = 'sit';
        b.pos.set(b.home.x, b.home.y, b.home.z);
        b.vel.set(0, 0, 0);
        b.t = rngRange(Math.random, PUFFIN.fish[0], PUFFIN.fish[1]);
      }
      break;
    case 'circle': {
      const a = oceanUniforms.time.value * 0.5 + b.ph;
      b.goal.set(b.centre.x + Math.cos(a) * 10, b.centre.y + Math.sin(a * 1.7), b.centre.z + Math.sin(a) * 10);
      flyTo(b, dt, PUFFIN.speed * 0.8, 0);
      if (b.t <= 0 && !near) goHome(b);
      break;
    }
    case 'dive':
      if (flyTo(b, dt, 13, 0.5) || b.pos.y < -1.2) { b.mode = 'under'; b.t = rngRange(Math.random, 1.5, 3); }
      break;
    case 'under':
      b.pos.addScaledVector(b.vel.multiplyScalar(Math.exp(-2 * dt)), dt);
      if (b.t <= 0) { b.mode = 'float'; b.t = rngRange(Math.random, 3, 8); b.vel.set(0, 0, 0); }
      break;
    case 'float':
      b.pos.y = smoothTo(b.pos.y, -0.07, 6, dt);
      if (b.t <= 0 || near) {
        goHome(b);
        b.vel.set(0, 3, 0);
      }
      break;
  }
}

// Low, grunting "arr": a buzzy sawtooth through a nasal band-pass, its volume rattling ~14 times a second.
function puffinCall(pos, reps) {
  if (!audio || audio.ctx.state !== 'running') return;
  const ctx = audio.ctx, ear = eyePosition(), d = ear.distanceTo(pos);
  const vol = PUFFIN.callVol / (1 + d * d / 150);
  if (vol < 0.003) return;
  for (let r = 0; r < reps; r++) {
    const t = ctx.currentTime + r * 0.55 + Math.random() * 0.1, len = 0.35 + Math.random() * 0.2, f = 95 + Math.random() * 25;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 1.1, t);
    o.frequency.linearRampToValueAtTime(f, t + len * 0.3);
    o.frequency.linearRampToValueAtTime(f * 0.85, t + len);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 2.5;
    const rattle = ctx.createGain();
    rattle.gain.value = 0.55;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.type = 'square';
    lfo.frequency.value = 12 + Math.random() * 5;
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(rattle.gain);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    env.gain.setValueAtTime(vol, t + len * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(bp).connect(rattle).connect(env).connect(audio.out);
    o.start(t); lfo.start(t);
    o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  }
}

const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(0, 0, 0, 'YXZ');
const _ps = new THREE.Vector3().setScalar(PUFFIN.scale), _pnestScale = new THREE.Vector3().setScalar(1.3), _pn = new THREE.Vector3();

function updatePuffins(dt, eye) {
  puffinScan -= dt;
  if (puffinScan <= 0) { puffinScan = 0.5; scanPuffins(eye); }
  const foot = player.onFoot, p = foot ? player.pos : jetski.group.position;
  const wingAttr = puffinFlyMesh.geometry.attributes.aWing;
  puffinSitMesh.count = puffinFlyMesh.count = nestMesh.count = 0;
  for (const col of colonies) {
    const S = PUFFIN.scare, scare = S[0] + (S[1] - S[0]) * col.isl.fauna.shy;
    for (const n of col.nests) {
      _pq.setFromEuler(_pe.set(0, n.yaw, 0));
      nestMesh.setMatrixAt(nestMesh.count++, _pm.compose(_pn.set(n.x, n.y - 0.02, n.z), _pq, _pnestScale));
    }
    for (const b of col.birds) {
      stepPuffin(b, dt, col, foot, p, scare);
      if (b.mode === 'fly' || b.mode === 'circle') {
        // Keeps flights above the ground; only the last metre to the nest may touch it.
        const g = surfaceHeight(b.pos.x, b.pos.z);
        const min = g + (Math.hypot(b.pos.x - b.home.x, b.pos.z - b.home.z) < 1.5 ? 0 : PUFFIN.clearance);
        if (b.pos.y < min) { b.pos.y = min; if (b.vel.y < 0) b.vel.y = 0; }
      }
      if (b.mode === 'sit' || b.mode === 'float') {
        _pq.setFromEuler(_pe.set(0, b.look, 0));
        puffinSitMesh.setMatrixAt(puffinSitMesh.count++, _pm.compose(b.pos, _pq, _ps));
      } else {
        const h = Math.hypot(b.vel.x, b.vel.z);
        _pq.setFromEuler(_pe.set(-Math.atan2(b.vel.y, h), Math.atan2(b.vel.x, b.vel.z), 0));
        const i = puffinFlyMesh.count++;
        puffinFlyMesh.setMatrixAt(i, _pm.compose(b.pos, _pq, _ps));
        wingAttr.setXY(i, b.ph, b.mode === 'dive' ? 0.15 : b.mode === 'under' ? 0.4 : 1);
      }
    }
    col.callT -= dt;
    if (col.callT <= 0) {
      col.callT = rngRange(Math.random, PUFFIN.call[0], PUFFIN.call[1]);
      if (Math.hypot(col.x - eye.x, col.z - eye.z) < PUFFIN.callDist) {
        const b = col.birds[Math.floor(Math.random() * col.birds.length)];
        if (b.mode !== 'under') puffinCall(b.pos, 1 + Math.floor(Math.random() * 3));
      }
    }
  }
  for (const m of [puffinSitMesh, puffinFlyMesh, nestMesh]) m.instanceMatrix.needsUpdate = true;
  wingAttr.needsUpdate = true;
}
