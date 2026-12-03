// Development shortcuts, only on a local server or with ?dev: buttons that put the player on the jet ski off a
// giant island's beach, or at the world edge.

const DEV_PANEL = {
  on: LOCAL_DEV, // index.html: local server, file, or ?dev
  offshore: 120, // m off the beach
  // Labels for the archipelago keys (archipelago.js), by theme.
  labels: { '0,-1': 'Coconut', '1,100': 'Neblina', '2,100': 'Mangue', '3,100': 'Puffins', '4,100': 'Recife', '5,100': 'Dunas' },
};

// Mounts the jet ski at (x, z), heading along (fx, fz).
function devRide(x, z, fx, fz) {
  if (ui.modal) return;
  jetski.group.position.set(x, 0, z);
  updateIslands(jetski.group.position, true);
  board();
  jetski.heading = Math.atan2(-fx, -fz);
}

// Off the beach of `isl` that faces Coconut (Coconut itself: its front), heading to the shore.
function devRideTo(isl) {
  const home = giants.get(COCONUT_KEY);
  const want = isl === home ? Math.PI / 2 : Math.atan2(home.cz - isl.cz, home.cx - isl.cx);
  let best = want, bd = Infinity;
  for (let i = 0; i < 360; i++) {
    const th = i / 360 * TAU;
    if (tabAt(isl.bTab, th) < 0.9) continue;
    const d = Math.abs(Math.atan2(Math.sin(th - want), Math.cos(th - want)));
    if (d < bd) { bd = d; best = th; }
  }
  const c = Math.cos(best), s = Math.sin(best), r = tabAt(isl.rTab, best) + DEV_PANEL.offshore;
  devRide(isl.cx + c * r, isl.cz + s * r, -c, -s);
}

// Just inside the south edge, facing the open sea.
function devRideToEdge() {
  const home = giants.get(COCONUT_KEY);
  devRide(home.cx, WORLD_RECT.z1 - 30, 0, 1);
}

// Sights every island (kept in the save) and opens the map framing the whole world.
function devRevealMap() {
  if (ui.modal) return;
  for (const map of [giants, islands]) for (const isl of map.values()) sightIsland(isl);
  openWorldMap();
  const W = WORLD_RECT, v = worldmap.view;
  v.x = (W.x0 + W.x1) / 2;
  v.z = (W.z0 + W.z1) / 2;
  v.scale = 0.92 * Math.min(innerWidth / (W.x1 - W.x0), innerHeight / (W.z1 - W.z0));
}

(function buildDevPanel() {
  if (!DEV_PANEL.on) return;
  const box = document.createElement('div');
  box.className = 'dev-panel';
  const add = (label, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', e => { e.stopPropagation(); fn(); b.blur(); });
    box.append(b);
  };
  for (const [key, isl] of giants) add(DEV_PANEL.labels[key] || key, () => devRideTo(isl));
  add('Borda', devRideToEdge);
  add('Revelar mapa', devRevealMap);
  document.body.append(box);
})();
