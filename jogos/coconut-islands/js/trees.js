// Procedural coconut trees and palms. A few seeded prototypes per kind and growth stage,
// drawn per island as instanced meshes. Prototypes lean or curve toward local +x.

const TREE_KINDS = ['coconut', 'palm'];
const TREE_STAGES = ['sprout', 'young', 'adult']; // ~2 m, ~4–6 m, ~8–12 m
const TREE_VARIANTS = 4; // coconut variants are sorted by bend: 0 straightest, 3 most bent

// Dark band at the top of each trunk segment, readable from a distance: [height m, colour].
const TRUNK_RING = { coconut: [0.14, '#4e3f2f'], palm: [0.12, '#5f574c'] };
const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
treeMat.userData.shadow = 'trees';
let treeProtos = null; // [kind][stage][variant] -> BufferGeometry

// Triangle soup with flat colours.
function makeMesher() {
  const pos = [], col = [];
  return {
    pos, col,
    tri(a, b, c, color) {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let i = 0; i < 3; i++) col.push(color.r, color.g, color.b);
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      return g;
    },
  };
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tint = (hex, rng, amt = 0.08) => new THREE.Color(hex).multiplyScalar(1 - amt + 2 * amt * rng());

// Ring of `sides` points around p, in the plane normal to tangent t (curve lies in the x-y plane).
function trunkRing(p, t, r, sides, twist) {
  const side = V(0, 0, 1), n = V().crossVectors(t, side).normalize();
  const out = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + twist;
    out.push(p.clone().addScaledVector(n, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r));
  }
  return out;
}

function band(m, lo, hi, color) {
  const n = lo.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    m.tri(lo[i], lo[j], hi[i], color);
    m.tri(hi[i], lo[j], hi[j], color);
  }
}

// Pinnate frond: arched rachis with saw-tooth leaflets on both sides, slightly folded down.
function frond(m, base, azimuth, len, rise, droop, width, color, rng) {
  const n = 7, step = len / n;
  const h = V(Math.cos(azimuth), 0, Math.sin(azimuth));
  const side = V(-h.z, 0, h.x);
  const pts = [base.clone()];
  for (let k = 0; k < n; k++) {
    const a = rise - droop * Math.pow(k / n, 1.3);
    pts.push(pts[k].clone().addScaledVector(h, Math.cos(a) * step).add(V(0, Math.sin(a) * step, 0)));
  }
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.95)), 0.7);
    const dir = V().subVectors(pts[k + 1], pts[k]).normalize();
    for (const sgn of [-1, 1]) {
      const tip = pts[k + 1].clone()
        .addScaledVector(side, sgn * w)
        .addScaledVector(dir, step * 0.35)
        .add(V(0, -w * (0.35 + 0.1 * rng()), 0));
      m.tri(pts[k], tip, pts[k + 1], color);
    }
  }
}

function coconutNut(m, p, r, color) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  g.scale(1, 1.25, 1); // oval
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i += 3) {
    m.tri(V(a.getX(i), a.getY(i), a.getZ(i)).add(p), V(a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)).add(p),
      V(a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)).add(p), color);
  }
  g.dispose();
}

// kind 0 = coconut (curved, ringed trunk), 1 = palm (straighter, smooth, crownshaft, open crown).
function buildTreeProto(kind, stage, variant) {
  const rng = makeRng(hash3(WORLD_SEED, kind * 7 + 1, stage * 16 + variant));
  const m = makeMesher();
  const coco = kind === 0;
  const H = [[0.12, 0.35], [3, 4.6], [7, 9.8]][stage].reduce((a, b) => a + (b - a) * rng());
  const bend = coco
    ? [0.02, 0.07, 0.14, 0.24][variant] * (stage === 0 ? 0 : 1) + 0.02 * rng()
    : 0.03 * rng();
  const r0 = coco ? 0.13 + 0.012 * H : 0.15 + 0.016 * H;

  // Trunk centreline bends toward +x; segments of ~0.6 m (coconut) or ~0.55 m (palm).
  const segs = Math.max(2, Math.round(H / (coco ? 0.6 : 0.55)));
  const pts = [], tans = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(V(bend * H * Math.pow(t, 1.7), H * t * (1 - 0.5 * bend * bend * t), 0));
    tans.push(V(bend * 1.7 * Math.pow(Math.max(t, 0.01), 0.7), 1, 0).normalize());
  }
  const radius = t => r0 * (1 + 0.7 * Math.pow(1 - t, 8)) * (1 - 0.3 * t);
  const sides = 6, barkA = coco ? '#9a8262' : '#b7ae9d', barkB = coco ? '#8a7356' : '#a39a8a';
  const shaft = coco ? 1 : 0.86; // palm crownshaft starts here
  // Annulated: each segment narrows upward, leaving a step at the next leaf scar. Coconut rings
  // are deep and rough; palm rings are fine lines on an otherwise smooth trunk.
  const [flare, neck] = coco ? [1.08, 0.9] : [1.02, 0.975];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const green = t0 >= shaft;
    const lo = trunkRing(pts[i], tans[i], radius(t0) * flare, sides, 0);
    const hi = trunkRing(pts[i + 1], tans[i + 1], radius(t1) * neck, sides, 0);
    if (!green && stage > 0) {
      const [ringH, ringColor] = TRUNK_RING[coco ? 'coconut' : 'palm'];
      const f = 1 - Math.min(0.4, ringH / (H / segs));
      const pm = pts[i].clone().lerp(pts[i + 1], f), tm = tans[i].clone().lerp(tans[i + 1], f).normalize();
      const mid = trunkRing(pm, tm, radius(t0 + (t1 - t0) * f) * (flare + (neck - flare) * f), sides, 0);
      band(m, lo, mid, tint(coco && i % 2 ? barkB : barkA, rng, 0.03));
      band(m, mid, hi, tint(ringColor, rng, 0.04));
    } else {
      band(m, lo, hi, tint(green ? '#7f9c55' : i % 2 ? barkA : barkB, rng, 0.05));
    }
    if (i < segs - 1) {
      const next = trunkRing(pts[i + 1], tans[i + 1], radius(t1) * flare, sides, 0);
      band(m, hi, next, tint(green ? '#6f8a4a' : barkB, rng, 0.05));
    }
  }
  if (!coco && stage > 0) {
    // Crownshaft: smooth green sleeve below the fronds.
    const top = pts[segs], t = tans[segs];
    const lo = trunkRing(top.clone().addScaledVector(t, -H * 0.12), t, radius(1) * 1.15, sides, 0.3);
    const hi = trunkRing(top.clone().addScaledVector(t, 0.25), t, radius(1) * 0.9, sides, 0.3);
    band(m, lo, hi, tint('#7f9c55', rng, 0.05));
  }

  // Crown: fronds start just inside the trunk top (palm: inside the crownshaft) so they meet the trunk.
  const crown = pts[segs].clone().addScaledVector(tans[segs], coco ? -0.15 : 0.1);
  // Coconut: few long, narrow fronds hanging in a deep arch, yellow-green. Palm: more, shorter,
  // broader fronds held stiff and high, darker green.
  const count = coco ? [4, 7, 10][stage] + Math.floor(rng() * 3) : [6, 10, 14][stage] + Math.floor(rng() * 4);
  const len = (coco ? [1.6, 3.4, 5.6] : [1.2, 2.3, 3.3])[stage] * (0.9 + 0.2 * rng());
  const green = coco ? '#6cab45' : '#4f8c3f';
  const spin = rng() * Math.PI * 2;
  for (let j = 0; j < count; j++) {
    const az = spin + (j / count) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const rise = (stage === 0 ? 1.15 : coco ? 0.55 : 0.8) + (rng() - 0.5) * 0.4;
    const droop = (coco ? 2.4 : 1.0) * (0.8 + 0.4 * rng()) * (stage === 0 ? 0.7 : 1);
    frond(m, crown, az, len, rise, droop, len * (coco ? 0.15 : 0.27), tint(green, rng, 0.12), rng);
  }
  if (coco && stage === 2 && rng() < 0.8) {
    // Dead frond hanging along the trunk.
    frond(m, crown, rng() * Math.PI * 2, len * 0.8, -0.4, 1.0, len * 0.14, tint('#8d7d48', rng), rng);
  }

  if (coco) {
    if (stage === 0) {
      coconutNut(m, V(0, 0.05, 0), 0.14, tint('#7a5a30', rng));
    } else {
      const nuts = stage === 1 ? Math.floor(rng() * 3) : 4 + Math.floor(rng() * 5);
      for (let i = 0; i < nuts; i++) {
        const a = rng() * Math.PI * 2, d = 0.18 + 0.12 * rng();
        const p = crown.clone().add(V(Math.cos(a) * d, -0.3 - 0.25 * rng(), Math.sin(a) * d));
        coconutNut(m, p, 0.13 + 0.03 * rng(), tint(rng() < 0.7 ? '#6f8a2a' : '#8a6a32', rng));
      }
    }
  }
  const geo = m.geometry();
  geo.userData.trunkR = stage ? radius(0.05) : 0; // collision radius near the base
  return geo;
}

function ensureTreeProtos() {
  if (treeProtos) return;
  treeProtos = TREE_KINDS.map((_, k) => TREE_STAGES.map((_, s) =>
    Array.from({ length: TREE_VARIANTS }, (_, v) => buildTreeProto(k, s, v))));
}

const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _te = new THREE.Euler(0, 0, 0, 'YXZ');
const _tp = new THREE.Vector3(), _ts = new THREE.Vector3();

// Scatters trees over the island's grass in seeded groves; returns tiles of instanced meshes.
function buildIslandTrees(isl) {
  ensureTreeProtos();
  const T = CONFIG.trees;
  const rng = makeRng(hash3(isl.ix, isl.iz, 0x7ee5 ^ WORLD_SEED));
  const items = [];
  const taken = new Set();
  isl.trunks = new Map(); // 4 m cell -> [{ x, z, r }]
  isl.nutSpots = []; // { x, z, ox, oz }: base and seaward lean of adult coconut trees
  const dense = isl.treeSpacing || 1; // themes: forests plant more
  const spacing = (isl.giant ? T.spacingGiant : T.spacing) * dense;
  const attempts = Math.min((isl.giant ? T.maxAttemptsGiant : T.maxAttempts) / dense, Math.PI * isl.R * isl.R / spacing);

  for (let n = 0; n < attempts; n++) {
    const th = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * tabAt(isl.rTab, th);
    const x = isl.cx + Math.cos(th) * d, z = isl.cz + Math.sin(th) * d;
    const h = probeIsland(isl, x, z);
    const { s, b, e } = probe;
    if (h < 1 || h > T.treeline || s < e + 2.5) continue;
    // Clear of cliff walls: a strip as wide as ~0.6 of the wall height, and nothing in or on a rock
    // mass within the crown's reach (rocks.js builds them first).
    if (cliffShare(isl, th) > 0.3 && s < 6 + 0.6 * cliffHeight(isl, th)) continue;
    if ([[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([ox, oz]) => rockTop(isl, x + ox, z + oz) > h - 2)) continue;
    let grove = fbm2(x / 90, z / 90, isl.salt + 5);
    if (isl.treeBias) grove += isl.treeBias(isl, x, z);
    if (rng() > smooth01(-0.15, 0.45, grove)) continue;
    const gx = islandHeight(isl, x + 1.5, z) - h, gz = islandHeight(isl, x, z + 1.5) - h;
    if (Math.hypot(gx, gz) > 1.2) continue; // slope over ~40°
    const cell = `${Math.round(x / 3)},${Math.round(z / 3)}`;
    if (taken.has(cell)) continue;
    taken.add(cell);

    const coastal = s < e + 45 && b > 0.3;
    const coco = rng() < (coastal ? 0.9 : s < 120 ? 0.6 : 0.3);
    const r = rng();
    const stage = r < 0.15 ? 0 : r < 0.42 ? 1 : 2;
    let variant, yaw;
    if (coco && coastal) {
      variant = 2 + Math.floor(rng() * 2);
      yaw = -th + (rng() - 0.5) * 1.0; // local +x toward the sea
    } else {
      variant = Math.floor(rng() * (coco ? 2 : TREE_VARIANTS));
      yaw = rng() * Math.PI * 2;
    }
    const geo = treeProtos[coco ? 0 : 1][stage][variant];
    const sc = 0.85 + 0.3 * rng();
    _te.set((rng() - 0.5) * 0.08, yaw, (rng() - 0.5) * 0.08);
    _tq.setFromEuler(_te);
    // Base on the drawn faces (up to a few metres off the smooth relief on slopes), sunk deeper where steep.
    const base = surfaceTri(isl, x, z) >= 0 ? surfaceAt.y : h;
    _tm.compose(_tp.set(x, base - 0.15 - 0.4 * Math.hypot(gx, gz), z), _tq, _ts.set(sc, sc * (0.92 + 0.16 * rng()), sc));
    items.push({ geo, m: _tm.clone(), x, z });
    if (geo.userData.trunkR) {
      const key = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
      if (!isl.trunks.has(key)) isl.trunks.set(key, []);
      isl.trunks.get(key).push({ x, z, r: geo.userData.trunkR * sc });
    }
    if (coco && stage === 2) isl.nutSpots.push({ x, z, ox: Math.cos(yaw), oz: -Math.sin(yaw), lean: variant / 3 });
  }

  return chunkedInstances(isl, items, T.tile, T.drawDist, treeMat);
}

// Calls fn(trunk) for trunks of isl within ~4 m of (x, z).
function forTrunksNear(isl, x, z, fn) {
  if (!isl || !isl.trunks) return;
  const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const list = isl.trunks.get(`${cx + dx},${cz + dz}`);
    if (list) for (const t of list) fn(t);
  }
}
