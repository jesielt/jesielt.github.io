// Rock masses lining rocky shores, from below the waterline to the cliff top. Heightmap shapes
// with terraces and warped grooves (after Namek's rochas.js), drawn per island as instanced meshes.
// They also widen the jet ski's no-go strip.

const ROCK = {
  grid: 14,          // cells per side of the unit heightmap
  variants: 6,
  reach: 0.85,       // falloff radius (1 = grid edge)
  shoulder: 0.5,     // full-height core before the falloff starts
  body: 0.5,         // low-frequency height variation
  warp: 0.3,         // coordinate warp: grooves on the walls
  warpFreq: 3.2,
  levels: 5,         // terraces
  steep: 0.1,        // terrace transition width (lower = sheerer walls)
  tones: 0.07,       // per-face tone variation
  baseDark: 0.22,    // darkening toward the foot
  foot: 2.5,         // m below the waterline
  tile: 400,         // m, culling tile
  drawDist: 2600,    // m
};

const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
rockMat.userData.shadow = 'rocks';
let rockProtos = null; // [{ geo, map }] per variant

// Seaward reach of the rock apron (m from the shore) at angle th; 0 on beaches.
// Cliff share of the shore at th (the rest is beach or bush bank).
function cliffShare(isl, th) {
  return Math.max(0, 1 - tabAt(isl.bTab, th) - tabAt(isl.uTab, th));
}

// Covers the transitions too, where the terrain is still a (lower) wall.
function cliffApron(isl, th) {
  if (cliffShare(isl, th) < 0.4) return 0;
  return 1 + Math.min(2.5, cliffHeight(isl, th) * 0.2);
}

// Height of the rocky shore at th, after blending toward the beach or the bank.
function cliffHeight(isl, th) {
  const b = tabAt(isl.bTab, th), u = tabAt(isl.uTab, th);
  return tabAt(isl.cTab, th) * cliffShare(isl, th) + isl.beachTop * b + 6 * CONFIG.shore.bushRise * u;
}

// Unit heightmap over x, z in [-1, 1]: warped bell × noise, quantised into steep terraces.
// Peak at 1; grid border at -0.1 (buried).
function rockMap(salt) {
  const G = ROCK.grid, L = G + 1, raw = new Float32Array(L * L);
  const n01 = (x, z, s) => fbm2(x, z, salt + s) * 0.5 + 0.5;
  let max = 0;
  for (let i = 0; i <= G; i++) {
    for (let j = 0; j <= G; j++) {
      const x = -1 + 2 * i / G, z = -1 + 2 * j / G, f = ROCK.warpFreq;
      const wx = x + ROCK.warp * (n01(x * f, z * f, 101) - 0.5) * 2;
      const wz = z + ROCK.warp * (n01(x * f, z * f, 202) - 0.5) * 2;
      const fall = 1 - smooth01(ROCK.shoulder, 1, Math.hypot(wx, wz) / ROCK.reach);
      const h = fall * (1 - ROCK.body / 2 + ROCK.body * n01(x * 1.3, z * 1.3, 303));
      raw[i * L + j] = h;
      max = Math.max(max, h);
    }
  }
  const map = new Float32Array(L * L), n = ROCK.levels;
  for (let k = 0; k < map.length; k++) {
    const hn = raw[k] / max * n, lvl = Math.min(n - 1, Math.floor(hn)), f = hn - lvl;
    const t = lvl === n - 1 ? f * 0.6 : smooth01(0.5 - ROCK.steep, 0.5 + ROCK.steep, f);
    map[k] = (lvl + t) / n;
  }
  for (let k = 0; k <= G; k++) map[k] = map[G * L + k] = map[k * L] = map[k * L + G] = -0.1;
  let top = 0;
  for (const v of map) top = Math.max(top, v);
  for (let k = 0; k < map.length; k++) map[k] /= top;
  return map;
}

// Unit height at (u, w) in [-1, 1], on the same triangles the mesh draws; -1 outside.
function sampleRockMap(map, u, w) {
  const G = ROCK.grid, L = G + 1;
  if (u <= -1 || u >= 1 || w <= -1 || w >= 1) return -1;
  const gu = (u + 1) / 2 * G, gv = (w + 1) / 2 * G;
  const i = Math.min(G - 1, Math.floor(gu)), j = Math.min(G - 1, Math.floor(gv));
  const fu = gu - i, fv = gv - j;
  const a = map[i * L + j], b = map[(i + 1) * L + j], c = map[i * L + j + 1], d = map[(i + 1) * L + j + 1];
  return fu + fv <= 1 ? a + (b - a) * fu + (c - a) * fv : d + (c - d) * (1 - fu) + (b - d) * (1 - fv);
}

function buildRockProto(v) {
  const G = ROCK.grid, L = G + 1, map = rockMap(0x70c + v * 37);
  const rng = makeRng(hash3(v, 0x70c, WORLD_SEED));
  const pos = [], col = [];
  const P = (i, j) => [-1 + 2 * i / G, map[i * L + j], -1 + 2 * j / G];
  const tri = (a, b, c) => {
    if (a[1] < 0 && b[1] < 0 && c[1] < 0) return;
    const y = Math.max(0, (a[1] + b[1] + c[1]) / 3);
    const k = (1 + ROCK.tones * (rng() * 2 - 1)) * (1 - ROCK.baseDark * (1 - y));
    pos.push(...a, ...b, ...c);
    for (let q = 0; q < 9; q++) col.push(k);
  };
  for (let i = 0; i < G; i++) {
    for (let j = 0; j < G; j++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1), d = P(i + 1, j + 1);
      tri(a, c, b);
      tri(b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geo: g, map };
}

const ROCK_BINS = 512; // angular buckets of rock masses, for waterline queries
const rockBin = th => ((Math.floor(th / TAU * ROCK_BINS) % ROCK_BINS) + ROCK_BINS) % ROCK_BINS;

// True where some rock mass of the island stands above the water at (x, z).
function rockAboveWater(isl, x, z, bin, span) {
  for (let k = -span; k <= span; k++) {
    for (const r of isl.rockBins[(bin + k + ROCK_BINS) % ROCK_BINS]) {
      const dx = x - r.x, dz = z - r.z;
      // World offset into the mass's local frame (x along the shore, z out to sea).
      const lx = dx * r.cos - dz * r.sin, lz = dx * r.sin + dz * r.cos;
      if (-ROCK.foot + sampleRockMap(r.map, lx / r.half, lz / r.depth) * r.height > 0) return true;
    }
  }
  return false;
}

// Neighbouring bins that can hold a mass reaching angle th at shore radius r.
const rockSpan = r => Math.ceil(30 / r / TAU * ROCK_BINS) + 1;

// Distance from the shore (m, seaward) where the rocks meet the water at angle th; the surf starts there.
function rockWaterEdge(isl, th) {
  if (!isl.rocks || !cliffApron(isl, th)) return null;
  const r = tabAt(isl.rTab, th), c = Math.cos(th), sn = Math.sin(th);
  const bin = rockBin(th), span = rockSpan(r);
  for (let t = 14; t >= -1; t -= 0.25) {
    if (rockAboveWater(isl, isl.cx + c * (r + t), isl.cz + sn * (r + t), bin, span)) return t;
  }
  return 0;
}

const _rm = new THREE.Matrix4(), _rq = new THREE.Quaternion(), _re = new THREE.Euler();
const _rp = new THREE.Vector3(), _rs = new THREE.Vector3(), _rc = new THREE.Color();
// Close warm tones: variation reads as light, not as different materials.
const ROCK_TONES = ['#a27160', '#9b6b5a', '#a67765', '#966856'].map(h => new THREE.Color(h));

// Overlapping masses walk the rocky shore; local x runs along it, local +z points out to sea.
function buildIslandRocks(isl) {
  if (!rockProtos) rockProtos = Array.from({ length: ROCK.variants }, (_, v) => buildRockProto(v));
  const rng = makeRng(hash3(isl.ix, isl.iz, 0x60c4 ^ WORLD_SEED));
  const items = [];
  isl.rocks = [];
  isl.rockBins = Array.from({ length: ROCK_BINS }, () => []);
  let th = rng() * TAU;
  const end = th + TAU;
  while (th < end) {
    const apron = cliffApron(isl, th);
    const r = tabAt(isl.rTab, th);
    if (!apron) { th += 3 / r; continue; }
    const cTop = cliffHeight(isl, th);
    // Tall walls get thicker masses with higher tops: the bell-shaped tops narrow, and thin masses
    // leave the plain terrain wall showing between them near the edge.
    const tall = smooth01(15, 40, cTop);
    const half = (5 + cTop * (0.5 + 0.2 * tall)) * rngRange(rng, 0.8, 1.25); // m along the shore
    const depth = apron + rngRange(rng, 3, 6) + cTop * 0.18 * tall;          // m, half-depth across it
    // Tops slightly above the cliff edge so the plain terrain wall never shows between masses.
    const height = ROCK.foot + cTop * rngRange(rng, 1.0 + 0.08 * tall, 1.15 + 0.1 * tall) + 0.6;
    const d = r + apron - depth * 0.95; // seaward foot near the apron line, where the surf starts
    const v = Math.floor(rng() * ROCK.variants);
    const yaw = Math.atan2(Math.cos(th), Math.sin(th)) + (rng() - 0.5) * 0.3;
    _re.set(0, yaw, 0);
    _rq.setFromEuler(_re);
    const x = isl.cx + Math.cos(th) * d, z = isl.cz + Math.sin(th) * d;
    _rm.compose(_rp.set(x, -ROCK.foot, z), _rq, _rs.set(half, height, depth));
    _rc.copy(ROCK_TONES[Math.floor(rng() * ROCK_TONES.length)]);
    items.push({ geo: rockProtos[v].geo, m: _rm.clone(), c: _rc.clone(), x, z });
    const rock = { x, z, cos: Math.cos(yaw), sin: Math.sin(yaw), half, depth, height, map: rockProtos[v].map };
    isl.rocks.push(rock);
    isl.rockBins[rockBin(th)].push(rock);
    th += half * rngRange(rng, 0.45 - 0.12 * tall, 0.7 - 0.2 * tall) / r; // denser on tall walls
  }

  return chunkedInstances(isl, items, ROCK.tile, ROCK.drawDist, rockMat);
}
