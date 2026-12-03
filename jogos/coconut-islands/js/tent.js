// Four-sided dome tent (model in tentmodel.js): pitched anywhere on dry island ground (C), packed again (C), or moved by pitching elsewhere.
// Floor at the highest ground under it, with a bathtub skirt down to the lowest, so the terrain stays out.
// `camp` is plain data, ready for the save.
const TENT = {
  ahead: 3.2,     // m from the feet to the tent centre
  maxStep: 0.45,  // m, height spread allowed under the floor
  near: 4,        // m from the centre (about 3 m from the walls) to sleep or pack it
  leave: 250,     // m from the centre at which a forgotten tent packs itself
};
const camp = { tent: null }; // { x, y, z, yaw, low }
let tentMesh = null;

function placeTentMesh() {
  if (tentMesh) {
    scene.remove(tentMesh);
    tentMesh.traverse(o => o.geometry && o.geometry.dispose());
    tentMesh = null;
  }
  placeClothesline();
  grassAt.x = Infinity; // lays the grass out again around the new floor
  const c = camp.tent;
  if (!c) return;
  // Local to world: rotation.y = yaw maps (x, z) to (x cos + z sin, -x sin + z cos).
  const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
  tentMesh = buildTentMesh(c.y - c.low, (x, z) => surfaceHeight(c.x + x * cos + z * sin, c.z - x * sin + z * cos) - c.y);
  tentMesh.position.set(c.x, c.y, c.z);
  tentMesh.rotation.y = c.yaw; // door toward where the player stood
  scene.add(castShadows(tentMesh));
}

// Inside the tent's square floor plus a small margin (m).
function underTent(x, z, margin = 0.3) {
  const c = camp.tent;
  if (!c) return false;
  const dx = x - c.x, dz = z - c.z, cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
  const lim = TENT_MODEL.half + margin;
  return Math.abs(dx * cos - dz * sin) < lim && Math.abs(dx * sin + dz * cos) < lim;
}

function tentDist() {
  const c = camp.tent;
  return c && player.onFoot ? Math.hypot(player.pos.x - c.x, player.pos.z - c.z) : Infinity;
}

const nearTent = () => tentDist() < TENT.near;

// Spot ahead of the feet, or null where it is wet, uneven or among trunks.
function tentSpot() {
  if (!player.onFoot || player.swimming || player.vy !== 0) return null;
  const T = TENT, x = player.pos.x - Math.sin(look.yaw) * T.ahead, z = player.pos.z - Math.cos(look.yaw) * T.ahead;
  const isl = islandAt(x, z);
  if (!isl) return null;
  let lo = Infinity, hi = -Infinity;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const g = surfaceHeight(x + i * TENT_MODEL.half * 0.6, z + j * TENT_MODEL.half * 0.6);
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
    }
  }
  if (lo < 0.15 || hi - lo > T.maxStep) return null;
  let blocked = false;
  forTrunksNear(isl, x, z, tr => { if (Math.hypot(tr.x - x, tr.z - z) < tr.r + TENT_MODEL.half * 1.5) blocked = true; });
  if (blocked) return null;
  return { x: +x.toFixed(2), y: +hi.toFixed(2), z: +z.toFixed(2), yaw: +look.yaw.toFixed(3), low: +lo.toFixed(2) };
}

function toggleTent() {
  if (!player.onFoot || player.swimming) return;
  if (nearTent()) {
    camp.tent = null;
    placeTentMesh();
    putOutFire();
    saveSoon();
    return showNotice(t('tentPacked'));
  }
  const spot = tentSpot();
  if (!spot) return showNotice(t('tentNoRoom'));
  putOutFire();
  camp.tent = spot;
  placeTentMesh();
  lightFireBy(spot);
  saveSoon();
  showNotice(t('tentPitched'));
}

keyActions.KeyC = toggleTent;

// Packs a tent left behind, so it is never stranded on a distant island.
function updateTent() {
  tentModelMats.inside.emissiveIntensity = 1 - 0.92 * daylight.night; // shade fill fades with the daylight
  const c = camp.tent;
  if (!c || rest.phase) return;
  const p = player.onFoot ? player.pos : jetski.group.position;
  if (Math.hypot(p.x - c.x, p.z - c.z) < TENT.leave) return;
  camp.tent = null;
  placeTentMesh();
  putOutFire();
  showNotice(t('tentBack'));
}
