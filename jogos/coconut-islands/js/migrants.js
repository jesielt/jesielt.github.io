// Migrating birds: dark V formations crossing the sky high up. One flock every late afternoon;
// at other daylight hours, a smaller chance each hour. Seen only from below and far, so each
// bird is a flat silhouette whose wings flap in the shader.

const MIGRANT = {
  evening: [16.5, 17.8], // h, window of the daily flock
  hourly: 0.12,          // chance per daylight hour before that window
  size: [9, 23],         // birds in the evening flock (smaller ones at other hours)
  altitude: [40, 70],    // m above the sea
  speed: 12,             // m/s
  gap: 5,                // m between neighbours in the V
  span: 1400,            // m of path, centred near the eye
  wing: 3.2,             // m, wingspan (larger than life, to read against the sky)
};

// Unit-span silhouette, front toward +z.
function buildMigrantGeo() {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  tri([0, 0, 0.26], [0.05, 0, 0.02], [0, 0.03, -0.3]);
  tri([0, 0, 0.26], [0, 0.03, -0.3], [-0.05, 0, 0.02]);
  for (const s of [1, -1]) {
    const rf = [s * 0.04, 0, 0.09], rb = [s * 0.04, 0, -0.07], ef = [s * 0.24, 0.02, 0.06], eb = [s * 0.24, 0.02, -0.06];
    tri(rf, ef, rb);
    tri(rb, ef, eb);
    tri(ef, [s * 0.5, 0, -0.1], eb);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(MIGRANT.size[1]), 1));
  return g;
}

// Wings beat with the tips moving most; stretches of gliding in between.
const migrantMat = new THREE.MeshBasicMaterial({ color: '#121116', side: THREE.DoubleSide, fog: false }); // no fog: stays a dark silhouette
migrantMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = 'uniform float time;\nattribute float aPhase;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float amp = mix( 0.1, 0.55, smoothstep( -0.3, 0.3, sin( time * 0.35 + aPhase ) ) );
    transformed.y += sin( time * 5.5 + aPhase * 3.0 ) * abs( position.x ) * amp;
  `);
};

const migrantMesh = new THREE.InstancedMesh(buildMigrantGeo(), migrantMat, MIGRANT.size[1]);
migrantMesh.count = 0;
migrantMesh.frustumCulled = false;
scene.add(migrantMesh);

const flock = { alive: false, x: 0, y: 0, z: 0, dx: 1, dz: 0, left: 0, members: [] };
const migrantPlan = { day: -1, at: 0, done: false, hour: -1 };

function spawnFlock(eye, small) {
  const M = MIGRANT, a = Math.random() * TAU, off = (Math.random() - 0.5) * 300;
  flock.dx = Math.cos(a); flock.dz = Math.sin(a);
  flock.x = eye.x - flock.dx * M.span / 2 - flock.dz * off;
  flock.z = eye.z - flock.dz * M.span / 2 + flock.dx * off;
  flock.y = Math.max(rngRange(Math.random, M.altitude[0], M.altitude[1]), eye.y + 40);
  flock.left = M.span;
  const max = small ? Math.ceil(M.size[0] * 0.8) : M.size[1];
  const n = Math.floor(rngRange(Math.random, small ? 3 : M.size[0], max + 1));
  flock.members = Array.from({ length: n }, (_, i) => {
    const k = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    return {
      ox: side * k * M.gap * 0.7 + (Math.random() - 0.5) * 0.8,
      oz: -k * M.gap * 0.75 + (Math.random() - 0.5) * 0.8,
      ph: Math.random() * TAU,
    };
  });
  flock.alive = true;
}

// Daily flock once the clock passes its seeded-per-day hour; hourly chance earlier in the day.
function scheduleFlock(eye) {
  const h = gameTime.hour, M = MIGRANT;
  if (migrantPlan.day !== gameTime.day) {
    migrantPlan.day = gameTime.day;
    migrantPlan.at = rngRange(Math.random, M.evening[0], M.evening[1]);
    migrantPlan.done = h > migrantPlan.at + 1; // a game loaded later skips that day's flock
  }
  if (!migrantPlan.done && h >= migrantPlan.at) {
    migrantPlan.done = true;
    if (h < CONFIG.time.sunset + 0.5) spawnFlock(eye, false);
    return;
  }
  const hr = Math.floor(h);
  if (hr === migrantPlan.hour) return;
  migrantPlan.hour = hr;
  if (isDaytime(h) && h < M.evening[0] && Math.random() < M.hourly) spawnFlock(eye, true);
}

const _mm = new THREE.Matrix4(), _mq = new THREE.Quaternion(), _mp = new THREE.Vector3(), _ms = new THREE.Vector3();
const _mup = new THREE.Vector3(0, 1, 0);

function updateMigrants(dt, eye) {
  if (!flock.alive) scheduleFlock(eye);
  migrantMesh.count = 0;
  if (!flock.alive) return;
  const M = MIGRANT, step = M.speed * dt;
  flock.x += flock.dx * step;
  flock.z += flock.dz * step;
  flock.left -= step;
  if (flock.left <= 0) { flock.alive = false; return; }
  const t = oceanUniforms.time.value, yaw = Math.atan2(flock.dx, flock.dz);
  const fx = flock.dx, fz = flock.dz, phase = migrantMesh.geometry.attributes.aPhase;
  _mq.setFromAxisAngle(_mup, yaw);
  _ms.setScalar(M.wing);
  for (const m of flock.members) {
    const ox = m.ox + 0.4 * Math.sin(t * 0.3 + m.ph);
    _mp.set(flock.x + fx * m.oz + fz * ox, flock.y + 0.6 * Math.sin(t * 0.5 + m.ph), flock.z + fz * m.oz - fx * ox);
    const i = migrantMesh.count++;
    migrantMesh.setMatrixAt(i, _mm.compose(_mp, _mq, _ms));
    phase.setX(i, m.ph);
  }
  migrantMesh.instanceMatrix.needsUpdate = true;
  phase.needsUpdate = true;
}
