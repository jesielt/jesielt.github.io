// Retro jet ski model: lofted V hull, saddle seat, cowling with handlebar, windshield, digital speed screen, lamp.
// Jet ski local: origin at the waterline, forward = -z. Stern at z = 1.6, bow tip at z = -1.8.

// Hull stations, stern to bow: z, half width, keel y, chine y, gunwale y.
const JETSKI_HULL = [
  [1.6, 0.46, -0.10, -0.04, 0.28],
  [1.25, 0.52, -0.16, -0.06, 0.30],
  [0.6, 0.56, -0.21, -0.07, 0.34],
  [-0.2, 0.55, -0.22, -0.06, 0.37],
  [-0.9, 0.47, -0.17, -0.01, 0.42],
  [-1.4, 0.30, -0.03, 0.10, 0.50],
  [-1.8, 0.0, 0.30, 0.40, 0.62],
];
const JETSKI_STRIPE = 0.11; // m, height of the coloured band under the gunwale
const JETSKI_CROWN = 0.03;  // m, deck rise at the centre line

const SPEEDO = {
  pos: new THREE.Vector3(0, 0.95, -0.58),
  tilt: -0.36,     // rad, screen turned up toward the rider's eye
  w: 0.24, h: 0.12,  // m, housing
  maxKmh: 100,     // full bar graph
  lit: '#7dffc4', unlit: '#1c3a31', back: '#0e1d19', hot: '#ff7a52',
};
// Seven-segment bits a..g per digit.
const SEVEN_SEG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

const HEADLIGHT_POS = new THREE.Vector3(0, 0.62, -1.47); // lamp at the cowling front
const jetskiParts = {}; // meshes and materials updated at run time

// Hull section at z, interpolated between stations.
function hullAt(z) {
  const H = JETSKI_HULL;
  let i = 0;
  while (i < H.length - 2 && z < H[i + 1][0]) i++;
  const a = H[i], b = H[i + 1];
  const t = Math.min(1, Math.max(0, (a[0] - z) / (a[0] - b[0])));
  const l = k => a[k] + (b[k] - a[k]) * t;
  return { w: l(1), keel: l(2), chine: l(3), top: l(4) };
}

// Triangles between consecutive rings, for segments from..to-1 of each ring.
function loftGeometry(rings, from = 0, to = rings[0].length - 1) {
  const pos = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let k = from; k < to; k++) pos.push(...a[k], ...b[k], ...a[k + 1], ...a[k + 1], ...b[k], ...b[k + 1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Fan from the centroid closing a ring.
function capGeometry(ring) {
  const c = [0, 0, 0];
  ring.forEach(p => { c[0] += p[0] / ring.length; c[1] += p[1] / ring.length; c[2] += p[2] / ring.length; });
  const pos = [];
  ring.forEach((p, i) => pos.push(...c, ...p, ...ring[(i + 1) % ring.length]));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Rounded-top profile standing on the deck: seat and cowling.
function moundRing(z, w, h) {
  const b = hullAt(z).top + JETSKI_CROWN * 0.6, t = Math.max(b + 0.03, b + h);
  return [[-w, b, z], [-w, b + (t - b) * 0.65, z], [-w * 0.55, t, z], [w * 0.55, t, z], [w, b + (t - b) * 0.65, z], [w, b, z]];
}

function canvasTexture(size, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Digital speed screen: three seven-segment digits and a bar graph, on a 256 × 128 canvas.
function drawSpeedo(x, kmh) {
  const S = SPEEDO;
  x.fillStyle = S.back;
  x.fillRect(0, 0, 256, 128);
  const digits = String(Math.min(999, kmh)).padStart(3, ' ');
  const W = 44, H = 80, t = 9, half = H / 2 - 1.5 * t;
  for (let i = 0; i < 3; i++) {
    const x0 = 22 + i * 58, y0 = 10, bits = digits[i] === ' ' ? 0 : SEVEN_SEG[+digits[i]];
    const segs = [
      [x0 + t, y0, W - 2 * t, t], [x0 + W - t, y0 + t, t, half], [x0 + W - t, y0 + H / 2 + t / 2, t, half],
      [x0 + t, y0 + H - t, W - 2 * t, t], [x0, y0 + H / 2 + t / 2, t, half], [x0, y0 + t, t, half],
      [x0 + t, y0 + H / 2 - t / 2, W - 2 * t, t],
    ];
    segs.forEach((r, k) => { x.fillStyle = bits >> k & 1 ? S.lit : S.unlit; x.fillRect(...r); });
  }
  x.fillStyle = S.lit;
  x.font = 'bold 20px sans-serif';
  x.textAlign = 'left';
  x.fillText('km/h', 196, 86);
  const n = 12, filled = Math.round(n * Math.min(1, kmh / S.maxKmh));
  for (let i = 0; i < n; i++) {
    x.fillStyle = i >= filled ? S.unlit : i >= n - 2 ? S.hot : S.lit;
    x.fillRect(16 + i * 19, 102, 15, 14);
  }
}

function buildJetskiModel() {
  const c = CONFIG.colors;
  const g = jetski.group;
  const mat = (hex, extra) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true, side: THREE.DoubleSide, ...extra });
  const hullMat = mat(c.hull), stripeMat = mat(c.stripe), deckMat = mat(c.deck), seatMat = mat(c.seat);
  const chromeMat = mat(c.chrome), gripMat = mat(c.grip);
  const add = (geo, m) => { const mesh = new THREE.Mesh(geo, m); g.add(mesh); return mesh; };

  // Hull ring: port gunwale, stripe, chine, keel, chine, stripe, starboard gunwale, deck crown, back to port gunwale.
  const rings = JETSKI_HULL.map(([z, w, k, ch, top]) => [
    [-w, top, z], [-w * 0.97, top - JETSKI_STRIPE, z], [-w * 0.82, ch, z], [0, k, z],
    [w * 0.82, ch, z], [w * 0.97, top - JETSKI_STRIPE, z], [w, top, z],
    [w * 0.45, top + JETSKI_CROWN, z], [-w * 0.45, top + JETSKI_CROWN, z], [-w, top, z],
  ]);
  add(loftGeometry(rings, 0, 1), stripeMat);
  add(loftGeometry(rings, 1, 5), hullMat);
  add(loftGeometry(rings, 5, 6), stripeMat);
  add(loftGeometry(rings, 6, 9), deckMat);
  add(capGeometry(rings[0].slice(0, 9)), hullMat); // transom

  // Saddle seat; the deck behind it is the boarding platform.
  const seat = [[1.2, 0.13, 0.08], [1.08, 0.2, 0.19], [0.6, 0.22, 0.22], [0.15, 0.2, 0.21], [-0.02, 0.14, 0.13]]
    .map(([z, w, h]) => moundRing(z, w, h));
  add(loftGeometry(seat), seatMat);
  add(capGeometry(seat[0]), seatMat);
  add(capGeometry(seat[seat.length - 1]), seatMat);

  // Raised rails along the gunwales mark the footwells beside the seat.
  for (const s of [-1, 1]) {
    const rail = add(new THREE.BoxGeometry(0.06, 0.07, 1.25), hullMat);
    rail.position.set(s * 0.5, 0.38, 0.55);
  }

  // Cowling rising from the seat front toward the handlebar, falling to the bow.
  const cowl = [[0.0, 0.25, 0.08], [-0.3, 0.33, 0.33], [-0.55, 0.36, 0.42], [-0.85, 0.34, 0.33], [-1.2, 0.24, 0.17], [-1.55, 0.07, 0.04]]
    .map(([z, w, h]) => moundRing(z, w, h));
  add(loftGeometry(cowl), stripeMat);
  add(capGeometry(cowl[0]), stripeMat);
  add(capGeometry(cowl[cowl.length - 1]), stripeMat);

  // Steering column and swept-back handlebar with rounded grips.
  const tube = (a, b, r, m, seg = 7) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const mesh = add(new THREE.CylinderGeometry(r, r, dir.length(), seg), m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  tube(v(0, 0.64, -0.36), v(0, 0.84, -0.26), 0.03, chromeMat);
  tube(v(-0.13, 0.84, -0.25), v(0.13, 0.84, -0.25), 0.016, chromeMat);
  for (const s of [-1, 1]) {
    tube(v(s * 0.13, 0.84, -0.25), v(s * 0.3, 0.865, -0.18), 0.016, chromeMat);
    tube(v(s * 0.3, 0.865, -0.18), v(s * 0.41, 0.88, -0.15), 0.025, gripMat);
    const end = add(new THREE.SphereGeometry(0.028, 7, 5), gripMat);
    end.position.set(s * 0.41, 0.88, -0.15);
  }

  // Tall wraparound windshield: three tinted panels.
  const glass = mat(c.glass, { transparent: true, opacity: 0.38, depthWrite: false });
  const low = [[-0.27, 0.74, -0.84], [-0.11, 0.76, -0.9], [0.11, 0.76, -0.9], [0.27, 0.74, -0.84]];
  const high = [[-0.33, 1.0, -0.73], [-0.14, 1.02, -0.8], [0.14, 1.02, -0.8], [0.33, 1.0, -0.73]];
  add(loftGeometry([low, high]), glass).renderOrder = 1;
  tube(v(...high[0]), v(...high[1]), 0.008, chromeMat, 4);
  tube(v(...high[1]), v(...high[2]), 0.008, chromeMat, 4);
  tube(v(...high[2]), v(...high[3]), 0.008, chromeMat, 4);

  // Digital speed screen in a dark housing on a stalk.
  tube(v(0, 0.74, -0.64), v(0, 0.9, -0.63), 0.045, stripeMat, 8);
  const speedo = new THREE.Group();
  speedo.position.copy(SPEEDO.pos);
  speedo.rotation.x = SPEEDO.tilt;
  g.add(speedo);
  speedo.add(new THREE.Mesh(new THREE.BoxGeometry(SPEEDO.w, SPEEDO.h, 0.06), gripMat));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(SPEEDO.w, 0.012, 0.05), gripMat); // sun hood
  visor.position.set(0, SPEEDO.h / 2, 0.045);
  speedo.add(visor);
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 128;
  drawSpeedo(screenCanvas.getContext('2d'), 0);
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SPEEDO.w * 0.88, SPEEDO.h * 0.78), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.position.z = 0.031;
  speedo.add(screen);

  // Round headlamp at the front of the cowling.
  const lamp = new THREE.Group();
  lamp.position.copy(HEADLIGHT_POS);
  lamp.rotation.x = 0.15;
  g.add(lamp);
  lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.08, 12).rotateX(Math.PI / 2), chromeMat));
  const lensMat = new THREE.MeshLambertMaterial({ color: '#fff4d2', emissive: '#ffe9b0', emissiveIntensity: 0 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 12), lensMat);
  lens.rotation.y = Math.PI;
  lens.position.z = -0.041;
  lamp.add(lens);

  // Racing roundel with the number on each side, below the stripe.
  const roundel = canvasTexture(128, (x, n) => {
    const m = n / 2;
    x.fillStyle = c.stripe; x.beginPath(); x.arc(m, m, m, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(m, m, m - 10, 0, Math.PI * 2); x.fill();
    x.fillStyle = c.grip; x.font = 'bold 78px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('7', m, m + 4);
  });
  // Opaque cutout, so the sea is never drawn behind it; vertices follow the hull side surface.
  const roundelMat = new THREE.MeshLambertMaterial({
    map: roundel, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const sideX = (y, z) => {
    const h = hullAt(z), yTop = h.top - JETSKI_STRIPE, t = (y - h.chine) / (yTop - h.chine);
    return h.w * (0.82 + 0.15 * t);
  };
  const size = 0.16, zc = -0.55, yc = 0.17; // m; stays between the stripe and the waterline
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(size, size, 4, 4), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = yc + pos.getY(i), z = zc - s * pos.getX(i); // reads left to right from either side
      pos.setXYZ(i, s * (sideX(y, z) + 0.004), y, z);
    }
    geo.computeVertexNormals();
    add(geo, roundelMat);
  }

  Object.assign(jetskiParts, { screenCanvas, screenTex, lensMat, shownKmh: 0 });
}

buildJetskiModel();
castShadows(jetski.group);

// Redraws the screen when the shown speed changes.
function updateJetskiSpeedo() {
  const p = jetskiParts, kmh = Math.round(Math.max(0, jetski.speed) * 3.6);
  if (kmh === p.shownKmh) return;
  p.shownKmh = kmh;
  drawSpeedo(p.screenCanvas.getContext('2d'), kmh);
  p.screenTex.needsUpdate = true;
}

// Lamp lens glows with the headlight, 0..1.
function updateJetskiModelLamp(on) {
  jetskiParts.lensMat.emissiveIntensity = on;
}
