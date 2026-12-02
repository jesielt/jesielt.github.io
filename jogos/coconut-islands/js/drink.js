// Coconut water: the nut under the crosshair, within reach, is drunk with the left mouse button.
const DRINK = { reach: 2.6, aim: 0.3 }; // m along the view; m off the view line
const _dEye = new THREE.Vector3(), _dDir = new THREE.Vector3(), _dTo = new THREE.Vector3();
const _dNear = [];

function aimedNut() {
  if (ui.modal || !player.onFoot || player.swimming) return null;
  camera.getWorldPosition(_dEye);
  camera.getWorldDirection(_dDir);
  _dNear.length = 0;
  nutsNear(islandAt(player.pos.x, player.pos.z), player.pos.x, player.pos.z, _dNear);
  let best = null, bestT = DRINK.reach;
  for (const n of _dNear) {
    if (n.floating || !n.mesh) continue;
    const along = _dTo.subVectors(n.pos, _dEye).dot(_dDir);
    if (along <= 0 || along >= bestT) continue;
    if (_dTo.addScaledVector(_dDir, -along).length() < DRINK.aim) { best = n; bestT = along; }
  }
  return best;
}

// Drops the nut from its island, its lookup grid and its instanced tile.
function removeNut(n) {
  const isl = n.isl, i = isl.coconuts.indexOf(n);
  if (i >= 0) isl.coconuts.splice(i, 1);
  const list = isl.nutGrid && isl.nutGrid.get(n.key);
  if (list && list.includes(n)) list.splice(list.indexOf(n), 1);
  awakeNuts.delete(n);
  if (n.mesh) {
    _nm.makeScale(0, 0, 0);
    n.mesh.setMatrixAt(n.idx, _nm);
    n.mesh.instanceMatrix.needsUpdate = true;
    n.mesh = null;
  }
}

function drinkNut() {
  const n = aimedNut();
  if (!n) return;
  removeNut(n);
  addHealth(VITALS.drink);
}

document.addEventListener('mousedown', e => {
  if (e.button === 0 && mouseLocked()) drinkNut();
});
