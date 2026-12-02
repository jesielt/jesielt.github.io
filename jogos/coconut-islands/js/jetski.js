// Low-poly jet ski with the rider camera fixed to it: camera and hull share pitch, roll and heading.
// Origin at the waterline, centre of the hull; forward = -z.
const jetski = {
  group: new THREE.Group(),
  head: new THREE.Object3D(),
  heading: 0,
  speed: 0,       // m/s along the heading
  vel: new THREE.Vector3(),
  steer: 0,
  lean: 0,
  pitch: 0,
  time: 0,
  turbo: false,   // "spice things up" (G): ×10 speeds and jump height, on the jet ski, on foot and swimming
  ridden: true,   // false while the player is on foot
};
jetski.group.rotation.order = 'YXZ';

function buildJetskiModel() {
  const c = CONFIG.colors;
  const mat = hex => new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
  const hullMat = mat(c.hull), trimMat = mat(c.trim), seatMat = mat(c.seat);
  const g = jetski.group;

  // Top-view outline (y here = forward), extruded upward.
  const outline = new THREE.Shape();
  [[0, 1.65], [0.42, 1.05], [0.6, 0.2], [0.58, -1.2], [0.48, -1.6], [-0.48, -1.6], [-0.58, -1.2], [-0.6, 0.2], [-0.42, 1.05]]
    .forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)));
  const hullGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.5, bevelEnabled: false });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.18, 0);
  g.add(new THREE.Mesh(hullGeo, hullMat));

  const deckGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.08, bevelEnabled: false });
  deckGeo.rotateX(-Math.PI / 2);
  deckGeo.scale(0.82, 1, 0.82);
  deckGeo.translate(0, 0.32, 0);
  g.add(new THREE.Mesh(deckGeo, trimMat));

  const box = (w, h, d, m, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  box(0.5, 0.2, 1.3, seatMat, 0, 0.5, 0.55);              // seat
  box(0.62, 0.22, 0.55, trimMat, 0, 0.48, -0.55);         // console
  const column = box(0.08, 0.3, 0.08, seatMat, 0, 0.68, -0.32);
  column.rotation.x = -0.45;
  box(0.7, 0.035, 0.035, seatMat, 0, 0.84, -0.22);        // handlebar
  box(0.11, 0.05, 0.05, mat('#111111'), -0.33, 0.84, -0.22);
  box(0.11, 0.05, 0.05, mat('#111111'), 0.33, 0.84, -0.22);
  const shield = box(0.5, 0.03, 0.3, mat('#1b3d4f'), 0, 0.66, -0.78); // windshield
  shield.rotation.x = 0.5;
}
buildJetskiModel();

jetski.head.position.set(0, CONFIG.eyeHeight, CONFIG.eyeBack);
jetski.group.add(jetski.head);
jetski.head.add(camera);
scene.add(jetski.group);

const _forward = new THREE.Vector3();
const _eye = new THREE.Vector3();

function toggleSpice() {
  jetski.turbo = !jetski.turbo;
  document.querySelector('.speed').classList.toggle('debug', jetski.turbo);
  if (typeof refreshSpiceButton === 'function') refreshSpiceButton();
}
keyActions.KeyG = toggleSpice;

function jetskiForward(out) {
  return out.set(-Math.sin(jetski.heading), 0, -Math.cos(jetski.heading));
}

function updateJetski(dt) {
  const j = CONFIG.jetski;
  const s = jetski;
  s.time += dt;
  const input = a => s.ridden && held(a);
  const throttle = input('forward');
  const dash = throttle && input('dash');
  const top = s.turbo ? j.debugSpeed : dash ? j.speedDash : j.speedMax;
  const accel = s.turbo ? j.debugAccel : dash ? j.dashAccel : j.accel;

  if (throttle) {
    if (s.speed < top) s.speed = Math.min(top, s.speed + accel * dt);
    else s.speed = smoothTo(s.speed, top, 0.8, dt);
  } else if (input('back')) {
    s.speed = Math.max(0, s.speed - j.brake * dt);
  } else {
    s.speed = smoothTo(s.speed, 0, j.drag, dt);
  }

  const steerIn = (input('left') ? 1 : 0) - (input('right') ? 1 : 0);
  s.steer = smoothTo(s.steer, steerIn, 6, dt);
  const authority = Math.min(1, Math.max(0.25, Math.abs(s.speed) / 6)) * Math.sign(s.speed || 1);
  s.heading += s.steer * j.turnRate * authority * dt;

  // Velocity lags behind the heading: slight drift in hard turns.
  jetskiForward(_forward).multiplyScalar(s.speed);
  s.vel.x = smoothTo(s.vel.x, _forward.x, j.grip, dt);
  s.vel.z = smoothTo(s.vel.z, _forward.z, j.grip, dt);
  // Stops dead where the shore or rocks are just ahead of the hull, along the travel direction.
  const v = Math.hypot(s.vel.x, s.vel.z);
  if (v > 1e-4) {
    const p = s.group.position, reach = 1.7 / v;
    const nx = p.x + s.vel.x * dt, nz = p.z + s.vel.z * dt;
    const ax = nx + s.vel.x * reach, az = nz + s.vel.z * reach;
    let blocked = shoreBlocked(ax, az), land = false;
    // Beaches let the hull glide over the shallows until the nose touches sand.
    if (blocked && beachAt(ax, az)) {
      if (groundHeight(ax, az) < CONFIG.walk.beachStop) blocked = false;
      else land = s.ridden;
    }
    if (blocked) {
      const dir = Math.atan2(-s.vel.x, -s.vel.z);
      s.speed = 0;
      s.vel.set(0, 0, 0);
      if (land) disembark(dir);
    } else {
      p.x = nx;
      p.z = nz;
    }
  }

  const fast = Math.min(1, Math.max(0, s.speed) / j.speedMax);
  s.lean = smoothTo(s.lean, s.steer * j.leanMax * fast, 5, dt);
  // Nose lifts while accelerating out of the water, then levels when planing.
  const lift = throttle && s.speed < j.speedMax * 0.6 ? 0.07 : 0.015 * fast;
  s.pitch = smoothTo(s.pitch, lift, 2.5, dt);

  // Swell bob plus speed-dependent chop.
  const t = s.time;
  const chop = fast * (0.025 * Math.sin(t * 11.3) + 0.015 * Math.sin(t * 17.9 + 1.3));
  s.group.position.y = 0.05 * Math.sin(t * 1.1) + 0.03 * Math.sin(t * 1.7 + 2) + chop;
  s.group.rotation.set(
    s.pitch + 0.015 * Math.sin(t * 1.3 + 0.7) + chop * 0.4,
    s.heading,
    s.lean + 0.02 * Math.sin(t * 0.9 + 1.1),
  );

  if (!s.ridden) return;
  updateLook(dt, Math.abs(s.speed) > 2);
  s.head.rotation.y = look.yaw;
  camera.rotation.set(look.pitch, 0, 0);
}

// World position of the camera, riding or on foot.
function eyePosition() {
  return camera.getWorldPosition(_eye);
}
