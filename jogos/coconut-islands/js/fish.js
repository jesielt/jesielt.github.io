// Fish around the swimmer: schools of small silver fish, groups of yellow reef fish and lone large
// groupers. Each group wanders as one (heading, depth), turns from shallows and flees the swimmer;
// its fish keep fixed offsets with a slight wobble. Only simulated while swimming.

const FISH_SPECIES = [
  // len: m; h, w: body height and width per metre of length; spread: m around the group centre.
  { len: 0.2, h: 0.26, w: 0.12, color: '#b8cad8', vary: 0.06, groups: 7, size: [18, 34], spread: 2.2, speed: 1.3, depth: [2, 45] },
  { len: 0.45, h: 0.55, w: 0.14, color: '#f2c230', vary: 0.1, groups: 9, size: [3, 7], spread: 1.6, speed: 0.8, depth: [2, 45] },
  { len: 1.3, h: 0.32, w: 0.24, color: '#7d7468', vary: 0.12, groups: 4, size: [1, 1], spread: 0, speed: 0.55, depth: [4, 45] },
];
const FISH = { near: 12, far: 45, drop: 60, roam: 20, flee: 2.5, fleeSpeed: 3.2, fleeTime: 2.5 };

// Low-poly fish of length 1, nose toward -z; lighter belly. Tail fin is a vertical triangle.
function buildFishGeo(h, w) {
  const pos = [], col = [];
  const nose = [0, -0.02, -0.5], tail = [0, 0, 0.32];
  const ring = [[0, h / 2, -0.12], [w / 2, 0, -0.12], [0, -h / 2, -0.12], [-w / 2, 0, -0.12]];
  const back = [[0, h * 0.3, 0.12], [w * 0.3, 0, 0.12], [0, -h * 0.3, 0.12], [-w * 0.3, 0, 0.12]];
  const shade = v => (v[1] < -0.01 ? 1 : v[1] > 0.01 ? 0.7 : 0.85);
  const tri = (a, b, c, k) => { for (const v of [a, b, c]) { pos.push(...v); const s = k ?? shade(v); col.push(s, s, s); } };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    tri(nose, ring[j], ring[i]);
    tri(ring[i], ring[j], back[j]);
    tri(ring[i], back[j], back[i]);
    tri(back[i], back[j], tail);
  }
  const fin = h * 0.8;
  tri([0, 0, 0.28], [0, fin / 2, 0.5], [0, -fin / 2, 0.5]);
  tri([0, 0, 0.28], [0, -fin / 2, 0.5], [0, fin / 2, 0.5]);
  tri([0, h / 2, -0.1], [0, h * 0.75, 0.05], [0, h * 0.3, 0.12]); // dorsal fin
  // Eyes: dark diamonds laid on the side faces near the nose (diamond cross-section: |x|/hw + |y|/hh = 1).
  const ez = -0.34, f = (ez + 0.5) / 0.38, hh = h / 2 * f, ey = hh * 0.3, er = hh * 0.3;
  const onBody = (sx, y, z) => {
    const k = (z + 0.5) / 0.38;
    return [sx * (w / 2 * k * (1 - Math.abs(y) / (h / 2 * k)) + 0.002), y, z];
  };
  for (const sx of [1, -1]) {
    const c = onBody(sx, ey, ez), up = onBody(sx, ey + er, ez), dn = onBody(sx, ey - er, ez);
    const fw = onBody(sx, ey, ez - er), bk = onBody(sx, ey, ez + er);
    tri(c, up, fw, 0.05); tri(c, fw, dn, 0.05); tri(c, dn, bk, 0.05); tri(c, bk, up, 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Tail beat: sideways bend growing toward the tail; per-fish phase from its position.
const fishMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
fishMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.3;
    float k = max( 0.0, position.z + 0.2 );
    transformed.x += sin( time * 9.0 + ph - position.z * 4.0 ) * 0.22 * k * k;
  `);
};

const fishGroups = [];
for (const sp of FISH_SPECIES) {
  const max = sp.groups * sp.size[1];
  sp.mesh = new THREE.InstancedMesh(buildFishGeo(sp.h, sp.w), fishMat, max);
  sp.mesh.count = 0;
  sp.mesh.frustumCulled = false;
  sp.mesh.visible = false;
  sp.base = new THREE.Color(sp.color);
  for (let i = 0; i < max; i++) sp.mesh.setColorAt(i, sp.base);
  scene.add(sp.mesh);
  for (let g = 0; g < sp.groups; g++) fishGroups.push({ sp, alive: false, members: [] });
}

const _fm = new THREE.Matrix4(), _fq = new THREE.Quaternion(), _fe = new THREE.Euler(), _fp = new THREE.Vector3(), _fs = new THREE.Vector3(), _fc = new THREE.Color();

// Places a group in water of the species' depth range, FISH.near–far from the eye; false if none found.
function spawnFishGroup(grp, eye, near) {
  const sp = grp.sp;
  for (let tries = 0; tries < 8; tries++) {
    const ahead = Math.atan2(-Math.cos(look.yaw), -Math.sin(look.yaw));
    const a = Math.random() < 0.7 ? ahead + (Math.random() - 0.5) * 2.4 : Math.random() * TAU;
    const d = near + Math.random() * (FISH.far - near);
    const x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d, floor = seabedHeight(x, z);
    if (-floor < sp.depth[0] || -floor > sp.depth[1] + 10 || inLake(x, z)) continue;
    grp.x = x; grp.z = z;
    grp.y = floor + 0.6 + Math.random() * Math.max(0, -floor - 2.1); // anywhere from the seabed to ~1.5 m deep
    grp.yaw = Math.random() * TAU;
    grp.turn = 0; grp.turnTo = 0; grp.next = 0; grp.flee = 0; grp.climb = 0;
    const n = sp.size[0] + Math.floor(Math.random() * (sp.size[1] - sp.size[0] + 1));
    grp.members = Array.from({ length: n }, () => ({
      ox: (Math.random() - 0.5) * 2 * sp.spread, oy: (Math.random() - 0.5) * sp.spread * 0.6, oz: (Math.random() - 0.5) * 2 * sp.spread,
      ph: Math.random() * TAU, s: 0.8 + Math.random() * 0.4, tint: (Math.random() - 0.5) * sp.vary,
    }));
    grp.alive = true;
    return true;
  }
  return false;
}

function moveFishGroup(grp, dt, eye) {
  const sp = grp.sp;
  // Flees: heads straight away from the swimmer for a while.
  const dx = grp.x - eye.x, dz = grp.z - eye.z;
  if (Math.hypot(dx, dz, grp.y - eye.y) < FISH.flee + sp.spread) {
    grp.flee = FISH.fleeTime;
    grp.yaw = smoothAngle(grp.yaw, Math.atan2(-dx, -dz), 6, dt);
  }
  grp.flee = Math.max(0, grp.flee - dt);
  grp.next -= dt;
  if (grp.next <= 0) { grp.next = 2 + Math.random() * 4; grp.turnTo = (Math.random() - 0.5) * 0.8; grp.climb = (Math.random() - 0.5) * 0.3; }
  // Turns away from shallows ahead.
  const fx = -Math.sin(grp.yaw), fz = -Math.cos(grp.yaw);
  if (-seabedHeight(grp.x + fx * 4, grp.z + fz * 4) < sp.depth[0]) grp.turnTo = 1.6;
  grp.turn = smoothTo(grp.turn, grp.turnTo, 1.5, dt);
  grp.yaw += grp.turn * dt;
  // Drifts back toward the swimmer past FISH.roam, so groups stay in sight.
  if (grp.flee === 0 && Math.hypot(dx, dz) > FISH.roam) grp.yaw = smoothAngle(grp.yaw, Math.atan2(dx, dz), 0.6, dt);
  const v = sp.speed * (grp.flee > 0 ? FISH.fleeSpeed : 1);
  grp.x += fx * v * dt;
  grp.z += fz * v * dt;
  const floor = seabedHeight(grp.x, grp.z);
  grp.y = Math.min(-0.5 - sp.spread * 0.3, Math.max(floor + 0.4 + sp.len * 0.3, grp.y + grp.climb * dt));
}

function smoothAngle(a, b, rate, dt) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-rate * dt));
}

function updateFish(dt, eye) {
  const active = player.onFoot && player.swimming;
  for (const sp of FISH_SPECIES) { sp.mesh.visible = active; sp.mesh.count = 0; }
  if (!active) { for (const g of fishGroups) g.alive = false; return; }
  const t = oceanUniforms.time.value;
  for (const grp of fishGroups) {
    if (grp.alive && Math.hypot(grp.x - eye.x, grp.z - eye.z) > FISH.drop) grp.alive = false;
    if (!grp.alive && !spawnFishGroup(grp, eye, fishGroups.some(g => g.alive) ? FISH.near : 6)) continue;
    moveFishGroup(grp, dt, eye);
    const sp = grp.sp, c = Math.cos(grp.yaw), s = Math.sin(grp.yaw), mesh = sp.mesh;
    for (const m of grp.members) {
      const wob = Math.sin(t * 0.7 + m.ph);
      const ox = m.ox + 0.3 * wob, oz = m.oz;
      const x = grp.x + ox * c + oz * s, z = grp.z - ox * s + oz * c;
      const y = Math.min(-0.3, Math.max(seabedHeight(x, z) + 0.2, grp.y + m.oy + 0.15 * Math.sin(t * 0.9 + m.ph * 2)));
      _fq.setFromEuler(_fe.set(grp.climb * 0.6, grp.yaw + 0.25 * Math.cos(t * 0.7 + m.ph), 0, 'YXZ'));
      const L = sp.len * m.s;
      _fm.compose(_fp.set(x, y, z), _fq, _fs.set(L, L, L));
      const i = mesh.count++;
      mesh.setMatrixAt(i, _fm);
      mesh.setColorAt(i, _fc.copy(sp.base).offsetHSL(m.tint, 0, m.tint));
    }
  }
  for (const sp of FISH_SPECIES) {
    sp.mesh.instanceMatrix.needsUpdate = true;
    sp.mesh.instanceColor.needsUpdate = true;
  }
}
