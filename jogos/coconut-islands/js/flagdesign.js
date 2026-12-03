// Flag designs: a grid of palette indices stored as a hex string (row by row from the top, column 0 at the pole).
// One material per distinct design, shared by every flag that uses it.
const FLAG_GRID = { w: 12, h: 8 };
const FLAG_PALETTE = [
  '#1e1e22', '#4a5254', '#a3a39c', '#f8f8f2', '#f39ab4', '#c752be', '#8a36b6', '#3a48b0',
  '#17a0a0', '#46b8e0', '#5c7c1a', '#86cc24', '#ffd23f', '#f8861e', '#86562f', '#e8452c',
];
const FLAG_WHITE = 3; // palette index of the flag background
const FLAG_BLANK = FLAG_WHITE.toString(16).repeat(FLAG_GRID.w * FLAG_GRID.h);
const FLAG_SLOTS = 5;

const validFlag = d => typeof d === 'string' && d.length === FLAG_GRID.w * FLAG_GRID.h && /^[0-9a-f]+$/.test(d);
const decodeFlag = d => Array.from(validFlag(d) ? d : FLAG_BLANK, ch => parseInt(ch, 16));
const encodeFlag = cells => cells.map(n => n.toString(16)).join('');

// Quick fills over the grid; (x, y) is the cell, cx and cy its centre in 0..1.
const FLAG_PATTERNS = {
  fill: () => true,
  halfHoist: (x) => x < FLAG_GRID.w / 2,
  halfTop: (x, y) => y < FLAG_GRID.h / 2,
  quarter: (x, y) => x < FLAG_GRID.w / 2 && y < FLAG_GRID.h / 2,
  bandH: (x, y) => y >= 3 && y < 5,
  bandV: (x) => x >= 5 && x < 7,
  cross: (x, y) => (y >= 3 && y < 5) || (x >= 5 && x < 7),
  stripes: (x, y) => y % 2 === 0,
  diagonal: (x, y, cx, cy) => cx + cy < 1,
  saltire: (x, y, cx, cy) => Math.abs(cx - cy) < 0.13 || Math.abs(cx + cy - 1) < 0.13,
  triangle: (x, y, cx, cy) => cx < 0.5 * (1 - Math.abs(2 * cy - 1)),
  disc: (x, y) => (x + 0.5 - FLAG_GRID.w / 2) ** 2 + (y + 0.5 - FLAG_GRID.h / 2) ** 2 < 2.6 ** 2,
  border: (x, y) => x === 0 || y === 0 || x === FLAG_GRID.w - 1 || y === FLAG_GRID.h - 1,
  checker: (x, y) => ((x >> 1) + (y >> 1)) % 2 === 0,
};

function applyFlagPattern(cells, name, color) {
  const f = FLAG_PATTERNS[name], { w, h } = FLAG_GRID;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (f(x, y, (x + 0.5) / w, (y + 0.5) / h)) cells[y * w + x] = color;
  }
}

// Starting design of a world: one pattern in one colour (not white) on white, picked by the seed.
function seededFlag() {
  const rng = makeRng(hash3(WORLD_SEED, 0xf1a6, 7));
  const colors = FLAG_PALETTE.map((_, i) => i).filter(i => i !== FLAG_WHITE);
  const names = Object.keys(FLAG_PATTERNS);
  const cells = decodeFlag(FLAG_BLANK);
  applyFlagPattern(cells, names[Math.floor(rng() * names.length)], colors[Math.floor(rng() * colors.length)]);
  return encodeFlag(cells);
}
const FLAG_DEFAULT = seededFlag();

// Saved designs; the one at `active` goes on new flags.
const flagDesign = { slots: [FLAG_DEFAULT, ...Array(FLAG_SLOTS - 1).fill(FLAG_BLANK)], active: 0 };
const activeFlag = () => flagDesign.slots[flagDesign.active];

// From the save; anything missing or invalid keeps its default.
function loadFlagDesigns(data) {
  if (!data || !Array.isArray(data.slots)) return;
  data.slots.slice(0, FLAG_SLOTS).forEach((d, i) => { if (validFlag(d)) flagDesign.slots[i] = d; });
  if (Number.isInteger(data.active) && data.active >= 0 && data.active < FLAG_SLOTS) flagDesign.active = data.active;
}

function drawFlagCells(ctx, cells, cell) {
  const { w, h } = FLAG_GRID;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    ctx.fillStyle = FLAG_PALETTE[cells[y * w + x]];
    ctx.fillRect(x * cell, y * cell, cell, cell);
  }
}

const flagMats = new Map();

function flagMaterial(d) {
  if (!validFlag(d)) d = FLAG_DEFAULT;
  let m = flagMats.get(d);
  if (!m) {
    const cv = document.createElement('canvas');
    cv.width = FLAG_GRID.w;
    cv.height = FLAG_GRID.h;
    drawFlagCells(cv.getContext('2d'), decodeFlag(d), 1);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter; // sharp cells up close
    m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
    flagMats.set(d, m);
  }
  return m;
}
