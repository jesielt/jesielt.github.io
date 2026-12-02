// After planting a flag: camera orbit around the island, then the name box.
const NAMING = {
  orbit: 7,     // s for the full turn
  blend: 1.3,   // s easing from and back to the eye
  maxLength: 20,
};
const naming = {
  box: document.getElementById('naming'),
  input: document.getElementById('namingInput'),
  isl: null, entry: null, t: 0,
};
naming.input.maxLength = NAMING.maxLength;
{
  const [pre, post] = t('islandName').split('{name}');
  document.getElementById('namingTitle').textContent = t('nameYourIsland');
  document.getElementById('namingPre').textContent = pre.trim();
  document.getElementById('namingPost').textContent = post.trim();
}

const _nEye = new THREE.Vector3(), _nLook = new THREE.Vector3(), _nOrb = new THREE.Vector3(), _nAt = new THREE.Vector3();

function startNaming(isl, entry) {
  naming.isl = isl;
  naming.entry = entry;
  naming.t = 0;
  camera.getWorldPosition(_nEye);
  camera.getWorldDirection(_nLook).multiplyScalar(10).add(_nEye);
  let top = 0;
  for (const p of isl.peaks) top = Math.max(top, p.h);
  naming.target = new THREE.Vector3(isl.cx, top * 0.3, isl.cz);
  naming.radius = isl.maxR * 1.25 + 80;
  naming.height = naming.radius * 0.45 + 25;
  naming.angle = Math.atan2(player.pos.z - isl.cz, player.pos.x - isl.cx);
  setModal('orbit');
  scene.add(camera);
}

function updateNaming(dt) {
  if (ui.modal !== 'orbit') return;
  naming.t += dt;
  const T = NAMING.orbit, u = Math.min(1, naming.t / T);
  const a = naming.angle + TAU * (u * u * (3 - 2 * u));
  _nOrb.set(naming.target.x + Math.cos(a) * naming.radius, naming.height, naming.target.z + Math.sin(a) * naming.radius);
  // Eases out of the eye at the start and back into it at the end.
  const k = Math.min(smooth01(0, NAMING.blend, naming.t), smooth01(T, T - NAMING.blend, naming.t));
  camera.position.lerpVectors(_nEye, _nOrb, k);
  camera.lookAt(_nAt.lerpVectors(_nLook, naming.target, k));
  // Pushes the fog past the far shore while the camera is high and away.
  const far = Math.max(CONFIG.fogFar, camera.position.distanceTo(naming.target) + naming.isl.maxR * 1.5);
  setOrbitFog(CONFIG.fogNear + (far * 0.6 - CONFIG.fogNear) * k, CONFIG.fogFar + (far - CONFIG.fogFar) * k);
  if (naming.t >= T) openNameBox();
}

function setOrbitFog(near, far) {
  scene.fog.near = oceanUniforms.fogNear.value = near;
  scene.fog.far = oceanUniforms.fogFar.value = far;
}

function openNameBox() {
  setOrbitFog(CONFIG.fogNear, CONFIG.fogFar);
  player.head.add(camera);
  camera.position.set(0, 0, 0);
  camera.rotation.set(look.pitch, 0, 0);
  setModal('naming');
  if (document.pointerLockElement) document.exitPointerLock();
  naming.input.value = '';
  naming.box.hidden = false;
  naming.input.focus();
}

naming.input.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const name = naming.input.value.trim().slice(0, NAMING.maxLength);
  if (!name) return;
  naming.entry.name = name;
  addJournalEntry(naming.entry.id);
  naming.box.hidden = true;
  setModal(null);
  naming.input.blur();
  lockMouse();
});
// Keeps the focus in the box while it is open.
naming.input.addEventListener('blur', () => {
  if (ui.modal === 'naming') setTimeout(() => naming.input.focus(), 0);
});
