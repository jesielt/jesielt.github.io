// Campfire lit beside the pitched tent; put out when the tent is packed, removed once the player is far.
// `camp.fires` is plain data, ready for the save.
const BONFIRE = {
  side: [2, 5], // m from the tent centre: 3 m out from the door (+z), a little to the left seen from outside
  forget: 150,      // m from the player at which a cold fire is removed
  light: 12,        // point light intensity at night, cd
  range: 16,        // m
};
camp.fires = []; // { x, y, z, lit }
const fireMeshes = new Map(); // fire -> group

const fireMats = {
  stone: new THREE.MeshLambertMaterial({ color: '#8c8a84', flatShading: true }),
  log: new THREE.MeshLambertMaterial({ color: '#6a4426' }),
  char: new THREE.MeshLambertMaterial({ color: '#2b2622' }),
  flameOut: new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0.85, depthWrite: false }),
  flameIn: new THREE.MeshBasicMaterial({ color: '#ffd35a', transparent: true, opacity: 0.9, depthWrite: false }),
};

// One light shared by the lit fire; always in the scene (adding lights recompiles materials).
const fireLight = new THREE.PointLight('#ff9a40', 0, BONFIRE.range, 2);
scene.add(fireLight);

function buildFire(f) {
  const g = new THREE.Group(), M = fireMats;
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + 0.03 * Math.sin(i * 7.3)), M.stone);
    s.position.set(Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45);
    s.rotation.set(i, i * 2, 0);
    g.add(s);
  }
  const logs = [];
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), f.lit ? M.log : M.char);
    log.rotation.set(1.15, i / 3 * Math.PI, 0, 'YXZ');
    log.position.y = 0.14;
    logs.push(log);
    g.add(log);
  }
  const flames = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 7, 1, true), M.flameOut);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 6, 1, true), M.flameIn);
  outer.position.y = 0.42;
  inner.position.y = 0.33;
  flames.add(outer, inner);
  flames.visible = f.lit;
  g.add(flames);
  g.userData = { flames, logs };
  g.position.set(f.x, f.y, f.z);
  scene.add(castShadows(g));
  fireMeshes.set(f, g);
}

function removeFire(f) {
  const g = fireMeshes.get(f);
  if (g) {
    scene.remove(g);
    g.traverse(o => o.geometry && o.geometry.dispose());
    fireMeshes.delete(f);
  }
  camp.fires.splice(camp.fires.indexOf(f), 1);
}

// Beside the tent `c`, when that spot is dry ground.
function lightFireBy(c) {
  const [sx, sz] = BONFIRE.side, cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
  const x = c.x + sx * cos + sz * sin, z = c.z - sx * sin + sz * cos, y = surfaceHeight(x, z);
  if (y < 0.1) return;
  const f = { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), lit: true };
  camp.fires.push(f);
  buildFire(f);
}

function putOutFire() {
  for (const f of camp.fires) {
    if (!f.lit) continue;
    f.lit = false;
    const g = fireMeshes.get(f);
    g.userData.flames.visible = false;
    for (const log of g.userData.logs) log.material = fireMats.char;
  }
}

function updateBonfires() {
  const p = player.onFoot ? player.pos : jetski.group.position, time = oceanUniforms.time.value;
  let lit = null;
  for (const f of [...camp.fires]) {
    if (f.lit) lit = f;
    else if (Math.hypot(f.x - p.x, f.z - p.z) > BONFIRE.forget) removeFire(f);
  }
  fireLight.intensity = 0;
  if (!lit) return;
  // Flicker: a few incommensurate sines.
  const k = 0.8 + 0.12 * Math.sin(time * 9.1) + 0.08 * Math.sin(time * 23.7) + 0.05 * Math.sin(time * 41.3);
  fireLight.intensity = BONFIRE.light * k * (0.15 + 0.85 * daylight.night); // faint by day
  fireLight.position.set(lit.x, lit.y + 0.7, lit.z);
  const fl = fireMeshes.get(lit).userData.flames;
  fl.scale.set(1 + 0.08 * Math.sin(time * 13.3), k * 1.1, 1 + 0.08 * Math.cos(time * 11.7));
  fl.rotation.y = time * 0.7;
}
