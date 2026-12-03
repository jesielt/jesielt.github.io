// Sharks in deep water around the eye. They swim straight and curve to the side, trail fish
// schools, and now and then cruise just under the surface with the dorsal fin out. Calm ones keep
// to themselves; angry ones (SHARK.angry) bite a swimmer inside SHARK.reach and let go once the
// swimmer gets out of it.

const SHARK = {
  max: 2,
  angry: 0.4,          // chance of an angry shark
  length: [2.8, 3.6],  // m
  near: 60,            // m, spawn ring around the eye
  far: 140,
  drop: 180,
  roam: 80,            // m: past it the shark drifts back toward the eye
  respawn: [20, 80],   // s before a dropped shark comes back
  minDepth: 8,         // m of water to spawn in
  shallow: 4,          // m: turns away from water shallower than this
  speed: 1.6,          // m/s cruising
  chase: 4,            // m/s chasing a swimmer
  reach: 5,            // m: an angry shark engages inside it
  bite: 20,            // % of health per bite
  biteEvery: 2.5,      // s between bites while engaged
  biteDist: 1.6,       // m from the snout to the swimmer
  flash: 2,            // s of red screen per bite
  surface: [8, 15],    // s near the surface, fin out
  deep: [15, 35],      // s lower down
};

// Unit-length shark, snout toward +z. Grey back over a white belly; tall dorsal fin, upper tail lobe larger.
function buildSharkGeo() {
  const pos = [], col = [];
  const tri = (a, b, c, k) => { for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); col.push(k.r, k.g, k.b); } };
  const C = h => new THREE.Color(h);
  const back = C('#5d7182'), belly = C('#e3e5e1'), fin = C('#52667a'), black = C('#111316');
  // [z, half width, half height, centre y]
  const rings = [[0.42, 0.035, 0.04, 0], [0.32, 0.07, 0.075, 0], [0.18, 0.085, 0.095, 0], [0.02, 0.08, 0.09, 0.005],
    [-0.15, 0.055, 0.065, 0.01], [-0.3, 0.028, 0.035, 0.01], [-0.4, 0.015, 0.02, 0.012]];
  const N = 8, pt = (r, i) => { const a = i / N * TAU; return [Math.cos(a) * r[1], r[3] + Math.sin(a) * r[2], r[0]]; };
  const shade = i => (Math.sin((i + 0.5) / N * TAU) > -0.35 ? back : belly);
  // Point on the flat side faces (the octagon edges next to angle 0) at height y and length z, 2 mm out.
  const onSharkBody = (side, y, z) => {
    let i = 0;
    while (i < rings.length - 2 && rings[i + 1][0] > z) i++;
    const a = rings[i], b = rings[i + 1], f = (a[0] - z) / (a[0] - b[0]);
    const w = a[1] + (b[1] - a[1]) * f, h = a[2] + (b[2] - a[2]) * f, yc = a[3] + (b[3] - a[3]) * f;
    const k = Math.min(1, Math.abs(y - yc) / (h * Math.SQRT1_2));
    return [side * (w * (1 - k * (1 - Math.SQRT1_2)) + 0.002), y, z];
  };
  const nose = [0, -0.005, 0.5];
  for (let i = 0; i < N; i++) tri(nose, pt(rings[0], i), pt(rings[0], i + 1), shade(i));
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < N; i++) {
      const a = pt(rings[r], i), b = pt(rings[r], i + 1), c = pt(rings[r + 1], i + 1), d = pt(rings[r + 1], i);
      const k = shade(i);
      tri(a, d, c, k); tri(a, c, b, k);
    }
  }
  const last = rings[rings.length - 1];
  for (let i = 0; i < N; i++) tri([0, last[3], last[0]], pt(last, i + 1), pt(last, i), back);
  // Dorsal fin, swept back.
  tri([0, 0.09, 0.1], [0, 0.088, -0.07], [0, 0.27, -0.08], fin);
  tri([0, 0.075, -0.24], [0, 0.04, -0.3], [0, 0.11, -0.3], fin); // second dorsal
  // Tail: tall upper lobe, short lower one.
  tri([0, 0.025, -0.37], [0, 0.0, -0.4], [0, 0.19, -0.56], fin);
  tri([0, 0.0, -0.4], [0, -0.005, -0.37], [0, -0.11, -0.49], fin);
  for (const s of [1, -1]) {
    tri([s * 0.075, -0.04, 0.13], [s * 0.07, -0.05, 0.03], [s * 0.24, -0.12, -0.02], fin); // pectoral
    tri(onSharkBody(s, 0.03, 0.37), onSharkBody(s, 0.014, 0.385), onSharkBody(s, 0.014, 0.355), black); // eye
    for (let g = 0; g < 3; g++) { // gill slits
      const z = 0.25 - g * 0.025;
      tri(onSharkBody(s, 0.03, z), onSharkBody(s, -0.04, z - 0.006), onSharkBody(s, -0.04, z + 0.004), black);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSwim', new THREE.InstancedBufferAttribute(new Float32Array(SHARK.max * 2), 2)); // phase, beat
  g.computeVertexNormals();
  return g;
}

// Side-to-side sweep growing toward the tail.
const sharkMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
sharkMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = 'uniform float time;\nattribute vec2 aSwim;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float k = max( 0.0, 0.15 - position.z );
    transformed.x += sin( time * ( 2.2 + aSwim.y * 2.0 ) + aSwim.x - position.z * 5.0 ) * ( 0.06 + 0.06 * aSwim.y ) * k * k * 2.5;
  `);
};

const sharkMesh = new THREE.InstancedMesh(buildSharkGeo(), sharkMat, SHARK.max);
sharkMesh.count = 0;
sharkMesh.frustumCulled = false;
scene.add(sharkMesh);

const sharkList = Array.from({ length: SHARK.max }, () => ({ alive: false, wait: Math.random() * 10 }));
const sharkBite = { el: document.getElementById('bite'), flash: 0, shown: -1 };

// Places a shark in deep water SHARK.near–far from the eye; false if none found.
function spawnShark(sk, eye) {
  for (let tries = 0; tries < 6; tries++) {
    const a = Math.random() * TAU, d = rngRange(Math.random, SHARK.near, SHARK.far);
    const x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
    if (-seabedHeight(x, z) < SHARK.minDepth) continue;
    Object.assign(sk, {
      alive: true, x, z, y: -4, yaw: Math.random() * TAU, turn: 0, turnTo: 0, next: 0,
      len: rngRange(Math.random, SHARK.length[0], SHARK.length[1]), angry: Math.random() < SHARK.angry,
      atSurface: Math.random() < 0.4, phaseLeft: rngRange(Math.random, 3, 12), depth: -4,
      engaged: false, biteT: 0, beat: 0, ph: Math.random() * TAU, prey: null,
    });
    return true;
  }
  return false;
}

// Swimmer's body: player.pos is the eye while swimming.
function sharkTarget() {
  return player.onFoot && player.swimming ? player.pos : null;
}

function stepShark(sk, dt, eye, target) {
  const fx = Math.sin(sk.yaw), fz = Math.cos(sk.yaw);
  // Engages an angry shark while the swimmer is inside its reach.
  if (sk.angry && target) {
    const d = Math.hypot(target.x - sk.x, target.y - sk.y, target.z - sk.z);
    if (!sk.engaged && d < SHARK.reach) { sk.engaged = true; sk.biteT = 0.5; }
    else if (sk.engaged && d > SHARK.reach) sk.engaged = false;
  } else sk.engaged = false;

  let speed = SHARK.speed, yGoal;
  if (sk.engaged) {
    sk.yaw = smoothAngle(sk.yaw, Math.atan2(target.x - sk.x, target.z - sk.z), 3, dt);
    speed = SHARK.chase;
    yGoal = target.y - 0.2;
    sk.biteT -= dt;
    const hx = sk.x + fx * sk.len * 0.45, hz = sk.z + fz * sk.len * 0.45;
    if (sk.biteT <= 0 && Math.hypot(target.x - hx, target.y - sk.y, target.z - hz) < SHARK.biteDist + sk.len * 0.1) {
      sk.biteT = SHARK.biteEvery;
      addHealth(-SHARK.bite);
      sharkBite.flash = 1;
      showNotice(t('sharkAway'), SHARK.flash + 1);
    }
  } else {
    // Straight runs and gentle curves; trails a nearby fish school now and then.
    sk.next -= dt;
    if (sk.next <= 0) {
      sk.next = rngRange(Math.random, 4, 10);
      sk.turnTo = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 0.7;
      sk.prey = null;
      if (Math.random() < 0.5) sk.prey = fishGroups.find(g => g.alive && Math.hypot(g.x - sk.x, g.z - sk.z) < 40) || null;
    }
    if (-seabedHeight(sk.x + fx * 10, sk.z + fz * 10) < SHARK.shallow) sk.turnTo = 0.9;
    sk.turn = smoothTo(sk.turn, sk.turnTo, 1.2, dt);
    sk.yaw += sk.turn * dt;
    if (sk.prey && sk.prey.alive) sk.yaw = smoothAngle(sk.yaw, Math.atan2(sk.prey.x - sk.x, sk.prey.z - sk.z), 0.6, dt);
    else if (Math.hypot(sk.x - eye.x, sk.z - eye.z) > SHARK.roam) sk.yaw = smoothAngle(sk.yaw, Math.atan2(eye.x - sk.x, eye.z - sk.z), 0.3, dt);
    // Surface and deep stretches; at the surface the dorsal fin breaks the water.
    sk.phaseLeft -= dt;
    if (sk.phaseLeft <= 0) {
      sk.atSurface = !sk.atSurface;
      const r = sk.atSurface ? SHARK.surface : SHARK.deep;
      sk.phaseLeft = rngRange(Math.random, r[0], r[1]);
      sk.depth = -rngRange(Math.random, 3, 8);
    }
    yGoal = sk.atSurface ? -(0.095 * sk.len + 0.12) : sk.depth;
  }
  const floor = seabedHeight(sk.x, sk.z) + 0.2 * sk.len;
  sk.y = Math.min(-0.095 * sk.len - 0.1, Math.max(floor, sk.y + (yGoal - sk.y) * (1 - Math.exp(-(sk.engaged ? 2 : 0.4) * dt))));
  sk.beat = smoothTo(sk.beat, speed > SHARK.speed ? 1 : 0, 3, dt);
  sk.x += Math.sin(sk.yaw) * speed * dt;
  sk.z += Math.cos(sk.yaw) * speed * dt;
}

const _sharkMatrix = new THREE.Matrix4(), _sharkQuat = new THREE.Quaternion(), _sharkPos = new THREE.Vector3();
const _sharkScale = new THREE.Vector3(), _sharkUp = new THREE.Vector3(0, 1, 0);

function updateSharks(dt, eye) {
  const target = sharkTarget(), swim = sharkMesh.geometry.attributes.aSwim;
  sharkMesh.count = 0;
  for (const sk of sharkList) {
    if (sk.alive && Math.hypot(sk.x - eye.x, sk.z - eye.z) > SHARK.drop) {
      sk.alive = false;
      sk.wait = rngRange(Math.random, SHARK.respawn[0], SHARK.respawn[1]);
    }
    if (!sk.alive) {
      sk.wait -= dt;
      if (sk.wait > 0 || !spawnShark(sk, eye)) continue;
    }
    stepShark(sk, dt, eye, target);
    _sharkQuat.setFromAxisAngle(_sharkUp, sk.yaw);
    _sharkMatrix.compose(_sharkPos.set(sk.x, sk.y, sk.z), _sharkQuat, _sharkScale.setScalar(sk.len));
    const i = sharkMesh.count++;
    sharkMesh.setMatrixAt(i, _sharkMatrix);
    swim.setXY(i, sk.ph, sk.beat);
  }
  sharkMesh.instanceMatrix.needsUpdate = true;
  swim.needsUpdate = true;
  // Red screen after a bite, eased out over SHARK.flash s.
  sharkBite.flash = Math.max(0, sharkBite.flash - dt / SHARK.flash);
  const o = Math.round(Math.min(1, sharkBite.flash * 1.4) * 100) / 100;
  if (o !== sharkBite.shown) sharkBite.el.style.opacity = sharkBite.shown = o;
}
