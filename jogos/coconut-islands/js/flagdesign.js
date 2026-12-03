// Flag designs: a grid of palette indices stored as a hex string (row by row from the top, column 0 at the pole).
// One material per distinct design, shared by every flag that uses it.
const FLAG_GRID = { w: 16, h: 8 }; // same 2:1 as FLAG.cloth, square cells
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

// Quick fills over the grid, on whole cells. The grid is twice as wide as tall, so diagonals step 2 cells per row.
const FLAG_PATTERNS = (() => {
  const { w: W, h: H } = FLAG_GRID, band = (i, n) => i >= n / 2 - 1 && i < n / 2 + 1;
  return {
    fill: () => true,
    halfHoist: (x) => x < W / 2,
    halfTop: (x, y) => y < H / 2,
    quarter: (x, y) => x < W / 2 && y < H / 2,
    bandH: (x, y) => band(y, H),
    bandV: (x) => band(x, W),
    cross: (x, y) => band(x, W) || band(y, H),
    stripes: (x, y) => y % 2 === 0,
    diagonal: (x, y) => x < W - 2 * y, // exactly half, corner to corner
    saltire: (x, y) => x >> 1 === y || (W - 1 - x) >> 1 === y,
    triangle: (x, y) => x < 2 * Math.min(y, H - 1 - y) + 2,
    disc: (x, y) => (x + 0.5 - W / 2) ** 2 + (y + 0.5 - H / 2) ** 2 < 3 ** 2,
    border: (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1,
    checker: (x, y) => ((x >> 1) + (y >> 1)) % 2 === 0,
  };
})();

function applyFlagPattern(cells, name, color) {
  const f = FLAG_PATTERNS[name], { w, h } = FLAG_GRID;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (f(x, y)) cells[y * w + x] = color;
  }
}

// Design check: shape templates matched in any colour, drawn or left as background.
const SYMBOLX = ['10111', '10100', '11111', '00101', '11101'];
const SYMBOLX_SET = [SYMBOLX, SYMBOLX.map(r => [...r].reverse().join(''))].map(rows => rows.map(r => [...r].map(Number)));

// Every way to cut 0..n into 5 bands of at least one cell.
function bandCuts(n) {
  const out = [], cut = [0];
  (function walk(k) {
    if (k === 5) { if (cut[5] - cut[0] >= 5) out.push(cut.slice()); return; }
    for (let c = cut[k] + 1; c <= n - (4 - k); c++) { cut[k + 1] = c; walk(k + 1); }
  })(0);
  // Bands may start anywhere, not only at 0.
  const all = [];
  for (const c of out) for (let s = 0; s + c[5] <= n; s++) all.push(c.map(v => v + s));
  return all;
}
const FLAG_CUTS = { x: bandCuts(FLAG_GRID.w), y: bandCuts(FLAG_GRID.h) };

// 5 × 5 band layout with free band widths.
function matchBandLayout(mask) {
  const { w, h } = FLAG_GRID, total = mask.reduce((a, b) => a + b, 0);
  if (total < 17 || total === w * h) return false; // 17 = fewest cells of a match
  const P = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    P[(y + 1) * (w + 1) + x + 1] = mask[y * w + x] + P[y * (w + 1) + x + 1] + P[(y + 1) * (w + 1) + x] - P[y * (w + 1) + x];
  }
  const sum = (x0, x1, y0, y1) => P[y1 * (w + 1) + x1] - P[y0 * (w + 1) + x1] - P[y1 * (w + 1) + x0] + P[y0 * (w + 1) + x0];
  for (const ry of FLAG_CUTS.y) for (const rx of FLAG_CUTS.x) {
    // Centre row and column of the cross must be full before the arms are worth checking.
    if (sum(rx[0], rx[5], ry[2], ry[3]) !== (rx[5] - rx[0]) * (ry[3] - ry[2])) continue;
    if (sum(rx[2], rx[3], ry[0], ry[5]) !== (rx[3] - rx[2]) * (ry[5] - ry[0])) continue;
    // Both directions leave the inner corners at (1, 1) and (3, 3) empty.
    if (sum(rx[1], rx[2], ry[1], ry[2]) || sum(rx[3], rx[4], ry[3], ry[4])) continue;
    for (const t of SYMBOLX_SET) {
      let ok = true;
      for (let j = 0; j < 5 && ok; j++) for (let i = 0; i < 5 && ok; i++) {
        const s = sum(rx[i], rx[i + 1], ry[j], ry[j + 1]);
        ok = t[j][i] ? s === (rx[i + 1] - rx[i]) * (ry[j + 1] - ry[j]) : s === 0;
      }
      if (ok) return true;
    }
  }
  return false;
}

// Connected shapes (8-neighbour) of the mask, as cell lists.
function maskShapes(mask) {
  const { w, h } = FLAG_GRID, seen = new Uint8Array(w * h), shapes = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || seen[i]) continue;
    const shape = [], stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const c = stack.pop(), x = c % w, y = (c / w) | 0;
      shape.push([x, y]);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
      }
    }
    shapes.push(shape);
  }
  return shapes;
}

// Square shape equal to itself turned 90° and different from its mirror image.
function isChiralPinwheel(cells) {
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), n = Math.max(...xs) - x0 + 1;
  if (n < 4 || Math.max(...ys) - y0 + 1 !== n) return false;
  const set = new Set(cells.map(([x, y]) => (y - y0) * n + x - x0));
  const turned = [...set].every(k => set.has((n - 1 - (k % n)) * n + ((k / n) | 0)));
  const mirrored = [...set].every(k => set.has(((k / n) | 0) * n + n - 1 - (k % n)));
  return turned && !mirrored;
}

function matchTurnShape(mask) {
  const { w } = FLAG_GRID;
  for (const shape of maskShapes(mask)) {
    if (isChiralPinwheel(shape)) return true;
    // Drawn twice as wide as tall, to look square on the 2:1 cloth: halves the columns.
    for (const shift of [0, 1]) {
      const half = new Map();
      for (const [x, y] of shape) half.set(y * w + ((x + shift) >> 1), [(x + shift) >> 1, y]);
      if (isChiralPinwheel([...half.values()])) return true;
    }
  }
  return false;
}

// Checks designs: each colour alone and everything but each colour.
function flagDesignOk(d) {
  const cells = decodeFlag(d);
  for (const c of new Set(cells)) {
    for (const mask of [cells.map(v => +(v === c)), cells.map(v => +(v !== c))]) {
      if (matchBandLayout(mask) || matchTurnShape(mask)) return false;
    }
  }
  return true;
}

// Starting design of a world: one pattern in red or blue on white, picked by the seed.
function seededFlag() {
  const rng = makeRng(hash3(WORLD_SEED, 0xf1a6, 7));
  const colors = [15, 7]; // red, blue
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
  data.slots.slice(0, FLAG_SLOTS).forEach((d, i) => { if (validFlag(d) && flagDesignOk(d)) flagDesign.slots[i] = d; });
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
  if (!validFlag(d) || !flagDesignOk(d)) d = FLAG_DEFAULT;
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
