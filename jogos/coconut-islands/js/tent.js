// Ridge tent: pitched anywhere on dry island ground (C), packed again (C), or moved by pitching elsewhere.
// `camp` is plain data, ready for the save.
const TENT = {
  size: [1.8, 2.2, 1.3], // m, width × depth × ridge height
  ahead: 2,              // m from the feet to the tent centre
  maxStep: 0.7,          // m, height spread allowed under the corners
  near: 3,               // m from the centre to pack it
  inside: 1.3,           // m from the centre counted as inside
};
const camp = { tent: null }; // { x, y, z, yaw }
let tentMesh = null;

const tentMat = new THREE.MeshLambertMaterial({ color: '#e8742c', side: THREE.DoubleSide });
const tentFloorMat = new THREE.MeshLambertMaterial({ color: '#5a4632' });

function buildTentMesh() {
  const [w, d, h] = TENT.size, x = w / 2, z = d / 2;
  // Two roof slopes and the back wall; the front (+z) stays open.
  const v = [
    -x, 0, -z, -x, 0, z, 0, h, z, -x, 0, -z, 0, h, z, 0, h, -z,
    x, 0, -z, 0, h, -z, 0, h, z, x, 0, -z, 0, h, z, x, 0, z,
    -x, 0, -z, 0, h, -z, x, 0, -z,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0.02, 0), tentFloorMat);
  g.add(new THREE.Mesh(geo, tentMat), floor);
  return g;
}

function placeTentMesh() {
  if (tentMesh) { scene.remove(tentMesh); tentMesh = null; }
  const c = camp.tent;
  if (!c) return;
  tentMesh = buildTentMesh();
  tentMesh.position.set(c.x, c.y, c.z);
  tentMesh.rotation.y = c.yaw; // open side toward where the player stood
  scene.add(tentMesh);
}

function tentDist() {
  const c = camp.tent;
  return c && player.onFoot ? Math.hypot(player.pos.x - c.x, player.pos.z - c.z) : Infinity;
}

const nearTent = () => tentDist() < TENT.near;
const insideTent = () => tentDist() < TENT.inside;

// Spot ahead of the feet, or null where it is wet, steep or among trunks.
function tentSpot() {
  if (!player.onFoot || player.swimming || player.vy !== 0) return null;
  const sy = Math.sin(look.yaw), cy = Math.cos(look.yaw);
  const x = player.pos.x - sy * TENT.ahead, z = player.pos.z - cy * TENT.ahead;
  const isl = islandAt(x, z);
  if (!isl) return null;
  const [w, d] = TENT.size;
  let lo = Infinity, hi = -Infinity;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
    const px = x + cy * a * w / 2 - sy * b * d / 2, pz = z - sy * a * w / 2 - cy * b * d / 2;
    const g = surfaceHeight(px, pz);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  if (lo < 0.15 || hi - lo > TENT.maxStep) return null;
  let blocked = false;
  forTrunksNear(isl, x, z, tr => { if (Math.hypot(tr.x - x, tr.z - z) < tr.r + d / 2) blocked = true; });
  return blocked ? null : { x: +x.toFixed(2), y: +lo.toFixed(2), z: +z.toFixed(2), yaw: +look.yaw.toFixed(3) };
}

function toggleTent() {
  if (!player.onFoot || player.swimming) return;
  if (nearTent()) {
    camp.tent = null;
    placeTentMesh();
    return showNotice(t('tentPacked'));
  }
  const spot = tentSpot();
  if (!spot) return showNotice(t('tentNoRoom'));
  camp.tent = spot;
  placeTentMesh();
  showNotice(t('tentPitched'));
}

keyActions.KeyC = toggleTent;
