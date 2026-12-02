// Shaded relief image per sighted island for the maps: height colours, hillshade from the
// north-west and contour lines. Rebuilt from the seed, so it stays out of the save.
const RELIEF = {
  px: 72,          // image size for regular islands
  giantPx: 160,
  margin: 50,      // m of shallows beyond the outer shore
  contour: 25,     // m between contour lines
  shallow: 8,      // m of depth over which the shallows fade out
};
const reliefImages = new Map(); // island id -> { canvas, half (m) }

// [height m, r, g, b], linear blend between stops.
const RELIEF_RAMP = [
  [0, 233, 217, 166],   // sand
  [3, 150, 196, 98],
  [30, 104, 168, 78],
  [90, 72, 132, 64],
  [160, 168, 112, 76],  // terracotta rock
  [320, 214, 170, 140],
];

function reliefColour(h, out) {
  const R = RELIEF_RAMP;
  let i = 0;
  while (i < R.length - 2 && h > R[i + 1][0]) i++;
  const f = Math.min(1, Math.max(0, (h - R[i][0]) / (R[i + 1][0] - R[i][0])));
  for (let k = 0; k < 3; k++) out[k] = R[i][k + 1] + (R[i + 1][k + 1] - R[i][k + 1]) * f;
  return out;
}

function buildRelief(isl, id) {
  if (reliefImages.has(id)) return;
  const n = isl.giant ? RELIEF.giantPx : RELIEF.px, half = isl.maxR + RELIEF.margin, step = 2 * half / n;
  const hs = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) hs[j * n + i] = islandHeight(isl, isl.cx - half + (i + 0.5) * step, isl.cz - half + (j + 0.5) * step);
  }
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(n, n), d = img.data, c = [0, 0, 0];
  const at = (i, j) => hs[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const h = hs[j * n + i], o = (j * n + i) * 4;
      if (h < 0) {
        // Turquoise shallows over the sea colour of the chart.
        d[o] = 64; d[o + 1] = 200; d[o + 2] = 205;
        d[o + 3] = 200 * Math.max(0, 1 + h / RELIEF.shallow);
        continue;
      }
      if (isl.mini) c[0] = 184, c[1] = 105, c[2] = 74;
      else reliefColour(h, c);
      // Hillshade, light from the north-west: normal (-gx, 1, -gz) against (-1, ·, -1).
      const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * step), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * step);
      let shade = 1 + 0.9 * (gx + gz) / Math.SQRT2;
      shade = Math.min(1.35, Math.max(0.55, shade));
      // Contours: a darker pixel where a neighbour lies in another band.
      const band = Math.floor(h / RELIEF.contour);
      if (h > RELIEF.contour * 0.5 && (Math.floor(at(i + 1, j) / RELIEF.contour) !== band || Math.floor(at(i, j + 1) / RELIEF.contour) !== band)) shade *= 0.72;
      d[o] = c[0] * shade; d[o + 1] = c[1] * shade; d[o + 2] = c[2] * shade; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  reliefImages.set(id, { canvas: cv, half });
}
