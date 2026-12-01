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
let rockProtos = null;

// Seaward reach of the rock apron (m from the shore) at angle th; 0 on beaches.
function cliffApron(isl, th) {
  if (tabAt(isl.bTab, th) > 0.35) return 0;
  return 1 + Math.min(2.5, tabAt(isl.cTab, th) * 0.2);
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
  return g;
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
  let th = rng() * TAU;
  const end = th + TAU;
  while (th < end) {
    const apron = cliffApron(isl, th);
    const r = tabAt(isl.rTab, th);
    if (!apron) { th += 3 / r; continue; }
    const cTop = tabAt(isl.cTab, th);
    const half = (5 + cTop * 0.5) * rngRange(rng, 0.8, 1.25);   // m along the shore
    const depth = apron + rngRange(rng, 2.5, 5);                 // m, half-depth across it
    const height = ROCK.foot + cTop * rngRange(rng, 0.9, 1.1) + 0.3;
    const d = r + apron - depth * 0.75;
    const v = Math.floor(rng() * ROCK.variants);
    _re.set(0, Math.atan2(Math.cos(th), Math.sin(th)) + (rng() - 0.5) * 0.3, 0);
    _rq.setFromEuler(_re);
    const x = isl.cx + Math.cos(th) * d, z = isl.cz + Math.sin(th) * d;
    _rm.compose(_rp.set(x, -ROCK.foot, z), _rq, _rs.set(half, height, depth));
    _rc.copy(ROCK_TONES[Math.floor(rng() * ROCK_TONES.length)]);
    items.push({ geo: rockProtos[v], m: _rm.clone(), c: _rc.clone(), x, z });
    th += half * rngRange(rng, 0.7, 1.0) / r;
  }

  return chunkedInstances(isl, items, ROCK.tile, ROCK.drawDist, rockMat);
}
