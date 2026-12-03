// Island fauna from a closed catalogue. The island seed decides which species live there, how many
// and how wary they are; crabs.js and puffins.js read the result. Migrating flocks belong to no island.

const FAUNA = {
  crab: { chance: 0.75, density: [0.5, 2] }, // crabs per 10 m of beach
  puffin: { chance: 0.65, minCliff: 4, colonies: [1, 3], size: [4, 9] }, // minCliff: m of cliff top
};

// Fauna of an island, drawn once from its seed.
function islandFauna(isl) {
  if (isl.fauna) return isl.fauna;
  const F = FAUNA, rng = makeRng(hash3(isl.ix, isl.iz, (isl.giant ? 0x61a7 : 0xfa0a) ^ WORLD_SEED));
  const crabs = !isl.mini && rng() < F.crab.chance ? rngRange(rng, F.crab.density[0], F.crab.density[1]) : 0;
  const puffins = rng() < F.puffin.chance;
  isl.fauna = { crabs, puffins, shy: rng(), salt: Math.floor(rng() * 1e9) }; // shy: 0 tame, 1 wary
  return isl.fauna;
}

// Built islands whose shore lies within `reach` of (x, z).
function faunaIslandsNear(x, z, reach, out) {
  out.length = 0;
  for (const map of [giants, islands]) {
    for (const isl of map.values()) {
      if (!isl || !isl.group) continue;
      if (Math.hypot(isl.cx - x, isl.cz - z) < isl.maxR + reach) out.push(isl);
    }
  }
  return out;
}
