// Fixed archipelago: Coconut (coconut.js) in the middle, every other island from ISLAND_DATA
// (islanddata.js). No island shape is drawn at random.

const COCONUT_KEY = '0,-1';

const ARCHIPELAGO = {
  margin: 2500, // m of sea between the outermost giant shores and the world edge
};

// World edge: rectangle around every giant plus the margin. Past it lies the open sea (opensea.js).
const WORLD_RECT = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };

function insideWorld(x, z, pad = 0) {
  const W = WORLD_RECT;
  return x > W.x0 + pad && x < W.x1 - pad && z > W.z0 + pad && z < W.z1 - pad;
}

// Metres outside the world rectangle (0 inside).
function outsideWorld(x, z) {
  const W = WORLD_RECT;
  return Math.hypot(Math.max(W.x0 - x, 0, x - W.x1), Math.max(W.z0 - z, 0, z - W.z1));
}

// Behaviour per theme, on top of the island's data.
const ISLAND_THEMES = {
  // Sand inland too, with dune ridges across the wind; grass only in scattered patches.
  dunes: {
    height: 12,               // m, dune crest above the ground
    spacing: 110,             // m between crests
    wind: 0.6,                // rad, direction the crests face
    inland: [15, 140],        // m from the sand edge over which the dunes rise to full height
    grass: 0.45,              // noise threshold above which grass shows through
    treeBias: -0.55,
  },
  // Rugged ground (peaks in its data) with loose boulders; the reefs lie off its shore.
  reef: {
    boulders: { count: 45, size: [2.5, 9] }, // m
  },
  forest: {
    treeBias: 0.55,           // added to the grove noise: groves nearly everywhere
    treeSpacing: 0.45,        // fraction of the usual land per tree attempt
    reliefNoise: 0.06,        // smooth ridge (islands.js default 0.18)
  },
  puffins: {
    plateau: [30, 120, 520],  // m: grassy top behind the cliffs, kept up to `[1]` inland, gone by `[2]`
    colonies: [7, 10],        // puffins always live here
  },
};

function applyIslandTheme(isl, name) {
  const T = ISLAND_THEMES[name];
  isl.theme = name;
  if (name === 'dunes') {
    const c = Math.cos(T.wind), sn = Math.sin(T.wind);
    isl.shapeLand = (_, x, z, land) => {
      const along = (x * c + z * sn) / T.spacing + 0.6 * noise2(x / 300, z / 300, isl.salt + 31);
      const crest = 1 - Math.abs(Math.sin(along * Math.PI)); // 1 on the crests
      return land + T.height * crest * crest * smooth01(probe.e + T.inland[0], probe.e + T.inland[1], probe.s);
    };
    isl.sandy = (_, x, z) => noise2(x / 140, z / 140, isl.salt + 37) < T.grass;
    isl.treeBias = () => T.treeBias;
    return;
  }
  if (name === 'reef') {
    isl.boulders = T.boulders;
    return;
  }
  if (name === 'forest') {
    isl.treeBias = () => T.treeBias;
    isl.treeSpacing = T.treeSpacing;
    isl.reliefNoise = T.reliefNoise;
    return;
  }
  if (name !== 'puffins') return;
  const [ph, p0, p1] = T.plateau;
  // probe.s (m inland) and probe.b (beach factor) are set before shapeLand runs. Behind the beach
  // the plateau rises as a long ramp instead of a wall.
  isl.shapeLand = (_, x, z, land) => {
    const s = probe.s, rise = smooth01(0, 40, s) + (smooth01(30, 250, s) - smooth01(0, 40, s)) * probe.b;
    return Math.max(land, ph * (1 - smooth01(p0, p1, s)) * rise + land * 0.3);
  };
  const rng = makeRng(hash3(isl.ix, isl.iz, 0x9f1f));
  isl.fauna = { crabs: 0.6, puffins: true, shy: rng(), salt: Math.floor(rng() * 1e9) };
  isl.puffinRange = T.colonies;
}

// Periodic Catmull-Rom through evenly spaced control values, sampled into a TAB-long table.
function periodicTab(ctrl) {
  const n = ctrl.length, out = new Float32Array(TAB);
  for (let i = 0; i < TAB; i++) {
    const u = i / TAB * n, k = Math.floor(u), t = u - k;
    const p0 = ctrl[(k - 1 + n) % n], p1 = ctrl[k % n], p2 = ctrl[(k + 1) % n], p3 = ctrl[(k + 2) % n];
    out[i] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  }
  return out;
}

// Island descriptor from one ISLAND_DATA entry; terrain, shore and props read these fields.
function islandFromData(d) {
  const C = CONFIG.islands, giant = d.kind === 'giant', mini = d.kind === 'mini';
  const [kx, kz] = d.key.split(',').map(Number);
  const ix = giant ? kx + 0x40000 : kx, iz = giant ? kz + 0x40000 : kz;
  const rTab = periodicTab(d.r);
  let maxR = 0, sumR = 0;
  for (const r of rTab) { maxR = Math.max(maxR, r); sumR += r; }
  const R = sumR / TAB;
  const type = Array.from({ length: TAB }, (_, i) => {
    const u = i / TAB;
    let t = d.shore[d.shore.length - 1][0];
    for (const [rt, start] of d.shore) if (start <= u) t = rt;
    return t;
  });
  const peaks = d.peaks.map(([x, z, h, sigma]) => ({ x: d.x + x, z: d.z + z, h, sigma, cut: 16 * sigma * sigma }));
  // Lowest peak of 36 m or more: terrain.js colours steep ground above ~72% of it as rock.
  let mountainH = 1e9;
  for (const p of peaks) if (p.h >= 36) mountainH = Math.min(mountainH, p.h);
  const isl = {
    kind: d.kind, mini, giant, ix, iz, cx: d.x, cz: d.z, R, maxR, rTab,
    bTab: softenShore(type.map(t => (t === 'b' ? 1 : 0))),
    uTab: softenShore(type.map(t => (t === 'u' ? 1 : 0))),
    wTab: periodicTab(d.beachW),
    cTab: periodicTab(d.cliff).map(v => Math.max(C.cliffMin, v)),
    peaks, mountainH,
    salt: hash3(ix, iz, giant ? 0x61a7 : 0x51a7),
    beachTop: d.beachTop,
    hillAmp: d.hillAmp,
    fade: Math.min(0.25 * R, 250),
    cliffBlend: Math.min(70, R * 0.5),
    group: null, tiles: [],
  };
  if (d.theme) applyIslandTheme(isl, d.theme);
  return isl;
}

(function buildArchipelago() {
  giants.set(COCONUT_KEY, makeCoconut(0, -1));
  for (const d of ISLAND_DATA) (d.kind === 'giant' ? giants : islands).set(d.key, islandFromData(d));
  const W = WORLD_RECT, m = ARCHIPELAGO.margin;
  for (const isl of giants.values()) {
    W.x0 = Math.min(W.x0, isl.cx - isl.maxR - m);
    W.x1 = Math.max(W.x1, isl.cx + isl.maxR + m);
    W.z0 = Math.min(W.z0, isl.cz - isl.maxR - m);
    W.z1 = Math.max(W.z1, isl.cz + isl.maxR + m);
  }
})();
