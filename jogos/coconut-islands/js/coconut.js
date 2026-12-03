// Coconut, the home island: drawn from a fixed plan instead of the seed.
// Local axes: +x east, +z south. Angles as atan2(dz, dx): 0 east, π/2 south, π west, -π/2 north.

const COCONUT = {
  centre: [0, -4500],       // m, middle of region (0, -1)
  semiAxes: [1400, 910],    // m, oval shore: east-west, north-south
  wobble: 0.05,             // shore irregularity, fraction of the radius
  // Shore runs by angle (rad), counter-clockwise from the sand's north end.
  sand: [-0.45, 2.2],       // north-east round the front (south) to the south-west
  bush: [2.2, 3.0],         // south-west
  // Rest is cliff: west and north, ~45% of the shore.
  beachWidth: [18, 40],     // m, widest on the front
  cliffHeight: [12, 22],    // m
  hillAmp: 8,               // m, rolling ground
  // Mountain: the main peak and the first stretch of the ridge of the Mangrove island's range
  // (islanddata.js, key '2,100'), its tail cut short. Summed Gaussians like every other relief.
  mountain: {
    x: -700, z: -320,       // m, main peak
    peaks: [                // dx, dz from the main peak, h, sigma (m)
      [0, 0, 289.4, 78.9],
      [-121, -46, 157.3, 102.6],
      [32, -76, 169.3, 110.9],
      [184, -109, 162.6, 115.2],
      [324, -170, 186.6, 66.8],
      [475, -203, 184.3, 95.5],
    ],
  },
  hills: [                  // Gaussian peaks: x, z, h, sigma (m)
    [0, 490, 22, 150],
    [530, 460, 18, 125],
    [140, -420, 26, 170],
  ],
  // Freshwater lake, its own biome: surface at sea level (swimming works), own water, no sea life.
  lake: { x: -380, z: 380, a: 190, b: 120, depth: 3.5, water: '#3e8a6a', bed: '#5b6142' },
  plaza: { x: 780, z: -420, size: 40, flat: 60, blend: 70, y: 6 }, // m; flat ground radius and its edge
  clearing: 200,            // m around the plaza kept free of trees, for the village
  forest: { x: 350, z: 210, a: 420, b: 310 }, // dense woods
};

// Shore type per angle sample: 0 beach, 1 cliff, 2 bush.
function coconutShoreType(th) {
  const C = COCONUT;
  const inRun = ([a, b]) => {
    let t = th;
    while (t < a) t += TAU;
    return t - a < b - a;
  };
  return inRun(C.sand) ? 0 : inRun(C.bush) ? 2 : 1;
}

// Height on land before the shore blend: plaza and lake flattened into the relief.
function coconutLand(isl, x, z, land) {
  const C = COCONUT, lx = x - isl.cx, lz = z - isl.cz;

  const P = C.plaza, dp = Math.hypot(lx - P.x, lz - P.z);
  land = P.y + (land - P.y) * smooth01(P.flat, P.flat + P.blend, dp);

  const K = C.lake, q = Math.hypot((lx - K.x) / K.a, (lz - K.z) / K.b);
  // Bed from -depth in the middle to 1 m at q = 1 (waterline near q ≈ 0.76), then back to the land.
  const rim = 1;
  if (q < 1) return -K.depth + (rim + K.depth) * smooth01(0.3, 1, q);
  return rim + (land - rim) * smooth01(1, 1.8, q);
}

// Inside Coconut's lake basin (q < 1: up to the rim).
function inLake(x, z, q = 1) {
  const K = COCONUT.lake, [cx, cz] = COCONUT.centre;
  return Math.hypot((x - cx - K.x) / K.a, (z - cz - K.z) / K.b) < q;
}

// Lake surface: flat ellipse just above sea level, covering the sea plane inside the basin.
const lakeMat = new THREE.MeshPhongMaterial({
  color: COCONUT.lake.water, specular: '#a8d8c8', shininess: 70,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});

function buildLake(isl) {
  const K = COCONUT.lake;
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), lakeMat);
  m.scale.set(K.a * 0.9, 1, K.b * 0.9); // waterline near q ≈ 0.76; the shore hides the rest
  m.position.set(isl.cx + K.x, 0.03, isl.cz + K.z);
  m.receiveShadow = true;
  return m;
}

// Plaza floor, with a margin (m).
function coconutPaved(isl, x, z, margin = 0) {
  const P = COCONUT.plaza, half = P.size / 2 + margin;
  return Math.abs(x - isl.cx - P.x) < half && Math.abs(z - isl.cz - P.z) < half;
}

// Added to the grove noise when placing trees: dense woods, open fields, clear village ground.
function coconutTreeBias(isl, x, z) {
  const C = COCONUT, lx = x - isl.cx, lz = z - isl.cz;
  if (Math.hypot(lx - C.plaza.x, lz - C.plaza.z) < C.clearing) return -9;
  const F = C.forest, q = Math.hypot((lx - F.x) / F.a, (lz - F.z) / F.b);
  return 0.7 * smooth01(1.2, 0.6, q) - 0.25;
}

// Island descriptor with the same fields as islandFromData's (archipelago.js).
function makeCoconut(mx, mz) {
  const C = COCONUT, I = CONFIG.islands;
  const rng = makeRng(0xc0c0);
  const [A, B] = C.semiAxes;
  const wob = harmonics(rng, 3, 10);
  const rTab = new Float32Array(TAB);
  for (let i = 0; i < TAB; i++) {
    const th = i / TAB * TAU;
    rTab[i] = A * B / Math.hypot(B * Math.cos(th), A * Math.sin(th)) * (1 + C.wobble * wob[i]);
  }
  let maxR = 0, sumR = 0;
  for (const r of rTab) { maxR = Math.max(maxR, r); sumR += r; }

  const type = Array.from({ length: TAB }, (_, i) => coconutShoreType(i / TAB * TAU));
  const bTab = softenShore(type.map(t => (t === 0 ? 1 : 0)));
  const uTab = softenShore(type.map(t => (t === 2 ? 1 : 0)));
  // Beach widest facing south (the front).
  const wTab = Float32Array.from({ length: TAB }, (_, i) =>
    C.beachWidth[0] + (C.beachWidth[1] - C.beachWidth[0]) * Math.max(0, Math.sin(i / TAB * TAU)));
  const cCurve = harmonics(rng, 3, 12);
  const cTab = cCurve.map(v => C.cliffHeight[0] + (C.cliffHeight[1] - C.cliffHeight[0]) * (v * 0.5 + 0.5));

  const [cx, cz] = C.centre;
  const M = C.mountain;
  const peaks = [...C.hills, ...M.peaks.map(([x, z, h, sigma]) => [M.x + x, M.z + z, h, sigma])]
    .map(([x, z, h, sigma]) => ({ x: cx + x, z: cz + z, h, sigma, cut: 16 * sigma * sigma }));
  const R = sumR / TAB;

  return {
    kind: 'giant', mini: false, giant: true, ix: mx + 0x40000, iz: mz + 0x40000, cx, cz, R, maxR,
    rTab, bTab, uTab, wTab, cTab, peaks,
    mountainH: 150, // rock colour above ~72% of this on steep faces
    salt: hash3(mx, mz, 0xc0c0),
    beachTop: 1.1,
    hillAmp: C.hillAmp,
    fade: 250,
    cliffBlend: 70,
    group: null, tiles: [],
    coconut: true,
    fixedName: 'coconutIsland', // i18n key; no flag or naming box
    shapeLand: coconutLand,
    paved: coconutPaved,
    treeBias: coconutTreeBias,
    lakeBed: (isl, x, z) => inLake(x, z),
    lakeBedColor: new THREE.Color(C.lake.bed),
    buildExtras: isl => { // plaza.js loads after this file
      const g = new THREE.Group();
      g.add(buildPlaza(isl), buildLake(isl));
      return g;
    },
  };
}
