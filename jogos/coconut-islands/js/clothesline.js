// Clothesline beside the pitched tent: two posts, a cord and a blue towel swaying in the wind.
// Built in the tent's frame (door toward +z), at CLOTHESLINE.x; mirrored to the other side when that one is wet.
const CLOTHESLINE = {
  x: -4,          // m from the tent centre, sideways (+ right of the door seen from outside)
  z: 2.6,         // m from the tent centre toward the door, to the middle of the cord
  half: 1.3,       // m, half the distance between the posts
  height: 1.55,    // m, cord above the ground at the posts
  sag: 0.1,        // m, cord dip at the middle
  towel: [0.8, 1.2], // m, width along the cord × hanging length
  sway: 0.07,      // rad
};
let clotheslineMesh = null;

const clotheslineMats = {
  post: new THREE.MeshLambertMaterial({ color: '#8a6440', flatShading: true }),
  cord: new THREE.MeshLambertMaterial({ color: '#ece6d6' }),
  peg: new THREE.MeshLambertMaterial({ color: '#d8b070' }),
  towel: null, // built on first use
};

// Blue towel with a darker band near each end.
function towelMaterial() {
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#4aa6f0';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#123a78';
  ctx.fillRect(0, 6, 32, 6);
  ctx.fillRect(0, 52, 32, 6);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
}

function placeClothesline() {
  if (clotheslineMesh) {
    scene.remove(clotheslineMesh);
    clotheslineMesh.traverse(o => o.geometry && o.geometry.dispose());
    clotheslineMesh = null;
  }
  const c = camp.tent;
  if (!c) return;
  const L = CLOTHESLINE, M = clotheslineMats, cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
  let x = 0, g0 = 0, g1 = 0;
  for (const side of [L.x, -L.x]) {
    const ground = z => surfaceHeight(c.x + side * cos + z * sin, c.z - side * sin + z * cos);
    [x, g0, g1] = [side, ground(L.z - L.half), ground(L.z + L.half)];
    if (Math.min(g0, g1) >= 0.1) break; // posts on dry ground
  }
  if (Math.min(g0, g1) < 0.1) return;
  const top = Math.max(g0, g1) + L.height;

  const g = new THREE.Group();
  g.position.set(c.x, 0, c.z);
  g.rotation.y = c.yaw;
  for (const [z, gy] of [[L.z - L.half, g0], [L.z + L.half, g1]]) {
    const len = top - gy + 0.35; // 0.25 m buried, 0.1 m above the cord
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, len, 6), M.post);
    post.position.set(x, gy - 0.25 + len / 2, z);
    g.add(post);
  }
  // Parabolic sag between the post tops.
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 6 - 1;
    pts.push(new THREE.Vector3(x, top - L.sag * (1 - u * u), L.z + u * L.half));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.01, 4), M.cord));

  // Towel hangs from the cord: pivot on the cord, cloth below it.
  if (!M.towel) M.towel = towelMaterial();
  const [w, h] = L.towel;
  const towel = new THREE.Group();
  towel.position.set(x, top - L.sag, L.z);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 4, 6).translate(0, -h / 2, 0), M.towel);
  cloth.rotation.y = Math.PI / 2; // width along the cord
  towel.add(cloth);
  for (const k of [-0.32, 0.32]) {
    const peg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.02), M.peg);
    peg.position.set(0, 0.01, k * w);
    towel.add(peg);
  }
  g.add(towel);
  g.userData.towel = towel;
  scene.add(castShadows(g));
  clotheslineMesh = g;
}

function updateClothesline() {
  if (!clotheslineMesh) return;
  const t = oceanUniforms.time.value;
  clotheslineMesh.userData.towel.rotation.z = CLOTHESLINE.sway * (Math.sin(t * 1.3) + 0.4 * Math.sin(t * 3.1));
}
