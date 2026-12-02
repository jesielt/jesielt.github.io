// Dome tent: pitched anywhere on dry island ground (C), packed again (C), or moved by pitching elsewhere.
// Floor at the highest ground under it, with a bathtub skirt down to the lowest, so the terrain stays out.
// `camp` is plain data, ready for the save.
const TENT = {
  radius: 1.15,   // m, dome base
  height: 1.25,   // m
  skirt: 0.14,    // m of grey bathtub floor above the ground
  ahead: 2.2,     // m from the feet to the tent centre
  maxStep: 0.45,  // m, height spread allowed under the floor
  near: 3,        // m from the centre to sleep or pack it
  door: 0.75,     // rad, width of the doorway
  doorTop: 0.8,   // rad from the apex where the doorway ends
};
const camp = { tent: null }; // { x, y, z, yaw, low }
let tentMesh = null;

const tentMats = {
  body: new THREE.MeshLambertMaterial({ color: '#f07a1e', side: THREE.DoubleSide }),
  fly: new THREE.MeshLambertMaterial({ color: '#f6b51e', side: THREE.DoubleSide }),
  tub: new THREE.MeshLambertMaterial({ color: '#4a4d52', side: THREE.DoubleSide }),
  floor: new THREE.MeshLambertMaterial({ color: '#7a3424' }),
  bag: new THREE.MeshLambertMaterial({ color: '#9a5a34' }),
  pole: new THREE.MeshLambertMaterial({ color: '#b9c2cc' }),
  stake: new THREE.MeshLambertMaterial({ color: '#e8561c' }),
  line: new THREE.LineBasicMaterial({ color: '#5fa8d8' }),
};

// Point on the dome (local), at azimuth phi from +x toward +z and polar angle theta from the apex.
function domePoint(phi, theta, out = new THREE.Vector3(), grow = 1) {
  const R = TENT.radius * grow;
  return out.set(R * Math.sin(theta) * Math.cos(phi), TENT.skirt + TENT.height * Math.cos(theta), R * Math.sin(theta) * Math.sin(phi));
}

// Shell between polar angles t0..t1, leaving out the azimuth gap `gap` around +z (the door).
function domeShell(t0, t1, gap, mat) {
  const nPhi = 20, nT = 4, pos = [], P = new THREE.Vector3();
  const start = Math.PI / 2 + gap / 2, span = TAU - gap;
  for (let j = 0; j <= nT; j++) {
    for (let i = 0; i <= nPhi; i++) {
      domePoint(start + span * i / nPhi, t0 + (t1 - t0) * j / nT, P);
      pos.push(P.x, P.y, P.z);
    }
  }
  const idx = [];
  for (let j = 0; j < nT; j++) {
    for (let i = 0; i < nPhi; i++) {
      const a = j * (nPhi + 1) + i, b = a + nPhi + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function buildTentMesh(c) {
  const T = TENT, M = tentMats, g = new THREE.Group();
  const drop = c.y - c.low; // floor height above the lowest ground under it
  g.add(domeShell(0, T.doorTop, 0, M.fly), domeShell(T.doorTop, Math.PI / 2, T.door, M.body));
  // Bathtub floor: grey wall from below the lowest ground up to the skirt, closed by the floor.
  const tubH = T.skirt + drop + 0.1;
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(T.radius, T.radius, tubH, 20, 1, true), M.tub);
  tub.position.y = T.skirt - tubH / 2;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(T.radius, 20).rotateX(-Math.PI / 2), M.floor);
  floor.position.y = 0.02;
  // Rolled sleeping bag inside, toward the back.
  const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.9, 3, 8).rotateZ(Math.PI / 2), M.bag);
  bag.position.set(0, 0.22, -0.35);
  g.add(tub, floor, bag);
  // Two crossing poles along the diagonals, a stake and a guy line at each foot.
  const P = new THREE.Vector3(), Q = new THREE.Vector3();
  const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
  for (const phi of [Math.PI / 4, 3 * Math.PI / 4]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const th = -Math.PI / 2 + Math.PI * i / 16;
      pts.push(domePoint(phi + (th < 0 ? Math.PI : 0), Math.abs(th), new THREE.Vector3(), 1.03));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 5), M.pole));
    for (const f of [phi, phi + Math.PI]) {
      domePoint(f, Math.PI / 2 - 0.55, P, 1.02);
      const sx = Math.cos(f) * T.radius * 1.45, sz = Math.sin(f) * T.radius * 1.45;
      // Local to world: rotation.y = yaw maps (x, z) to (x cos + z sin, -x sin + z cos).
      const gy = surfaceHeight(c.x + sx * cos + sz * sin, c.z - sx * sin + sz * cos) - c.y;
      Q.set(sx, gy + 0.06, sz);
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.25, 5), M.stake);
      stake.position.set(sx, gy + 0.02, sz);
      g.add(stake, new THREE.Line(new THREE.BufferGeometry().setFromPoints([P.clone(), Q.clone()]), M.line));
    }
  }
  return g;
}

function placeTentMesh() {
  if (tentMesh) {
    scene.remove(tentMesh);
    tentMesh.traverse(o => o.geometry && o.geometry.dispose());
    tentMesh = null;
  }
  const c = camp.tent;
  if (!c) return;
  tentMesh = buildTentMesh(c);
  tentMesh.position.set(c.x, c.y, c.z);
  tentMesh.rotation.y = c.yaw; // door toward where the player stood
  scene.add(tentMesh);
}

function tentDist() {
  const c = camp.tent;
  return c && player.onFoot ? Math.hypot(player.pos.x - c.x, player.pos.z - c.z) : Infinity;
}

const nearTent = () => tentDist() < TENT.near;

// Spot ahead of the feet, or null where it is wet, uneven or among trunks.
function tentSpot() {
  if (!player.onFoot || player.swimming || player.vy !== 0) return null;
  const T = TENT, x = player.pos.x - Math.sin(look.yaw) * T.ahead, z = player.pos.z - Math.cos(look.yaw) * T.ahead;
  const isl = islandAt(x, z);
  if (!isl) return null;
  let lo = Infinity, hi = -Infinity;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const g = surfaceHeight(x + i * T.radius / 2, z + j * T.radius / 2);
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
    }
  }
  if (lo < 0.15 || hi - lo > T.maxStep) return null;
  let blocked = false;
  forTrunksNear(isl, x, z, tr => { if (Math.hypot(tr.x - x, tr.z - z) < tr.r + T.radius * 1.5) blocked = true; });
  if (blocked) return null;
  return { x: +x.toFixed(2), y: +hi.toFixed(2), z: +z.toFixed(2), yaw: +look.yaw.toFixed(3), low: +lo.toFixed(2) };
}

function toggleTent() {
  if (!player.onFoot || player.swimming) return;
  if (nearTent()) {
    camp.tent = null;
    placeTentMesh();
    putOutFire();
    return showNotice(t('tentPacked'));
  }
  const spot = tentSpot();
  if (!spot) return showNotice(t('tentNoRoom'));
  putOutFire();
  camp.tent = spot;
  placeTentMesh();
  lightFireBy(spot);
  showNotice(t('tentPitched'));
}

keyActions.KeyC = toggleTent;
