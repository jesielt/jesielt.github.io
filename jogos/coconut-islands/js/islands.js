// Island shape, relief and shore from fixed data (archipelago.js, coconut.js); streamed by distance.
// Shape is polar around the centre; s = signed distance inland from the shore (m, negative at sea).

const TAB = 256; // samples per turn for angular tables
const TAU = Math.PI * 2;
const SHELF = 170; // m of shallows drawn off the shore (see LAGOON_RINGS)

function tabAt(tab, theta) {
  let u = (theta / TAU) % 1;
  if (u < 0) u += 1;
  u *= TAB;
  const i = Math.floor(u), f = u - i;
  return tab[i] + (tab[(i + 1) % TAB] - tab[i]) * f;
}

// Periodic random curve: sum of harmonics with decaying amplitude, roughly [-1, 1].
function harmonics(rng, kMin, kMax) {
  const out = new Float32Array(TAB);
  for (let k = kMin; k <= kMax; k++) {
    const a = rng() / k, ph = rng() * TAU;
    for (let i = 0; i < TAB; i++) out[i] += a * Math.cos(k * i / TAB * TAU + ph);
  }
  let m = 0;
  for (const v of out) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < TAB; i++) out[i] /= m || 1;
  return out;
}

function smooth01(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Shore factor per angle sample (0..1), softened over CONFIG.shore.blend samples each side.
function softenShore(v) {
  const out = new Float32Array(TAB), w = CONFIG.shore.blend;
  for (let k = 0; k < TAB; k++) {
    let sum = 0;
    for (let d = -w; d <= w; d++) sum += v[(k + d + TAB) % TAB];
    out[k] = sum / (2 * w + 1);
  }
  return out;
}

// ---- Giants ----

// Fixed list built by archipelago.js: "kx,kz" (ix, iz minus 0x40000) -> desc. Never dropped, only unbuilt.
const giants = new Map();

// ---- Regular islands ----

// Fixed list built by archipelago.js: "k,0" -> desc. Never dropped, only unbuilt.
const islands = new Map();

// ---- Height ----

// Filled by probeIsland: height h, inland distance s, beach factor b, bush factor u, sand edge e (m inland).
const probe = { h: 0, s: 0, b: 0, u: 0, e: 0 };

function probeIsland(isl, x, z) {
  const C = CONFIG.islands;
  const dx = x - isl.cx, dz = z - isl.cz;
  const d = Math.sqrt(dx * dx + dz * dz);
  const th = Math.atan2(dz, dx);
  const r = tabAt(isl.rTab, th);
  const s = r - d;
  const b = tabAt(isl.bTab, th), u = tabAt(isl.uTab, th), c = Math.max(0, 1 - b - u);
  const w = tabAt(isl.wTab, th);
  const e = 1.6 + (w - 1.6) * b;
  probe.s = s; probe.b = b; probe.u = u; probe.e = e;

  let h;
  if (s < 0) {
    h = Math.max(-40, s * (C.shelfCliff * c + C.shelfBeach * b + CONFIG.shore.shelfBush * u));
    if (isl.shapeSea) h = isl.shapeSea(isl, x, z, h, s);
  } else {
    // Inland ground: rolling noise plus hill and mountain peaks, kept above the beach.
    const core = 1 - d / r;
    let land = 2 + isl.hillAmp * smooth01(0, isl.fade * 1.2, s)
      * (0.45 * smooth01(0, 0.7, core) + 0.55 * (fbm2(x / 150, z / 150, isl.salt) * 0.5 + 0.5));
    let relief = 0;
    for (const m of isl.peaks) {
      const mx = x - m.x, mz = z - m.z, q = mx * mx + mz * mz;
      if (q < m.cut) relief += m.h * Math.exp(-q / (2 * m.sigma * m.sigma));
    }
    // Relief noise in proportion to the height; tall ranges can lower it (spikes on tall peaks).
    land += relief * smooth01(0, isl.fade, s) * (1 + (isl.reliefNoise ?? 0.18) * noise2(x / 35, z / 35, isl.salt + 7));
    land += 1.2 * noise2(x / 18, z / 18, isl.salt + 3) * smooth01(0, 30, s);
    if (isl.shapeLand) land = isl.shapeLand(isl, x, z, land);

    const top = isl.beachTop;
    const beach = s < w ? top * s / w : top + (land - top) * smooth01(0, 35, s - w);
    const cTop = tabAt(isl.cTab, th);
    const cliff = s < 1.6 ? cTop * s / 1.6 : cTop + (land - cTop) * smooth01(0, isl.cliffBlend, s - 1.6);
    // Bush bank: earth rising steadily from the water into the hills.
    const bankTop = 6 * CONFIG.shore.bushRise;
    const bank = s < 6 ? CONFIG.shore.bushRise * s : bankTop + (land - bankTop) * smooth01(0, 40, s - 6);
    h = cliff * c + beach * b + bank * u;
  }
  probe.h = h;
  return h;
}

function islandHeight(isl, x, z) {
  return probeIsland(isl, x, z);
}

// Shore type at the angle of (x, z) from the island centre.
function shoreIsBeach(isl, x, z) {
  return tabAt(isl.bTab, Math.atan2(z - isl.cz, x - isl.cx)) > 0.5;
}

// True off or on a beach run of a landable island.
function beachAt(x, z) {
  const isl = islandAt(x, z);
  return !!isl && !isl.mini && shoreIsBeach(isl, x, z);
}

// Island whose shallows contain (x, z), or null.
function islandAt(x, z) {
  for (const map of [giants, islands]) {
    for (const isl of map.values()) {
      if (!isl) continue;
      const dx = x - isl.cx, dz = z - isl.cz, rr = isl.maxR + SHELF;
      if (dx * dx + dz * dz < rr * rr) return isl;
    }
  }
  return null;
}

// Ground or seabed height; deep sea away from islands.
function groundHeight(x, z) {
  const isl = islandAt(x, z);
  return isl ? islandHeight(isl, x, z) : -40;
}

// True where the jet ski may not go: shallow ground, the rock apron off rocky shores or the rocks.
function shoreBlocked(x, z) {
  const isl = islandAt(x, z);
  if (!isl) return false;
  if (probeIsland(isl, x, z) > -CONFIG.islands.stopDepth) return true;
  const th = Math.atan2(z - isl.cz, x - isl.cx), apron = cliffApron(isl, th);
  if (!apron) return false;
  if (probe.s > -apron) return true;
  return !!isl.rocks && rockAboveWater(isl, x, z, rockBin(th), rockSpan(tabAt(isl.rTab, th)));
}

// ---- Streaming ----

function buildIsland(isl) {
  const g = new THREE.Group();
  isl.tiles = [];
  // Rocks before the lagoon: the surf starts where they meet the water.
  const rocks = buildIslandRocks(isl);
  const lagoon = buildLagoon(isl); // also samples the rock waterline for the surf
  g.add(buildTerrain(isl), buildSwash(isl), lagoon, buildIslandTrees(isl), buildIslandBushes(isl), rocks, buildSurfFoam(isl),
    buildIslandCoconuts(isl)); // after the trees: nuts fall under them
  if (isl.boulders) g.add(buildIslandBoulders(isl));
  if (isl.buildExtras) g.add(isl.buildExtras(isl));
  isl.group = g;
  scene.add(g);
}

function disposeIsland(isl) {
  if (!isl.group) return;
  scene.remove(isl.group);
  isl.group.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    else if (o.isMesh || o.isPoints) o.geometry.dispose();
  });
  isl.group = null;
  isl.tiles = [];
  isl.terrainPos = null;
  isl.terrainCol = null;
  isl.terrainGrassy = null;
  isl.terrainGrid = null;
  isl.rocks = null;
  isl.rockBins = null;
  isl.surfEdges = null;
}

// Builds the nearest pending island (all of them in range when `all`), unbuilds far ones and shows
// only the tree and rock tiles in range. Distances run to the shore.
function updateIslands(pos, all = false) {
  const C = CONFIG.islands;
  let next = null, best = Infinity;
  const visit = isl => {
    const d = Math.max(0, Math.hypot(isl.cx - pos.x, isl.cz - pos.z) - isl.maxR);
    if (d > C.unloadDist) disposeIsland(isl);
    else if (!isl.group && d < C.loadDist) {
      if (all) buildIsland(isl);
      else if (d < best) { best = d; next = isl; }
    }
    for (const t of isl.tiles) t.visible = Math.hypot(t.userData.x - pos.x, t.userData.z - pos.z) < t.userData.reach;
  };
  for (const isl of giants.values()) visit(isl);
  for (const isl of islands.values()) visit(isl);
  if (next) buildIsland(next);
}
