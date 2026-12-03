// Flag editor on K or the corner icon: five saved designs as tabs, big cells painted with a 16-colour palette,
// patterns laid over the grid. Edits drafts; "Done" keeps them and the slot in use for new flags
// and, if ticked, restyles the flags already planted.
const FLAG_EDITOR = {
  cell: 30,       // px per grid cell
  icon: [32, 16], // px, pattern buttons
  tab: [48, 24],  // px, slot previews
};

const fe = {
  box: document.getElementById('flagEditor'),
  grid: document.getElementById('flagGrid'),
  palette: document.getElementById('flagPalette'),
  patterns: document.getElementById('flagPatterns'),
  tabs: document.getElementById('flagTabs'),
  use: document.getElementById('flagUse'),
  all: document.getElementById('flagAll'),
  button: document.getElementById('flagButton'),
  hint: document.getElementById('flagHint'),
  drafts: [], // one cell array per slot
  tab: 0,     // slot being edited
  active: 0,  // slot in use
  color: 15,
  painting: false,
  last: null,
};
document.getElementById('flagTitle').textContent = t('flagEditor');
document.getElementById('flagHint').textContent = t('flagEditorHint');
document.getElementById('flagAllLabel').textContent = t('flagApplyAll');
document.getElementById('flagReset').textContent = t('flagReset');
document.getElementById('flagCancel').textContent = t('flagCancel');
document.getElementById('flagDone').textContent = t('flagDone');

fe.grid.width = FLAG_GRID.w * FLAG_EDITOR.cell;
fe.grid.height = FLAG_GRID.h * FLAG_EDITOR.cell;
const feCtx = fe.grid.getContext('2d');

function drawFlagThumb(cv, cells) {
  const ctx = cv.getContext('2d');
  ctx.setTransform(cv.width / FLAG_GRID.w, 0, 0, cv.height / FLAG_GRID.h, 0, 0);
  drawFlagCells(ctx, cells, 1);
}

const feTabs = [];
for (let i = 0; i < FLAG_SLOTS; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  const cv = document.createElement('canvas');
  [cv.width, cv.height] = FLAG_EDITOR.tab;
  const star = document.createElement('span');
  star.className = 'flag-star';
  star.textContent = '★';
  b.append(cv, star);
  b.addEventListener('click', () => showFlagSlot(i));
  fe.tabs.append(b);
  feTabs.push({ b, cv });
}

function showFlagSlot(i) {
  fe.tab = i;
  drawFlagEditor();
}

function drawFlagEditor() {
  const c = FLAG_EDITOR.cell, cells = fe.drafts[fe.tab];
  drawFlagCells(feCtx, cells, c);
  feCtx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  feCtx.lineWidth = 1;
  feCtx.beginPath();
  for (let x = 1; x < FLAG_GRID.w; x++) { feCtx.moveTo(x * c + 0.5, 0); feCtx.lineTo(x * c + 0.5, fe.grid.height); }
  for (let y = 1; y < FLAG_GRID.h; y++) { feCtx.moveTo(0, y * c + 0.5); feCtx.lineTo(fe.grid.width, y * c + 0.5); }
  feCtx.stroke();
  feTabs.forEach(({ b, cv }, i) => {
    b.classList.toggle('on', i === fe.tab);
    b.classList.toggle('active', i === fe.active);
    if (i === fe.tab) drawFlagThumb(cv, cells);
  });
  const inUse = fe.tab === fe.active;
  fe.use.textContent = t(inUse ? 'flagInUse' : 'flagUse');
  fe.use.disabled = inUse;
}

fe.use.addEventListener('click', () => {
  fe.active = fe.tab;
  drawFlagEditor();
});

FLAG_PALETTE.forEach((hex, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.background = hex;
  b.addEventListener('click', () => pickFlagColor(i));
  fe.palette.append(b);
});

function pickFlagColor(i) {
  fe.color = i;
  [...fe.palette.children].forEach((b, k) => b.classList.toggle('on', k === i));
}

for (const name of Object.keys(FLAG_PATTERNS)) {
  const b = document.createElement('button');
  b.type = 'button';
  const cv = document.createElement('canvas');
  [cv.width, cv.height] = FLAG_EDITOR.icon;
  const cells = new Array(FLAG_GRID.w * FLAG_GRID.h).fill(FLAG_WHITE);
  applyFlagPattern(cells, name, 0);
  drawFlagThumb(cv, cells);
  b.append(cv);
  b.addEventListener('click', () => {
    applyFlagPattern(fe.drafts[fe.tab], name, fe.color);
    drawFlagEditor();
  });
  fe.patterns.append(b);
}

// Paints the cells from the previous pointer position to this one, so fast strokes leave no gaps.
function paintFlagStroke(ev) {
  const r = fe.grid.getBoundingClientRect(), cells = fe.drafts[fe.tab];
  const to = [(ev.clientX - r.left) / r.width * FLAG_GRID.w, (ev.clientY - r.top) / r.height * FLAG_GRID.h];
  const from = fe.last || to;
  fe.last = to;
  const steps = Math.ceil(Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) * 2) + 1;
  for (let s = 0; s < steps; s++) {
    const k = steps > 1 ? s / (steps - 1) : 1;
    const x = Math.floor(from[0] + (to[0] - from[0]) * k), y = Math.floor(from[1] + (to[1] - from[1]) * k);
    if (x >= 0 && y >= 0 && x < FLAG_GRID.w && y < FLAG_GRID.h) cells[y * FLAG_GRID.w + x] = fe.color;
  }
  drawFlagEditor();
}

fe.grid.addEventListener('pointerdown', ev => {
  fe.painting = true;
  fe.last = null;
  fe.grid.setPointerCapture(ev.pointerId);
  paintFlagStroke(ev);
});
fe.grid.addEventListener('pointermove', ev => { if (fe.painting) paintFlagStroke(ev); });
fe.grid.addEventListener('pointerup', () => { fe.painting = false; });

function openFlagEditor() {
  if (ui.modal) return;
  fe.drafts = flagDesign.slots.map(decodeFlag);
  fe.active = fe.tab = flagDesign.active;
  fe.all.checked = false;
  feTabs.forEach(({ cv }, i) => drawFlagThumb(cv, fe.drafts[i]));
  pickFlagColor(fe.color);
  drawFlagEditor();
  fe.box.hidden = false;
  setModal('flagEditor', code => {
    if (code === 'Escape') closeFlagEditor();
    else if (code === 'Enter') closeFlagEditor(true);
  });
  if (document.pointerLockElement) document.exitPointerLock();
}

// Puts the starting design in place of any design that fails the check; true if something was replaced.
function resetRejectedFlags() {
  let hit = false;
  fe.drafts.forEach((cells, i) => {
    if (flagDesignOk(encodeFlag(cells))) return;
    fe.drafts[i] = decodeFlag(FLAG_DEFAULT);
    hit = true;
  });
  if (!hit) return false;
  feTabs.forEach(({ cv }, i) => drawFlagThumb(cv, fe.drafts[i]));
  drawFlagEditor();
  fe.hint.textContent = t('flagRejected');
  fe.hint.classList.add('warn');
  return true;
}

function closeFlagEditor(keep = false) {
  if (keep && resetRejectedFlags()) return;
  fe.hint.textContent = t('flagEditorHint');
  fe.hint.classList.remove('warn');
  if (keep) {
    flagDesign.slots = fe.drafts.map(encodeFlag);
    flagDesign.active = fe.active;
    if (fe.all.checked) restyleFlags(activeFlag());
    saveSoon();
  }
  fe.box.hidden = true;
  fe.painting = false;
  setModal(null);
  lockMouse();
}

document.getElementById('flagReset').addEventListener('click', () => {
  fe.drafts[fe.tab] = decodeFlag(FLAG_BLANK);
  drawFlagEditor();
});
document.getElementById('flagCancel').addEventListener('click', () => closeFlagEditor());
document.getElementById('flagDone').addEventListener('click', () => closeFlagEditor(true));
fe.button.addEventListener('click', () => (ui.modal === 'flagEditor' ? closeFlagEditor() : openFlagEditor()));

keyActions.KeyK = openFlagEditor;
