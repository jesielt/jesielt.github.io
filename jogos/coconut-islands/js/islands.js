// Seeded islands on an endless world, built and dropped as the player moves.
// Two grids: regular cells (at most one island each, sometimes an islet) and much larger regions
// that may hold one giant island; regular cells touching a giant stay empty.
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

// Shore split into runs of beach, cliff and bush (earth bank with shrubs). Runs are measured in arc
// length: cliff and bush runs never exceed CONFIG.shore caps of the perimeter, beach runs are free.
// Islets have no beach. Returns beach and bush factors per angle sample, softened at the joins.
function shoreTypes(rng, rTab, kind) {
  const S = CONFIG.shore, mini = kind === 'mini';
  const arc = rTab.map(r => r * TAU / TAB);
  let P = 0;
  for (const a of arc) P += a;
  const scale = kind === 'giant' ? S.giantScale : 1;
  const type = new Uint8Array(TAB); // 0 beach, 1 cliff, 2 bush
  const start = Math.floor(rng() * TAB), segs = [];
  const at = i => (start + i) % TAB;
  let i = 0, prev = -1;
  while (i < TAB) {
    let t;
    do {
      const w = rng() * (S.weights[0] * (mini ? 0 : 1) + S.weights[1] + S.weights[2]);
      t = mini ? (w < S.weights[1] ? 1 : 2)
        : w < S.weights[0] ? 0 : w < S.weights[0] + S.weights[1] ? 1 : 2;
    } while (t === prev);
    const [lo, hi] = S.lengths[t];
    const target = rngRange(rng, lo, hi) * (t === 0 ? 1 : scale) * P;
    const seg = { t, from: i, len: 0 };
    while (i < TAB && seg.len < target) { type[at(i)] = t; seg.len += arc[at(i)]; i++; }
    seg.to = i;
    segs.push(seg);
    prev = t;
  }
  // The last run meets the first: keep them from forming one longer run.
  const last = segs[segs.length - 1];
  if (segs.length > 1 && last.t === segs[0].t) {
    const other = [0, 1, 2].find(t => t !== last.t && t !== segs[segs.length - 2].t && !(mini && t === 0));
    last.t = other !== undefined ? other : segs[segs.length - 2].t;
    for (let k = last.from; k < last.to; k++) type[at(k)] = last.t;
  }
  if (!mini && !segs.some(sg => sg.t === 0)) {
    const longest = segs.reduce((a, b) => (b.len > a.len ? b : a));
    for (let k = longest.from; k < longest.to; k++) type[at(k)] = 0;
  }
  const soften = v => {
    const out = new Float32Array(TAB), w = S.blend;
    for (let k = 0; k < TAB; k++) {
      let sum = 0;
      for (let d = -w; d <= w; d++) sum += v[(k + d + TAB) % TAB];
      out[k] = sum / (2 * w + 1);
    }
    return out;
  };
  return {
    bTab: soften(Array.from(type, t => (t === 0 ? 1 : 0))),
    uTab: soften(Array.from(type, t => (t === 2 ? 1 : 0))),
  };
}

// Shared island builder. kind: 'normal' | 'mini' | 'giant'. `room` caps the outer shore radius
// plus shallows; `place(maxR)` returns the centre once the size is known.
function makeIsland(rng, kind, ix, iz, place, room) {
  const C = CONFIG.islands, GI = CONFIG.giant;
  const giant = kind === 'giant', mini = kind === 'mini';
  let R = giant ? rngRange(rng, GI.radiusMin, GI.radiusMax)
    : mini ? rngRange(rng, C.miniRadiusMin, C.miniRadiusMax)
    : rngRange(rng, C.radiusMin, C.radiusMax);

  const shape = harmonics(rng, 2, giant ? 14 : 7);
  const amp = rngRange(rng, giant ? 0.65 : 0.4, 1) * (giant ? GI.shapeAmp : C.shapeAmp);
  let rTab = shape.map(v => R * (1 + amp * v));
  let maxR = 0;
  for (const r of rTab) maxR = Math.max(maxR, r);
  if (maxR + SHELF > room) {
    const k = (room - SHELF) / maxR;
    rTab = rTab.map(r => r * k);
    R *= k;
    maxR *= k;
  }
  const [cx, cz] = place(maxR);

  const { bTab, uTab } = shoreTypes(rng, rTab, kind);

  const wCurve = harmonics(rng, 2, 6);
  const wTab = wCurve.map(v => C.beachWidthMin + (C.beachWidthMax - C.beachWidthMin) * (v * 0.5 + 0.5));
  // Low ledges are common, tall walls rare.
  const cCurve = harmonics(rng, 3, giant ? 14 : 9);
  const cliffBase = Math.min(mini ? 4 : C.cliffMax, C.cliffMin + (C.cliffMax - C.cliffMin) * Math.pow(rng(), giant ? 1.5 : 2.5));
  const cTab = cCurve.map(v => Math.min(C.cliffMax, Math.max(C.cliffMin, cliffBase * 1.8 * Math.pow(v * 0.5 + 0.5, 2))));

  // Relief as Gaussian peaks: every island has hills; mountains are rarer, each extra one rarer still.
  // Giants get ranges (peaks strung along a line, summing into ridges), lone mountains and many hills.
  const peaks = [];
  const addPeak = (x, z, h, sigma) => peaks.push({ x, z, h, sigma, cut: 16 * sigma * sigma });
  const around = spread => {
    const a = rng() * TAU, off = Math.sqrt(rng()) * spread * R;
    return [cx + Math.cos(a) * off, cz + Math.sin(a) * off];
  };
  const size = Math.min(1, R / C.radiusMax);
  if (mini) {
    addPeak(...around(0.25), rngRange(rng, 3, 9), R * rngRange(rng, 0.3, 0.45));
  } else if (giant) {
    const ranges = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < ranges; i++) {
      const [sx, sz] = around(0.45), dir = rng() * TAU, len = R * rngRange(rng, 0.3, 0.8);
      const n = 3 + Math.floor(rng() * 5), top = rngRange(rng, GI.mountainMin, GI.mountainMax);
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1) - 0.5, j = (rng() - 0.5) * 0.15 * len;
        addPeak(sx + Math.cos(dir) * t * len - Math.sin(dir) * j, sz + Math.sin(dir) * t * len + Math.cos(dir) * j,
          // 0.55: neighbouring peaks overlap and sum to about the range top.
          top * 0.55 * rngRange(rng, 0.45, 1) * (1 - 0.5 * Math.abs(t)), R * rngRange(rng, 0.05, 0.1));
      }
    }
    const lone = Math.floor(rng() * 3);
    for (let i = 0; i < lone; i++) addPeak(...around(0.65), rngRange(rng, GI.mountainMin * 0.7, GI.mountainMax * 0.8), R * rngRange(rng, 0.06, 0.12));
    const hills = GI.hillsMin + Math.floor(rng() * (GI.hillsMax - GI.hillsMin + 1));
    for (let i = 0; i < hills; i++) addPeak(...around(0.85), rngRange(rng, 15, 60), R * rngRange(rng, 0.03, 0.08));
  } else {
    const hills = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < hills; i++) addPeak(...around(0.55), rngRange(rng, C.hillPeakMin, C.hillPeakMax) * (0.6 + 0.4 * size), R * rngRange(rng, 0.15, 0.3));
    let chance = C.mountainChance * (0.5 + size);
    while (peaks.length < hills + 3 && rng() < chance) {
      addPeak(...around(0.45), rngRange(rng, C.mountainMin, C.mountainMax) * (0.6 + 0.4 * size), R * rngRange(rng, 0.16, 0.28));
      chance = C.extraMountainChance;
    }
  }
  let mountainH = 1e9;
  for (const p of peaks) if (p.h >= C.mountainMin * 0.6) mountainH = Math.min(mountainH, p.h);

  return {
    kind, mini, giant, ix, iz, cx, cz, R, maxR, rTab, bTab, uTab, wTab, cTab, peaks, mountainH,
    salt: hash3(ix, iz, giant ? 0x61a7 : 0x51a7),
    beachTop: rngRange(rng, 0.8, 1.4),
    hillAmp: mini ? rngRange(rng, 0.5, 2) : giant ? rngRange(rng, 10, 28) : rngRange(rng, C.hillMin, C.hillMax),
    fade: Math.min(0.25 * R, 250),       // m inland over which peaks rise from the coast
    cliffBlend: Math.min(70, R * 0.5),   // m inland over which the cliff top meets the hills
    group: null, tiles: [],
  };
}

// Distance from (x, z) to the square cell [x0, x0 + size] × [z0, z0 + size].
function distToSquare(x, z, x0, z0, size) {
  const dx = Math.max(x0 - x, 0, x - x0 - size), dz = Math.max(z0 - z, 0, z - z0 - size);
  return Math.hypot(dx, dz);
}

// ---- Giants ----

const giants = new Map(); // "mx,mz" -> desc or null

// The region ahead of the spawn point always holds a giant, its coast ~0.9 km away.
const FORCED_GIANT = [0, -1];
const isForcedGiant = (mx, mz) => mx === FORCED_GIANT[0] && mz === FORCED_GIANT[1];

function rawGiant(mx, mz) {
  const GI = CONFIG.giant, M = GI.region;
  const rng = makeRng(hash3(mx, mz, WORLD_SEED ^ 0x61a7));
  const forced = isForcedGiant(mx, mz);
  if (!forced && rng() > GI.chance) return null;
  const jx = (rng() * 2 - 1) * GI.jitter, jz = (rng() * 2 - 1) * GI.jitter;
  const px = (mx + 0.5 + jx) * M, pz = (mz + 0.5 + jz) * M;
  const room = forced ? Infinity : Math.min(px - mx * M, (mx + 1) * M - px, pz - mz * M, (mz + 1) * M - pz);
  const place = forced
    ? maxR => [Math.SQRT1_2 * (maxR + GI.spawnGap), -Math.SQRT1_2 * (maxR + GI.spawnGap)]
    : () => [px, pz];
  return makeIsland(rng, 'giant', mx + 0x40000, mz + 0x40000, place, room);
}

function giantAt(mx, mz) {
  const key = `${mx},${mz}`;
  if (giants.has(key)) return giants.get(key);
  let g = rawGiant(mx, mz);
  // Only the forced giant may cross its region's edge; neighbours keep clear of it.
  if (g && !isForcedGiant(mx, mz) && Math.abs(mx - FORCED_GIANT[0]) <= 1 && Math.abs(mz - FORCED_GIANT[1]) <= 1) {
    const f = rawGiant(...FORCED_GIANT);
    if (Math.hypot(g.cx - f.cx, g.cz - f.cz) < g.maxR + f.maxR + 2 * SHELF + 200) g = null;
  }
  giants.set(key, g);
  return g;
}

// ---- Regular cells ----

const islands = new Map(); // "ix,iz" -> desc or null

function islandDesc(ix, iz) {
  const C = CONFIG.islands, M = CONFIG.giant.region;
  // Empty where a giant (with its shallows) reaches into the cell.
  const mx = Math.floor((ix + 0.5) * C.cell / M), mz = Math.floor((iz + 0.5) * C.cell / M);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const g = giantAt(mx + dx, mz + dz);
      if (g && distToSquare(g.cx, g.cz, ix * C.cell, iz * C.cell, C.cell) < g.maxR + SHELF + 100) return null;
    }
  }
  const rng = makeRng(hash3(ix, iz, WORLD_SEED));
  if (rng() > C.chance) return null;
  const kind = rng() < C.miniChance ? 'mini' : 'normal';
  const cx = (ix + 0.5 + (rng() * 2 - 1) * C.jitter) * C.cell;
  const cz = (iz + 0.5 + (rng() * 2 - 1) * C.jitter) * C.cell;
  // Land and shallows stay inside the cell: neighbours never overlap.
  const room = Math.min(cx - ix * C.cell, (ix + 1) * C.cell - cx, cz - iz * C.cell, (iz + 1) * C.cell - cz);
  return makeIsland(rng, kind, ix, iz, () => [cx, cz], room);
}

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
    land += relief * smooth01(0, isl.fade, s) * (1 + 0.18 * noise2(x / 35, z / 35, isl.salt + 7));
    land += 1.2 * noise2(x / 18, z / 18, isl.salt + 3) * smooth01(0, 30, s);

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

// Registers nearby cells and regions, builds the nearest pending island (all of them when `all`),
// drops far ones and shows only the tree and rock tiles in range. Distances run to the shore.
function updateIslands(pos, all = false) {
  const C = CONFIG.islands, M = CONFIG.giant.region;
  const cx = Math.floor(pos.x / C.cell), cz = Math.floor(pos.z / C.cell);
  const mx = Math.floor(pos.x / M), mz = Math.floor(pos.z / M);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) giantAt(mx + dx, mz + dz);
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const key = `${cx + dx},${cz + dz}`;
      if (!islands.has(key)) islands.set(key, islandDesc(cx + dx, cz + dz));
    }
  }
  let next = null, best = Infinity;
  const visit = (map, key, isl, ox, oz, far) => {
    const [ix, iz] = key.split(',').map(Number);
    if (Math.abs(ix - ox) > far || Math.abs(iz - oz) > far) {
      if (isl) disposeIsland(isl);
      map.delete(key);
      return;
    }
    if (!isl) return;
    const d = Math.max(0, Math.hypot(isl.cx - pos.x, isl.cz - pos.z) - isl.maxR);
    if (d > C.unloadDist) disposeIsland(isl);
    else if (!isl.group && d < C.loadDist) {
      if (all) buildIsland(isl);
      else if (d < best) { best = d; next = isl; }
    }
    for (const t of isl.tiles) t.visible = Math.hypot(t.userData.x - pos.x, t.userData.z - pos.z) < t.userData.reach;
  };
  for (const [key, isl] of giants) visit(giants, key, isl, mx, mz, 2);
  for (const [key, isl] of islands) visit(islands, key, isl, cx, cz, 4);
  if (next) buildIsland(next);
}
