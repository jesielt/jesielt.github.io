// Round minimap in the bottom-left corner, centred on the player, north up.
const MINIMAP = {
  range: 2200,     // m from the centre to the edge
  interval: 0.1,   // s between redraws
};
const minimap = { canvas: document.getElementById('minimap'), timer: 0 };

function updateMinimap(dt) {
  minimap.timer -= dt;
  if (minimap.timer > 0 || ui.modal === 'map') return;
  minimap.timer = MINIMAP.interval;
  const cv = minimap.canvas, [w, h] = fitCanvas(cv);
  if (!w) return;
  const p = player.onFoot ? player.pos : jetski.group.position;
  drawChart(cv.getContext('2d'), w, h, { x: p.x, z: p.z, scale: w / 2 / MINIMAP.range }, 19);
}
