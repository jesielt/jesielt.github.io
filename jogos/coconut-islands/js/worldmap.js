// Full map on M: drag to pan, wheel to zoom, click an island name for its journal entry.
const WORLDMAP = {
  scale: 0.06,      // px/m when opened
  minScale: 0.005,
  maxScale: 1,
  clickSlop: 4,     // px of movement still taken as a click
  font: 40,         // px, giant island names at the opening zoom
  fontZoom: 0.6,    // name size grows as (zoom ratio)^fontZoom
};
const worldmap = {
  box: document.getElementById('worldmap'),
  canvas: document.getElementById('worldmapCanvas'),
  view: { x: 0, z: 0, scale: WORLDMAP.scale },
  boxes: [], drag: null,
};
document.getElementById('worldmapTitle').textContent = t('mapTitle');
document.getElementById('worldmapHint').textContent = t('mapHint');

function openWorldMap() {
  const p = player.onFoot ? player.pos : jetski.group.position;
  worldmap.view.x = p.x;
  worldmap.view.z = p.z;
  worldmap.box.hidden = false;
  setModal('map', code => { if (code === 'KeyM' || code === 'Escape') closeWorldMap(); });
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeWorldMap() {
  worldmap.box.hidden = true;
  worldmap.drag = null;
  setModal(null);
  lockMouse();
}

keyActions.KeyM = openWorldMap;

function drawWorldMap() {
  if (ui.modal !== 'map') return;
  const cv = worldmap.canvas, [w, h] = fitCanvas(cv);
  // Names grow with the zoom, slower than the land.
  const font = WORLDMAP.font * Math.max(0.6, Math.pow(worldmap.view.scale / WORLDMAP.scale, WORLDMAP.fontZoom));
  worldmap.boxes = drawChart(cv.getContext('2d'), w, h, worldmap.view, font);
}

const wmCanvas = worldmap.canvas;
wmCanvas.addEventListener('mousedown', e => {
  worldmap.drag = { x: e.clientX, y: e.clientY, vx: worldmap.view.x, vz: worldmap.view.z, moved: false };
});
window.addEventListener('mousemove', e => {
  const d = worldmap.drag;
  if (!d) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (Math.hypot(dx, dy) > WORLDMAP.clickSlop) d.moved = true;
  worldmap.view.x = d.vx - dx / worldmap.view.scale;
  worldmap.view.z = d.vz - dy / worldmap.view.scale;
});
window.addEventListener('mouseup', e => {
  const d = worldmap.drag;
  worldmap.drag = null;
  if (!d || d.moved || e.target !== wmCanvas) return;
  const r = wmCanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const hit = worldmap.boxes.find(b => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
  if (hit) openJournalEntry(hit.id);
});
// Zooms around the cursor.
wmCanvas.addEventListener('wheel', e => {
  e.preventDefault();
  const v = worldmap.view, r = wmCanvas.getBoundingClientRect();
  const mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
  const wx = v.x + mx / v.scale, wz = v.z + my / v.scale;
  v.scale = Math.min(WORLDMAP.maxScale, Math.max(WORLDMAP.minScale, v.scale * Math.exp(-e.deltaY * 0.0015)));
  v.x = wx - mx / v.scale;
  v.z = wz - my / v.scale;
}, { passive: false });
