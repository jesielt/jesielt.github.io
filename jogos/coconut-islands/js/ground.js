// Height of the drawn low-poly terrain. Its flat faces sit above or below the smooth relief
// (islandHeight) by up to a few metres; feet and coconuts follow the faces so they never sink in.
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

// Drawn terrain height at (x, z); smooth relief where no face covers the point (open sea, unbuilt islands).
function surfaceHeight(x, z) {
  const isl = islandAt(x, z);
  if (!isl) return -40;
  if (!isl.terrainPos) return islandHeight(isl, x, z);
  const p = isl.terrainPos;
  const list = terrainGrid(isl).get(Math.floor(x / GROUND_CELL) * 100003 + Math.floor(z / GROUND_CELL));
  if (list) {
    for (const t of list) {
      const ax = p[t + 3] - p[t], az = p[t + 5] - p[t + 2];
      const bx = p[t + 6] - p[t], bz = p[t + 8] - p[t + 2];
      const cx = x - p[t], cz = z - p[t + 2];
      const d = ax * bz - bx * az;
      if (Math.abs(d) < 1e-9) continue;
      const u = (cx * bz - bx * cz) / d, w = (ax * cz - cx * az) / d;
      if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
      return p[t + 1] + u * (p[t + 4] - p[t + 1]) + w * (p[t + 7] - p[t + 1]);
    }
  }
  return islandHeight(isl, x, z);
}
