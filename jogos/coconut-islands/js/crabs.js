// Red crabs on beaches. They walk sideways, wander into the shallows, bury themselves in the sand
// now and then, run from the walker and from coconuts that hit them. Homes come from the island
// seed; only crabs near the eye exist.

const CRAB = {
  max: 60,          // crabs at once
  wake: 45,         // m from the eye: homes within get a crab
  sleep: 60,        // m: crabs beyond are dropped
  roam: 7,          // m around the home
  speed: 0.5,       // m/s
  run: 2.6,         // m/s when fleeing
  scare: [1.5, 6],  // m, flee distance on tame and wary islands
  deep: 1.2,        // m of water at most
  r: 0.14,          // m, body radius against coconuts and feet
  size: [0.8, 1.3],
  // Activity by hour, 0 resting to 1 busy (red land crabs: out by day, sheltering through the
  // night and the hottest hours). Linear between stops; wraps at midnight.
  activity: [[0, 0.05], [5, 0.05], [7, 1], [11.5, 1], [13, 0.3], [14.5, 0.3], [16, 1], [19, 1], [21, 0.05]],
  puff: 6,          // sand grains per digging step
};

function crabActivity(hour) {
  const A = CRAB.activity;
  for (let i = 1; i < A.length; i++) {
    if (hour <= A[i][0]) return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * (hour - A[i - 1][0]) / (A[i][0] - A[i - 1][0]);
  }
  return A[A.length - 1][1];
}

// Chunky crab ~0.5 m across the legs, front toward +z. `part`: 0 body, 1 claws, 2–7 legs.
function buildCrabGeo() {
  const pos = [], col = [], part = [];
  const tri = (a, b, c, k, p = 0) => {
    for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); col.push(k.r, k.g, k.b); part.push(p); }
  };
  const quad = (a, b, c, d, k, p) => { tri(a, b, c, k, p); tri(a, c, d, k, p); };
  const V = THREE.Vector3, up = new V(0, 1, 0);
  // Square prism from a to b, w wide and h tall at a, scaled by `taper` at b.
  const prism = (a, b, w, h, k, p, taper = 1) => {
    const A = new V(...a), B = new V(...b), d = B.clone().sub(A);
    const s = d.clone().cross(up).normalize();
    if (s.lengthSq() < 0.5) s.set(1, 0, 0);
    const u = s.clone().cross(d).normalize();
    const ring = (O, f) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) =>
      O.clone().addScaledVector(s, i * w / 2 * f).addScaledVector(u, j * h / 2 * f).toArray());
    const ra = ring(A, 1), rb = ring(B, taper);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(ra[i], ra[j], rb[j], rb[i], k, p); }
    quad(ra[3], ra[2], ra[1], ra[0], k, p);
    quad(rb[0], rb[1], rb[2], rb[3], k, p);
  };
  // Lofted rings of `n` sides: [y, rx, rz, zOffset], capped at both ends.
  const loft = (rings, n, cx, kTop, kSide, kBot, p, rot = 0) => {
    const pt = (r, i) => { const a = i / n * TAU + rot; return [cx + Math.cos(a) * r[1], r[0], Math.sin(a) * r[2] + r[3]]; };
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < n; i++) quad(pt(rings[r], i), pt(rings[r], i + 1), pt(rings[r + 1], i + 1), pt(rings[r + 1], i), kSide, p);
    }
    const first = rings[0], last = rings[rings.length - 1];
    for (let i = 0; i < n; i++) {
      tri([cx, first[0], first[3]], pt(first, i + 1), pt(first, i), kBot, p);
      tri([cx, last[0], last[3]], pt(last, i), pt(last, i + 1), kTop, p);
    }
  };
  const C = h => new THREE.Color(h);
  const top = C('#f2603f'), side = C('#d8432b'), belly = C('#ee8f68'), black = C('#141214'), white = C('#f4efe8');
  // Shell: wide, flat, bevelled slab.
  loft([[0.03, 0.09, 0.06, 0], [0.065, 0.125, 0.09, 0], [0.1, 0.105, 0.075, 0]], 6, 0, top, side, belly, 0, Math.PI / 6);
  for (const s of [1, -1]) {
    // Eye stalk and eye.
    prism([s * 0.03, 0.09, 0.055], [s * 0.042, 0.2, 0.065], 0.02, 0.02, side, 0, 0.8);
    loft([[0.19, 0.012, 0.012, 0.066], [0.21, 0.02, 0.02, 0.066], [0.235, 0.012, 0.012, 0.066]], 5, s * 0.043, black, black, black, 0);
    // Arm and claw: a thick rounded pincer with a pale cutting edge.
    prism([s * 0.08, 0.06, 0.06], [s * 0.15, 0.065, 0.13], 0.04, 0.035, side, 1, 0.9);
    const cx = s * 0.165;
    loft([[0.04, 0.03, 0.04, 0.2], [0.065, 0.048, 0.07, 0.2], [0.095, 0.03, 0.045, 0.2]], 6, cx, top, side, belly, 1);
    tri([cx - s * 0.005, 0.066, 0.27], [cx + s * 0.03, 0.066, 0.22], [cx - s * 0.005, 0.072, 0.2], white, 1);
    // Three legs: thick segments, bent at the knee.
    for (let k = 0; k < 3; k++) {
      const z = 0.03 - k * 0.045, p = 2 + k + (s > 0 ? 3 : 0);
      const root = [s * 0.1, 0.06, z], knee = [s * 0.19, 0.11, z - 0.015], foot = [s * 0.24, 0.0, z - 0.04];
      prism(root, knee, 0.025, 0.025, side, p, 0.9);
      prism(knee, foot, 0.022, 0.022, top, p, 0.55);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('aMood', new THREE.InstancedBufferAttribute(new Float32Array(CRAB.max * 2), 2)); // walk, claws up
  g.computeVertexNormals();
  return g;
}

// Legs shuffle while walking; claws rise when angry.
const crabMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
crabMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = 'uniform float time;\nattribute float part;\nattribute vec2 aMood;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.3;
    if ( part > 1.5 ) {
      float k = step( 0.105, abs( position.x ) );
      float w = sin( time * 20.0 + part * 1.7 + ph );
      transformed.y += max( w, 0.0 ) * 0.03 * aMood.x * k;
      transformed.z += w * 0.012 * aMood.x * k;
    } else if ( part > 0.5 ) {
      float r = aMood.y * ( 1.0 + 0.25 * sin( time * 11.0 + ph ) );
      transformed.y += r * 0.08 * smoothstep( 0.06, 0.18, position.z ) + 0.005 * sin( time * 1.7 + ph );
    }
  `);
};

const crabMesh = new THREE.InstancedMesh(buildCrabGeo(), crabMat, CRAB.max);
crabMesh.count = 0;
crabMesh.frustumCulled = false;
crabMesh.castShadow = true;
scene.add(crabMesh);

// Seeded homes along the island's beaches.
function crabHomes(isl) {
  if (isl.crabHomes) return isl.crabHomes;
  const f = islandFauna(isl), homes = [];
  isl.crabHomes = homes;
  if (!f.crabs) return homes;
  const rng = makeRng(f.salt ^ 0xc4ab);
  for (let k = 0; k < TAB; k++) {
    const th0 = k / TAB * TAU;
    if (tabAt(isl.bTab, th0) < 0.75) continue;
    const n = Math.floor(tabAt(isl.rTab, th0) * TAU / TAB / 10 * f.crabs + rng());
    for (let i = 0; i < n; i++) {
      const th = th0 + rng() * TAU / TAB, d = tabAt(isl.rTab, th) - rngRange(rng, 0.3, Math.max(1, tabAt(isl.wTab, th) * 0.8));
      homes.push({ x: isl.cx + Math.cos(th) * d, z: isl.cz + Math.sin(th) * d, crab: null });
    }
  }
  return homes;
}

const crabs = [];
const _crabIsl = [];
let crabScan = 0;

function spawnCrab(isl, home) {
  const buried = Math.random() < 0.2 + 0.75 * (1 - crabActivity(gameTime.hour));
  return {
    isl, home, x: home.x, z: home.z, y: 0, yaw: Math.random() * TAU, yawTo: 0, dir: 1,
    mode: buried ? 'buried' : 'idle', t: Math.random() * 3, sink: buried ? 1 : 0, walk: 0, angry: 0,
    size: rngRange(Math.random, CRAB.size[0], CRAB.size[1]), tint: 0.88 + Math.random() * 0.22,
  };
}

// Drops far crabs and fills free homes near the eye.
function scanCrabs(eye) {
  for (let i = crabs.length - 1; i >= 0; i--) {
    const c = crabs[i];
    if (!c.isl.group || Math.hypot(c.x - eye.x, c.z - eye.z) > CRAB.sleep) { c.home.crab = null; crabs.splice(i, 1); }
  }
  for (const isl of faunaIslandsNear(eye.x, eye.z, CRAB.wake, _crabIsl)) {
    for (const h of crabHomes(isl)) {
      if (crabs.length >= CRAB.max) return;
      if (h.crab || Math.abs(h.x - eye.x) > CRAB.wake || Math.abs(h.z - eye.z) > CRAB.wake) continue;
      if (Math.hypot(h.x - eye.x, h.z - eye.z) > CRAB.wake) continue;
      h.crab = spawnCrab(isl, h);
      crabs.push(h.crab);
    }
  }
}

// Turns the body so its side faces (ax, az) and runs that way.
function crabFlee(c, ax, az, time) {
  let yaw = Math.atan2(-az, ax);
  c.dir = 1;
  if (Math.cos(yaw - c.yaw) < 0) { yaw += Math.PI; c.dir = -1; }
  c.yawTo = yaw;
  c.mode = 'flee';
  c.t = time;
}

// Dry sand: on the beach strip and above the water.
function crabOnSand(c, x, z) {
  const h = probeIsland(c.isl, x, z);
  return probe.b > 0.5 && probe.s < probe.e + 1.5 && h > 0.1;
}

function nextCrabMove(c) {
  const r = Math.random();
  if (r < 0.12 + 0.5 * (1 - crabActivity(gameTime.hour)) && crabOnSand(c, c.x, c.z)) { c.mode = 'bury'; return; }
  if (r < 0.65) {
    c.mode = 'walk';
    c.t = 1 + Math.random() * 3;
    c.yawTo = c.yaw + (Math.random() - 0.5) * 1.2;
    c.dir = Math.random() < 0.5 ? 1 : -1;
    const hx = c.home.x - c.x, hz = c.home.z - c.z;
    if (Math.hypot(hx, hz) > CRAB.roam) c.dir = Math.sign(Math.cos(c.yawTo) * hx - Math.sin(c.yawTo) * hz) || 1;
  } else {
    c.mode = 'idle';
    c.t = 1 + Math.random() * 4;
  }
}

// Sideways step; turns back at deep water, off the sand or past the roam radius.
function moveCrab(c, dt, v) {
  const sx = Math.cos(c.yaw) * c.dir, sz = -Math.sin(c.yaw) * c.dir;
  const nx = c.x + sx * v * dt, nz = c.z + sz * v * dt;
  const h = probeIsland(c.isl, nx, nz);
  const ok = h > -CRAB.deep && probe.b > 0.5 && probe.s < probe.e + 1.5;
  const far = Math.hypot(nx - c.home.x, nz - c.home.z) > CRAB.roam * 1.5 && c.mode !== 'flee';
  if (!ok || far) { c.dir = -c.dir; if (c.mode === 'walk') c.t = Math.min(c.t, 1); return; }
  c.x = nx; c.z = nz;
}

// Coconuts bounce off the shell; a hard hit angers the crab and sends it running.
function crabNuts(c) {
  if (c.sink > 0.6) return;
  const R = CRAB.r * c.size + CONFIG.coconut.radius;
  for (const n of awakeNuts) {
    const dx = n.pos.x - c.x, dz = n.pos.z - c.z;
    if (dx * dx + dz * dz > R * R || n.pos.y > c.y + 0.4) continue;
    const d = Math.hypot(dx, dz) || 1e-4, nx = dx / d, nz = dz / d;
    n.pos.x = c.x + nx * R;
    n.pos.z = c.z + nz * R;
    const vn = n.vel.x * nx + n.vel.z * nz;
    if (vn >= 0) continue;
    n.vel.x -= 1.5 * vn * nx;
    n.vel.z -= 1.5 * vn * nz;
    nutThud(n, -vn);
    if (-vn > 0.8) { c.angry = 3; crabFlee(c, -nx, -nz, 1.5 + Math.random()); }
  }
}

function stepCrab(c, dt, foot, px, pz) {
  const shy = c.isl.fauna.shy, scare = CRAB.scare[0] + (CRAB.scare[1] - CRAB.scare[0]) * shy;
  const dx = c.x - px, dz = c.z - pz, d = Math.hypot(dx, dz);
  const hidden = c.mode === 'bury' || c.mode === 'buried';
  c.t -= dt;
  c.angry = Math.max(0, c.angry - dt);
  if (foot && !hidden) {
    // Feet push the crab aside; a step on it angers it.
    const min = CRAB.r * c.size + CONFIG.walk.radius;
    if (d < min) { c.x = px + dx / (d || 1e-4) * min; c.z = pz + dz / (d || 1e-4) * min; c.angry = 2.5; }
    if (d < scare && c.mode !== 'flee') crabFlee(c, dx, dz, 1 + Math.random() * 1.5);
  }
  let moving = false;
  switch (c.mode) {
    case 'idle':
      if (c.t <= 0) nextCrabMove(c);
      break;
    case 'walk':
    case 'flee':
      c.yaw = smoothAngle(c.yaw, c.yawTo, c.mode === 'flee' ? 9 : 3, dt);
      moveCrab(c, dt, c.mode === 'flee' ? CRAB.run : CRAB.speed);
      moving = true;
      if (c.t <= 0) {
        if (c.mode === 'flee' && Math.random() < 0.3 + 0.4 * shy && crabOnSand(c, c.x, c.z)) c.mode = 'bury';
        else { c.mode = 'idle'; c.t = 0.5 + Math.random() * 3; }
      }
      break;
    case 'bury':
      c.sink = Math.min(1, c.sink + dt / 0.8);
      moving = true;
      if (Math.random() < dt * 12) spawnSandPuff(c.x, c.y + 0.03, c.z, CRAB.puff);
      if (c.sink >= 1) { c.mode = 'buried'; c.t = 4 + Math.random() * 12; }
      break;
    case 'buried':
      if (c.t <= 0 && d > scare * 1.5) {
        // Resting hours: mostly stays under, checking again later.
        if (Math.random() < crabActivity(gameTime.hour)) c.mode = 'emerge';
        else c.t = 5 + Math.random() * 15;
      }
      break;
    case 'emerge':
      c.sink = Math.max(0, c.sink - dt / 0.8);
      moving = true;
      if (Math.random() < dt * 8) spawnSandPuff(c.x, c.y + 0.03, c.z, CRAB.puff - 1);
      if (c.sink <= 0) { c.mode = 'idle'; c.t = 1 + Math.random() * 2; }
      break;
  }
  c.walk = smoothTo(c.walk, moving ? 1 : 0, 8, dt);
  c.y = surfaceHeight(c.x, c.z) - c.sink * 0.13 * c.size;
  crabNuts(c);
}

const _crm = new THREE.Matrix4(), _crq = new THREE.Quaternion(), _crp = new THREE.Vector3(), _crs = new THREE.Vector3(), _crc = new THREE.Color();
const _crup = new THREE.Vector3(0, 1, 0);

function updateCrabs(dt, eye) {
  crabScan -= dt;
  if (crabScan <= 0) { crabScan = 0.5; scanCrabs(eye); }
  const foot = player.onFoot, p = foot ? player.pos : jetski.group.position;
  const mood = crabMesh.geometry.attributes.aMood;
  crabMesh.count = 0;
  for (const c of crabs) {
    stepCrab(c, dt, foot, p.x, p.z);
    if (c.sink >= 1) continue;
    const i = crabMesh.count++;
    _crq.setFromAxisAngle(_crup, c.yaw);
    _crm.compose(_crp.set(c.x, c.y, c.z), _crq, _crs.setScalar(c.size));
    crabMesh.setMatrixAt(i, _crm);
    crabMesh.setColorAt(i, _crc.setScalar(c.tint));
    mood.setXY(i, c.walk, Math.min(1, c.angry));
  }
  crabMesh.instanceMatrix.needsUpdate = true;
  if (crabMesh.instanceColor) crabMesh.instanceColor.needsUpdate = true;
  mood.needsUpdate = true;
}
