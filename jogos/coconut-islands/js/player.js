// On foot: walking over the terrain, landing on beaches and boarding the jet ski.
// look.yaw / look.pitch are absolute while on foot.
const player = {
  onFoot: false,
  pos: new THREE.Vector3(), // feet
  vel: new THREE.Vector3(), // horizontal, m/s
  vy: 0,
  head: new THREE.Object3D(),
  step: 0,                  // walk cycle phase, for the head bob
};
player.head.rotation.order = 'YXZ';
scene.add(player.head);

const _pf = new THREE.Vector3(), _pr = new THREE.Vector3();

// Steps along `dir` (heading angle) from the jet ski to the first ground shallow enough to stand on.
function disembark(dir) {
  const W = CONFIG.walk, p = jetski.group.position;
  const fx = -Math.sin(dir), fz = -Math.cos(dir);
  let x = p.x + fx * 1.8, z = p.z + fz * 1.8;
  for (let i = 0; i < 20 && surfaceHeight(x, z) < -W.wadeMax * 0.5; i++) { x += fx * 0.5; z += fz * 0.5; }
  player.pos.set(x, surfaceHeight(x, z), z);
  player.vel.set(0, 0, 0);
  player.vy = 0;
  player.onFoot = true;
  jetski.ridden = false;
  look.yaw = dir + look.yaw;
  look.free = true;
  player.head.add(camera);
  camera.rotation.set(look.pitch, 0, 0);
}

// Boards facing the deepest water nearby, so the jet ski heads out to sea.
function board() {
  const p = jetski.group.position;
  let best = Infinity, dir = jetski.heading;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = p.x + Math.cos(a) * 12, z = p.z + Math.sin(a) * 12;
    const g = surfaceHeight(x, z);
    if (g < best) { best = g; dir = Math.atan2(-Math.cos(a), -Math.sin(a)); }
  }
  jetski.heading = dir;
  jetski.speed = 0;
  jetski.vel.set(0, 0, 0);
  jetski.ridden = true;
  player.onFoot = false;
  player.swimming = false;
  look.free = false;
  look.yaw = 0;
  look.pitch = 0;
  jetski.head.add(camera);
}

function nearJetski() {
  const p = jetski.group.position;
  if (player.swimming && player.pos.y < -0.6) return false;
  return Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < CONFIG.walk.boardDist;
}

keyActions.KeyE = () => {
  if (player.onFoot && nearJetski()) board();
  else if (canJumpOff()) jumpOff();
};
// Jumps from the ground or shallow water; vy = 0 marks the feet on the ground.
keyActions.Space = () => {
  const p = player.pos;
  if (player.onFoot && !player.swimming && player.vy === 0 && surfaceHeight(p.x, p.z) > -0.4) player.vy = CONFIG.walk.jump * (jetski.turbo ? CONFIG.walk.debugJump : 1);
};

// Ground the feet may move onto from height `from`, or null where the slope blocks.
function stepGround(x, z, from, dist) {
  const W = CONFIG.walk, g = surfaceHeight(x, z);
  if (g - from > W.maxSlope * dist + 0.02) return null;
  return g;
}

function pushOffTrunks(x, z, out) {
  const r = CONFIG.walk.radius;
  out.set(x, 0, z);
  forTrunksNear(islandAt(x, z), x, z, t => {
    const dx = out.x - t.x, dz = out.z - t.z, d = Math.hypot(dx, dz), min = t.r + r;
    if (d < min && d > 1e-4) { out.x = t.x + dx / d * min; out.z = t.z + dz / d * min; }
  });
  return out;
}

// Steps/s: 1/stepTime at walking speed, 1/runStepTime at running speed, linear through and
// beyond them, capped at maxStepRate.
function stepRate(speed) {
  const W = CONFIG.walk, walk = 1 / W.stepTime, run = 1 / W.runStepTime;
  const r = speed <= W.speed ? walk * speed / W.speed : walk + (run - walk) * (speed - W.speed) / (W.run - W.speed);
  return Math.min(r, W.maxStepRate);
}

function updatePlayer(dt) {
  if (!player.onFoot) return;
  if (player.swimming) { updateSwim(dt); return; }
  const W = CONFIG.walk, p = player.pos;
  updateLook(dt, false);

  const fwd = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0);
  const side = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
  const sy = Math.sin(look.yaw), cy = Math.cos(look.yaw);
  _pf.set(-sy * fwd + cy * side, 0, -cy * fwd - sy * side);
  if (_pf.lengthSq() > 1) _pf.normalize();
  const ground = surfaceHeight(p.x, p.z);
  const wade = ground < 0 ? 1 - 0.55 * Math.min(1, -ground / W.wadeMax) : 1; // water slows the stride
  const top = (held('dash') ? W.run * (jetski.turbo ? W.debugRun : 1) : W.speed) * wade;
  player.vel.x = smoothTo(player.vel.x, _pf.x * top, W.accel, dt);
  player.vel.z = smoothTo(player.vel.z, _pf.z * top, W.accel, dt);

  // Moves the full step, else slides along one axis.
  const mx = player.vel.x * dt, mz = player.vel.z * dt, len = Math.hypot(mx, mz);
  if (len > 1e-5) {
    for (const [tx, tz] of [[mx, mz], [mx, 0], [0, mz]]) {
      const l = Math.hypot(tx, tz);
      if (l < 1e-6) continue;
      const sg = stepGround(p.x + tx, p.z + tz, p.y, l);
      if (sg === null) continue;
      // Steep climbs shorten the stride.
      const grade = (sg - p.y) / l;
      const f = grade <= W.slowSlope ? 1
        : 1 - (1 - W.steepSpeed) * Math.min(1, (grade - W.slowSlope) / (W.maxSlope - W.slowSlope));
      pushOffTrunks(p.x + tx * f, p.z + tz * f, _pr);
      if (stepGround(_pr.x, _pr.z, p.y, l * f) === null) continue;
      p.x = _pr.x;
      p.z = _pr.z;
      break;
    }
  }

  // Feet follow slopes up and down; a drop steeper than the slope limit falls under gravity.
  const g = surfaceHeight(p.x, p.z);
  if (player.vy === 0 && p.y - g <= W.maxSlope * len + 0.05) {
    p.y = g;
  } else {
    player.vy -= W.gravity * dt;
    p.y += player.vy * dt;
    if (p.y <= g) { p.y = g; player.vy = 0; }
  }
  // Deep water: starts swimming once the feet reach it (walking in, or falling from a ledge).
  if (g < -CONFIG.swim.enterDepth && p.y <= Math.max(g, 0)) { startSwim(); updateSwim(dt); return; }

  const speed = Math.hypot(player.vel.x, player.vel.z);
  const grounded = player.vy === 0;
  if (grounded) player.step += stepRate(speed) * dt; // one unit per step
  const bob = grounded ? 0.035 * Math.min(1, speed / W.speed) * (Math.abs(Math.sin(player.step * Math.PI)) - 0.5) : 0; // lowest at each footfall
  player.head.position.set(p.x, p.y + W.eyeHeight + bob, p.z);
  player.head.rotation.set(0, look.yaw, 0);
  camera.rotation.set(look.pitch, 0, 0);
}

// Starts on foot on the beach of the spawn giant nearest the origin, the jet ski beached beside it.
function spawnOnBeach() {
  const isl = giants.get(FORCED_GIANT.join(','));
  if (isl) landOnBeach(isl, 0, 0);
}

// Puts the player on the beach point of `isl` nearest (fromX, fromZ), the jet ski beached beside it.
function landOnBeach(isl, fromX, fromZ) {
  let best = null, bestD = Infinity;
  for (let i = 0; i < 720; i++) {
    const th = (i / 720) * Math.PI * 2;
    if (tabAt(isl.bTab, th) < 0.9) continue;
    const r = tabAt(isl.rTab, th), x = isl.cx + Math.cos(th) * r, z = isl.cz + Math.sin(th) * r;
    const d = Math.hypot(x - fromX, z - fromZ);
    if (d < bestD) { bestD = d; best = th; }
  }
  if (best === null) return false;
  const c = Math.cos(best), s = Math.sin(best);
  let r = tabAt(isl.rTab, best);
  while (surfaceHeight(isl.cx + c * r, isl.cz + s * r) > -0.15 && r < isl.maxR + 200) r += 0.25;
  jetski.group.position.set(isl.cx + c * r, 0, isl.cz + s * r);
  jetski.heading = Math.atan2(c, s); // nose toward the island centre
  jetski.speed = 0;
  jetski.vel.set(0, 0, 0);
  player.swimming = false;
  look.yaw = 0;
  updateIslands(jetski.group.position, true);
  disembark(jetski.heading);
  return true;
}
