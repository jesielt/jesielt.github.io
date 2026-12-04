// Island meshes: low-poly terrain on polar rings and the shallow-water patch around it.
// Rings follow the shore; the angular count halves inward to keep faces ~10 m wide.

const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const _col = new THREE.Color();
const ISLAND_COLORS = {};
for (const k of ['sand', 'sandWet', 'grass', 'grass2', 'grassHigh', 'grassSteep', 'grassDry', 'rock', 'rockDark', 'dirt', 'dirtWet']) {
  ISLAND_COLORS[k] = new THREE.Color(CONFIG.colors[k]);
}
terrainMat.onBeforeCompile = sh => addSandSpeckles(sh, [ISLAND_COLORS.sand, ISLAND_COLORS.sandWet]); // seabed.js

const NEAR_RINGS = [-3, 0, null, 2.5, 7, 14, 24]; // m from the shore; null = sand edge, later ones added to it
const RING_STEP = 14;   // m between inner rings
const FACE_WIDTH = 10;  // m, target face width along a ring

function buildTerrain(isl) {
  const A = Math.min(1024, 64 * 2 ** Math.max(0, Math.ceil(Math.log2(TAU * isl.R / 9 / 64))));
  const inner = Math.max(4, Math.ceil((isl.R - 24) / RING_STEP));
  const K = NEAR_RINGS.length + inner - 1;

  // Angular count per ring: halves inward while faces stay at least FACE_WIDTH wide.
  const counts = [];
  let n = A;
  for (let k = 0; k < K; k++) {
    const rho = k < NEAR_RINGS.length ? isl.R : (isl.R - 24) * (1 - (k - NEAR_RINGS.length + 1) / inner);
    while (n > 16 && n / 2 >= TAU * rho / FACE_WIDTH) n /= 2;
    counts.push(n);
  }
  const start = [];
  let total = 0;
  for (const c of counts) { start.push(total); total += c; }
  const ci = total++;
  const px = new Float32Array(total), py = new Float32Array(total), pz = new Float32Array(total);
  const ps = new Float32Array(total), pb = new Float32Array(total), pu = new Float32Array(total), pe = new Float32Array(total);
  const put = (i, x, z) => {
    px[i] = x; pz[i] = z;
    py[i] = probeIsland(isl, x, z);
    ps[i] = probe.s; pb[i] = probe.b; pu[i] = probe.u; pe[i] = probe.e;
  };

  for (let k = 0; k < K; k++) {
    for (let a = 0; a < counts[k]; a++) {
      const th = a / counts[k] * TAU, r = tabAt(isl.rTab, th);
      const e = 1.6 + (tabAt(isl.wTab, th) - 1.6) * tabAt(isl.bTab, th);
      // Near-shore offsets shrink on small islands so rings never cross the centre.
      const f = Math.min(1, (r - e) / 40);
      let d;
      if (k < 2) d = r - NEAR_RINGS[k];
      else if (k === 2) d = r - e;
      else if (k < NEAR_RINGS.length) d = r - e - NEAR_RINGS[k] * f;
      else d = (r - e - 24 * f) * (1 - (k - NEAR_RINGS.length + 1) / inner);
      put(start[k] + a, isl.cx + Math.cos(th) * d, isl.cz + Math.sin(th) * d);
    }
  }
  put(ci, isl.cx, isl.cz);

  const pos = [], col = [], grassy = []; // grassy: 1 per green grass face, for the tufts
  const peak = isl.mountainH, C = ISLAND_COLORS;
  let t = 0;
  // Counter-clockwise seen from above: outer, inner, next outer.
  const tri = (i, j, k) => {
    const ax = px[j] - px[i], ay = py[j] - py[i], az = pz[j] - pz[i];
    const bx = px[k] - px[i], by = py[k] - py[i], bz = pz[k] - pz[i];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const up = ny / (Math.hypot(nx, ny, nz) || 1);
    const h = (py[i] + py[j] + py[k]) / 3, s = (ps[i] + ps[j] + ps[k]) / 3;
    const b = (pb[i] + pb[j] + pb[k]) / 3, e = (pe[i] + pe[j] + pe[k]) / 3;
    const u = (pu[i] + pu[j] + pu[k]) / 3;
    let base;
    if (u >= 0.5 && s < 4) base = h < 0.15 ? C.dirtWet : C.dirt;
    else if (isl.paved && [i, j, k].every(v => isl.paved(isl, px[v], pz[v]))) base = C.dirt; // only faces under the floor
    else if (isl.lakeBed && h < 0 && isl.lakeBed(isl, px[i], pz[i])) base = isl.lakeBedColor; // under the water only
    else if (h < 0.12) base = C.sandWet;
    else if (b + u < 0.5 && s < 2.2) base = C.rockDark;
    else if (up < 0.6) base = up < 0.45 ? C.rockDark : C.rock;
    // Sand only at beach height; where a beach run meets a cliff and the ground climbs with it, rock.
    else if (b >= 0.5 && s < e + 1.2) base = h < isl.beachTop + 1.5 ? C.sand : C.rock;
    else if (h > peak * 0.72 && up < 0.85) base = C.rock;
    else if (isl.sandy && isl.sandy(isl, px[i], pz[i])) base = C.sand;
    else if (s < e + 9) base = C.grassDry;
    grassy.push(base ? 0 : 1);
    if (base) _col.copy(base);
    else {
      // Grass with volume: darker low, lighter up the slopes, darker again where steep.
      _col.copy(noise2(px[i] / 60, pz[i] / 60, isl.salt + 11) > 0 ? C.grass : C.grass2);
      _col.lerp(C.grassHigh, 0.75 * smooth01(4, 140, h));
      _col.lerp(C.grassSteep, 0.7 * smooth01(0.92, 0.7, up));
    }
    _col.multiplyScalar(0.93 + 0.14 * (hash3(t++, isl.ix, isl.iz) / 4294967296));
    for (const v of [i, j, k]) {
      pos.push(px[v], py[v], pz[v]);
      col.push(_col.r, _col.g, _col.b);
    }
  };
  for (let k = 0; k < K - 1; k++) {
    const no = counts[k], ni = counts[k + 1], o = start[k], q = start[k + 1];
    if (no === ni) {
      for (let a = 0; a < no; a++) {
        const a1 = (a + 1) % no;
        tri(o + a, q + a, o + a1);
        tri(o + a1, q + a, q + a1);
      }
    } else {
      // Outer ring has twice the vertices: three triangles per inner segment.
      for (let j = 0; j < ni; j++) {
        const j1 = (j + 1) % ni, o0 = o + 2 * j, o1 = o + 2 * j + 1, o2 = o + (2 * j + 2) % no;
        tri(o0, q + j, o1);
        tri(o1, q + j, q + j1);
        tri(o1, q + j1, o2);
      }
    }
  }
  const last = counts[K - 1], o = start[K - 1];
  for (let a = 0; a < last; a++) tri(o + a, ci, o + (a + 1) % last);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  isl.terrainPos = pos; // triangle soup for surfaceHeight
  isl.terrainCol = col; // matching vertex colours, for footstep surfaces
  isl.terrainGrassy = grassy;
  isl.terrainA = A;     // ring vertex count near the shore, for the swash sheet
  isl.terrainGrid = null;
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.castShadow = terrainMesh.receiveShadow = true;
  return terrainMesh;
}

// NaN entries of a circular array replaced by the nearest valid value (all NaN stays NaN).
function fillNearest(v) {
  const n = v.length, out = Float32Array.from(v), dist = new Float32Array(n).fill(Infinity);
  for (let pass = 0; pass < 2; pass++) {
    for (let step = 0; step < 2 * n; step++) {
      const i = pass ? (2 * n - step) % n : step % n, j = pass ? (i + 1) % n : (i - 1 + n) % n;
      if (!Number.isNaN(v[i])) { dist[i] = 0; continue; }
      if (dist[j] + 1 < dist[i]) { dist[i] = dist[j] + 1; out[i] = out[j]; }
    }
  }
  return out;
}

// Box blur of a circular array, half-width w.
function circularBlur(v, w) {
  const n = v.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let d = -w; d <= w; d++) sum += v[(i + d + n) % n];
    out[i] = sum / (2 * w + 1);
  }
  return out;
}

// Shallow-water patch drawn just above the open sea with the ocean shader; per-vertex depth tints it.
const LAGOON_RINGS = [-SHELF, -120, -85, -60, -42, -28, -18, -11, -8, -6, -4.5, -3, -2, -1.2, 0, 2.5];
const LAGOON_Y = 0.004; // m above the open sea plane; enough with the log depth buffer

function buildLagoon(isl) {
  // Fine angular steps: the surf edge follows each rock mass.
  const A = Math.max(64, Math.min(2048, Math.round(TAU * isl.R / 5)));
  const rings = isl.lagoonRings || LAGOON_RINGS, K = rings.length;
  const pos = new Float32Array(A * K * 3), depth = new Float32Array(A * K);
  const surf = new Float32Array(A * K), surfMix = new Float32Array(A * K);

  // Rock waterline per angle (NaN where the shore has no rock; read by surf.js too).
  const edges = isl.surfEdges = new Float32Array(A);
  for (let a = 0; a < A; a++) {
    const e = rockWaterEdge(isl, a / A * TAU);
    edges[a] = e === null ? NaN : e;
  }
  // Gaps take the nearest rock's waterline, and the surf strength fades over ~10 m of shore at
  // the ends of each rocky run: no hard cut along a triangle edge.
  const filled = fillNearest(edges);
  const mix = edges.map(e => (Number.isNaN(e) ? 0 : 1));
  const span = Math.max(1, Math.round(10 / (TAU * isl.R / A)));
  const blurred = circularBlur(circularBlur(mix, span), span);

  for (let a = 0; a < A; a++) {
    const th = a / A * TAU, c = Math.cos(th), sn = Math.sin(th), r = tabAt(isl.rTab, th);
    for (let k = 0; k < K; k++) {
      const d = r - rings[k], i = a * K + k;
      const x = isl.cx + c * d, z = isl.cz + sn * d;
      pos[i * 3] = x; pos[i * 3 + 1] = LAGOON_Y; pos[i * 3 + 2] = z;
      depth[i] = k === 0 ? 40 : Math.min(40, Math.max(0, -islandHeight(isl, x, z)));
      surf[i] = Number.isNaN(filled[a]) ? 1000 : -rings[k] - filled[a];
      surfMix[i] = blurred[a];
    }
  }
  const idx = [];
  for (let a = 0; a < A; a++) {
    const a1 = (a + 1) % A;
    for (let k = 0; k < K - 1; k++) {
      const p0 = a * K + k, p1 = a1 * K + k;
      idx.push(p0, p0 + 1, p1, p1, p0 + 1, p1 + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('depth', new THREE.BufferAttribute(depth, 1));
  geo.setAttribute('surf', new THREE.BufferAttribute(surf, 1));
  geo.setAttribute('surfMix', new THREE.BufferAttribute(surfMix, 1));
  geo.setIndex(idx);
  return new THREE.Mesh(geo, ocean.material);
}
