// Swimming: at the surface by default; Shift dives, Space rises. Under water the swimmer holds its depth.
// While swimming, player.pos is the eye position.
Object.assign(player, { swimming: false, air: CONFIG.swim.air, outOfAir: false });

function startSwim() {
  const p = player.pos;
  player.swimming = true;
  p.y += CONFIG.walk.eyeHeight * 0.4; // from the feet to roughly the eye, with the momentum of the fall
  player.vy = Math.min(0, player.vy) * 0.35;
}

function standUp(x, g, z) {
  player.swimming = false;
  player.pos.set(x, g, z);
  player.vy = 0;
}

// Off the jet ski on the side with deeper water; stands where it is shallow.
function jumpOff() {
  const p = jetski.group.position, h = jetski.heading;
  const sides = [1, -1].map(k => [p.x + Math.cos(h) * 1.3 * k, p.z - Math.sin(h) * 1.3 * k]);
  const [x, z] = surfaceHeight(...sides[0]) <= surfaceHeight(...sides[1]) ? sides[0] : sides[1];
  const g = surfaceHeight(x, z);
  player.pos.set(x, CONFIG.swim.eye, z);
  player.vel.set(0, 0, 0);
  player.vy = -1.2;
  player.onFoot = true;
  player.swimming = true;
  if (g > -CONFIG.swim.enterDepth) standUp(x, g, z);
  jetski.ridden = false;
  look.yaw = h + look.yaw;
  look.free = true;
  player.head.add(camera);
  camera.rotation.set(look.pitch, 0, 0);
}

function canJumpOff() {
  return jetski.ridden && Math.abs(jetski.speed) < 0.6;
}

function updateSwim(dt) {
  const S = CONFIG.swim, W = CONFIG.walk, p = player.pos;
  updateLook(dt, false);

  const under = p.y < -0.05;
  const fwd = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0);
  const side = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
  const sy = Math.sin(look.yaw), cy = Math.cos(look.yaw);
  _pf.set(-sy * fwd + cy * side, 0, -cy * fwd - sy * side);
  if (_pf.lengthSq() > 1) _pf.normalize();
  const spice = jetski.turbo ? 10 : 1;
  const top = (under ? S.speedUnder : S.speed) * spice;
  player.vel.x = smoothTo(player.vel.x, _pf.x * top, S.accel, dt);
  player.vel.z = smoothTo(player.vel.z, _pf.z * top, S.accel, dt);

  // Air: spent under water; running out forces the swimmer up until enough is back.
  if (under) player.air = Math.max(0, player.air - dt);
  else player.air = Math.min(S.air, player.air + S.airRefill * dt);
  if (player.air <= 0) player.outOfAir = true;
  else if (player.outOfAir && player.air >= S.air * S.airResume) player.outOfAir = false;

  const vTarget = player.outOfAir || keysDown.has('Space') ? S.riseFast * spice : held('dash') ? -S.dive * spice : under ? 0 : S.rise;
  player.vy = smoothTo(player.vy, vTarget, 2.5, dt);
  p.y = Math.min(S.eye, p.y + player.vy * dt);
  if (p.y >= S.eye && player.vy > 0) player.vy = 0;

  const nx = p.x + player.vel.x * dt, nz = p.z + player.vel.z * dt;
  const g = surfaceHeight(nx, nz);
  if (g > -W.wadeMax) {
    // Shallow enough to stand: steps out near the surface onto a low shore, else the shore blocks.
    if (p.y > -0.8 && g < 0.6) { standUp(nx, g, nz); return; }
    player.vel.x = player.vel.z = 0;
  } else if (seabedHeight(nx, nz) + S.floorClear < p.y + 0.4) {
    p.x = nx;
    p.z = nz;
  } else {
    player.vel.x = player.vel.z = 0;
  }
  p.y = Math.max(p.y, seabedHeight(p.x, p.z) + S.floorClear);

  const bob = under ? 0 : 0.04 * Math.sin(oceanUniforms.time.value * 1.7);
  player.head.position.set(p.x, p.y + bob, p.z);
  player.head.rotation.set(0, look.yaw, 0);
  camera.rotation.set(look.pitch, 0, 0);
}
