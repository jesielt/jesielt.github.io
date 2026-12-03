// Sighted islands, their names and flags. `atlas` is plain data, ready for the save.
const ATLAS = {
  sightDist: 1500, // m from the eye to an island's outer shore to register it
  outline: 48,     // shore radii kept per island, for the maps
  interval: 0.5,   // s between sighting checks
};

const atlas = {
  islands: {}, // id -> { id, kind, cx, cz, r, outline: [m], name: string|null, flag: {x, y, z}|null, day }
};
let atlasTimer = 0;

// Stable: list keys from archipelago.js.
function islandId(isl) {
  return isl.giant ? `g${isl.ix - 0x40000},${isl.iz - 0x40000}` : `i${isl.ix},${isl.iz}`;
}

// Inverse of islandId; null where the world has no island.
function islandById(id) {
  const [a, b] = id.slice(1).split(',').map(Number);
  return (id[0] === 'g' ? giants : islands).get(`${a},${b}`) || null;
}

function atlasEntry(isl) {
  return atlas.islands[islandId(isl)] || null;
}

function sightIsland(isl) {
  const id = islandId(isl);
  if (atlas.islands[id]) return atlas.islands[id];
  buildRelief(isl, id);
  const outline = [];
  for (let i = 0; i < ATLAS.outline; i++) outline.push(Math.round(tabAt(isl.rTab, i / ATLAS.outline * TAU)));
  return atlas.islands[id] = {
    id, kind: isl.kind, cx: Math.round(isl.cx), cz: Math.round(isl.cz), r: Math.round(isl.maxR),
    outline, name: null, fixed: isl.fixedName || null, flag: null, day: gameTime.day,
  };
}

// "?" until named; the name shows as typed. Fixed names follow the language.
function islandLabel(entry) {
  return entry.fixed ? t(entry.fixed) : entry.name || '?';
}

function updateAtlas(dt, eye) {
  atlasTimer -= dt;
  if (atlasTimer > 0) return;
  atlasTimer = ATLAS.interval;
  for (const map of [giants, islands]) {
    for (const isl of map.values()) {
      if (isl && Math.hypot(isl.cx - eye.x, isl.cz - eye.z) - isl.maxR < ATLAS.sightDist) sightIsland(isl);
    }
  }
}

