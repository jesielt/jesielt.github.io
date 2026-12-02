// Top-down chart of the atlas, shared by the minimap and the map. North (-z) up, x to the right.
const CHART = {
  sea: '#1b7fae',
  land: '#e9d9a6',
  mini: '#b8694a',
  label: '#ffffff',
  labelScale: { giant: 1, normal: 0.6, mini: 0.45 }, // name size by island kind, of the `font` given
  flag: '#e8452c',
  jetski: '#ffd23f',
  player: '#ffffff',
};

const CHART_FONT = 'Caveat, cursive';
document.fonts?.load(`700 16px Caveat`); // canvas text alone does not start the download

// Heading of the view and of the jet ski, radians (forward = (-sin h, -cos h)).
function viewHeading() {
  return player.onFoot ? look.yaw : jetski.heading + look.yaw;
}

// Sizes a canvas to its CSS box at the device pixel ratio; returns [w, h] in CSS px.
function fitCanvas(cv) {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  return [w, h];
}

function drawArrow(ctx, x, y, heading, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-heading);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.65, size * 0.75);
  ctx.lineTo(0, size * 0.35);
  ctx.lineTo(-size * 0.65, size * 0.75);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 30, 50, 0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

// Draws islands, flags, the jet ski and the player. `view` = { x, z, scale (px/m) }.
// `font` (px) is the name size of giant islands. Returns the label boxes [{ id, x0, y0, x1, y1 }] for hit tests.
function drawChart(ctx, w, h, view, font) {
  const sx = x => w / 2 + (x - view.x) * view.scale, sy = z => h / 2 + (z - view.z) * view.scale;
  ctx.fillStyle = CHART.sea;
  ctx.fillRect(0, 0, w, h);
  const boxes = [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const e of Object.values(atlas.islands)) {
    const cx = sx(e.cx), cy = sy(e.cz), r = e.r * view.scale;
    if (cx + r < -60 || cx - r > w + 60 || cy + r < -30 || cy - r > h + 30) continue;
    const relief = reliefImages.get(e.id);
    if (relief) {
      const half = relief.half * view.scale;
      ctx.drawImage(relief.canvas, cx - half, cy - half, half * 2, half * 2);
    } else {
      const n = e.outline.length;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, rr = e.outline[i] * view.scale;
        ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = e.kind === 'mini' ? CHART.mini : CHART.land;
      ctx.fill();
    }
    if (e.flag) {
      const fx = sx(e.flag.x), fy = sy(e.flag.z);
      ctx.fillStyle = CHART.flag;
      ctx.fillRect(fx, fy - 7, 6, 4);
      ctx.fillRect(fx - 0.5, fy - 7, 1.2, 8);
    }
    const size = Math.round(font * (CHART.labelScale[e.kind] ?? 1));
    ctx.font = `700 ${size}px ${CHART_FONT}`;
    const label = islandLabel(e), tw = ctx.measureText(label).width;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 35, 60, 0.75)';
    ctx.strokeText(label, cx, cy);
    ctx.fillStyle = CHART.label;
    ctx.fillText(label, cx, cy);
    boxes.push({ id: e.id, x0: cx - tw / 2 - 4, y0: cy - size / 2 - 3, x1: cx + tw / 2 + 4, y1: cy + size / 2 + 3 });
  }
  const j = jetski.group.position;
  if (player.onFoot) drawArrow(ctx, sx(j.x), sy(j.z), jetski.heading, 6, CHART.jetski);
  const p = player.onFoot ? player.pos : j;
  drawArrow(ctx, sx(p.x), sy(p.z), viewHeading(), 8, player.onFoot ? CHART.player : CHART.jetski);
  return boxes;
}
