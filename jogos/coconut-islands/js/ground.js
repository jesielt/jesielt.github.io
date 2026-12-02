// Height of the drawn low-poly terrain and the cliff rock masses. The terrain's flat faces sit above
// or below the smooth relief (islandHeight) by up to a few metres; feet and coconuts follow the faces
// so they never sink in, and stand on the rocks instead of dropping through them.
const GROUND_CELL = 12; // m, triangle lookup grid

// Triangle start indices (into isl.terrainPos) per grid cell; built on first query.
function terrainGrid(isl) {
  if (isl.terrainGrid) return isl.terrainGrid;
  const p = isl.terrainPos, grid = new Map();
  for (let t = 0; t < p.length; t += 9) {
    const x0 = Math.floor(Math.min(p[t], p[t + 3], p[t + 6]) / GROUND_CELL);
    const x1 = Math.floor(Math.max(p[t], p[t + 3], p[t + 6]) / GROUND_CELL);
    const z0 = Math.floor(Math.min(p[t + 2], p[t + 5], p[t + 8]) / GROUND_CELL);
    const z1 = Math.floor(Math.max(p[t + 2], p[t + 5], p[t + 8]) / GROUND_CELL);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const key = cx * 100003 + cz;
      let list = grid.get(key);
      if (!list) grid.set(key, list = []);
      list.push(t);
    }
  }
  isl.terrainGrid = grid;
  return grid;
}

// Start index (into isl.terrainPos) of the face under (x, z), or -1. Sets surfaceAt.y to its height there.
const surfaceAt = { y: 0 };
function surfaceTri(isl, x, z) {
  const p = isl.terrainPos;
  const list = terrainGrid(isl).get(Math.floor(x / GROUND_CELL) * 100003 + Math.floor(z / GROUND_CELL));
  if (!list) return -1;
  for (const t of list) {
    const ax = p[t + 3] - p[t], az = p[t + 5] - p[t + 2];
    const bx = p[t + 6] - p[t], bz = p[t + 8] - p[t + 2];
    const cx = x - p[t], cz = z - p[t + 2];
    const d = ax * bz - bx * az;
    if (Math.abs(d) < 1e-9) continue;
    const u = (cx * bz - bx * cz) / d, w = (ax * cz - cx * az) / d;
    if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
    surfaceAt.y = p[t + 1] + u * (p[t + 4] - p[t + 1]) + w * (p[t + 7] - p[t + 1]);
    return t;
  }
  return -1;
}

// Top of the cliff rock masses at (x, z), or -Infinity off them (same triangles the mesh draws).
function rockTop(isl, x, z) {
  if (!isl.rockBins) return -Infinity;
  const dx = x - isl.cx, dz = z - isl.cz, th = Math.atan2(dz, dx), r = tabAt(isl.rTab, th);
  const off = Math.hypot(dx, dz) - r;
  if (off < -45 || off > 20) return -Infinity;
  const bin = rockBin(th), span = rockSpan(r);
  let top = -Infinity;
  for (let k = -span; k <= span; k++) {
    for (const m of isl.rockBins[(bin + k + ROCK_BINS) % ROCK_BINS]) {
      const mx = x - m.x, mz = z - m.z;
      const u = (mx * m.cos - mz * m.sin) / m.half, w = (mx * m.sin + mz * m.cos) / m.depth;
      if (u <= -1 || u >= 1 || w <= -1 || w >= 1) continue;
      top = Math.max(top, -ROCK.foot + sampleRockMap(m.map, u, w) * m.height);
    }
  }
  return top;
}

// Height to stand on at (x, z): the drawn terrain or a rock mass above it; smooth relief where no
// face covers the point (open sea, unbuilt islands).
function surfaceHeight(x, z) {
  const isl = islandAt(x, z);
  if (!isl) return -40;
  if (!isl.terrainPos) return islandHeight(isl, x, z);
  const h = surfaceTri(isl, x, z) >= 0 ? surfaceAt.y : islandHeight(isl, x, z);
  return Math.max(h, rockTop(isl, x, z));
}
