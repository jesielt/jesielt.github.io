// After planting a flag: the name box, then a camera orbit around the island under its name.
// R next to a planted flag reopens the box to rename the island, without the orbit.
const NAMING = {
  orbit: 7,     // s for the full turn
  blend: 1.3,   // s easing from and back to the eye
  maxLength: 20,
  renameDist: 3, // m from the flag
};
const naming = {
  box: document.getElementById('naming'),
  title: document.getElementById('namingTitle'),
  input: document.getElementById('namingInput'),
  isl: null, entry: null, rename: false, t: 0,
};
naming.input.maxLength = NAMING.maxLength;

const _nEye = new THREE.Vector3(), _nLook = new THREE.Vector3(), _nOrb = new THREE.Vector3(), _nAt = new THREE.Vector3();

function startNaming(isl, entry, rename = false) {
  naming.isl = isl;
  naming.entry = entry;
  naming.rename = rename;
  naming.title.textContent = t(rename ? 'renameYourIsland' : 'nameYourIsland');
  setModal('naming');
  if (document.pointerLockElement) document.exitPointerLock();
  naming.input.value = rename ? entry.name || '' : '';
  naming.box.hidden = false;
  naming.input.focus();
  naming.input.select();
}

function closeNameBox() {
  naming.box.hidden = true;
  setModal(null);
  naming.input.blur();
}

// Checks names: hashes of letter runs after folding accents, look-alike digits, separators and repeats.
const NAME_FOLD = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
const NAME_SET = new Set([3104482549, 825071621, 1818949199]);
const NAME_FALLBACK = GAME_TITLE.split(' ')[0];

function nameHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

function nameOk(name) {
  const s = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[013457@$]/g, c => NAME_FOLD[c]).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  for (let i = 0; i < s.length; i++) for (let j = i + 3; j <= s.length; j++) {
    if (NAME_SET.has(nameHash(s.slice(i, j)))) return false;
  }
  return true;
}

naming.input.addEventListener('keydown', e => {
  if (e.key === 'Escape' && naming.rename) {
    closeNameBox();
    lockMouse();
    return;
  }
  if (e.key !== 'Enter') return;
  let name = naming.input.value.trim().slice(0, NAMING.maxLength);
  if (!name) return;
  if (!nameOk(name)) name = NAME_FALLBACK;
  naming.entry.name = name;
  addJournalEntry(naming.entry.id);
  saveSoon();
  closeNameBox();
  lockMouse(); // still inside the key press, so the browser allows it
  if (!naming.rename) startOrbit();
});
// Keeps the focus in the box while it is open.
naming.input.addEventListener('blur', () => {
  if (ui.modal === 'naming') setTimeout(() => naming.input.focus(), 0);
});

// "Ilha X" / "X Island", unless the name already carries the word.
function islandTitle(name) {
  return /(^|\s)(ilha|island|isle)(\s|$)/i.test(name) ? name : t('islandBanner').replace('{name}', () => name);
}

function startOrbit() {
  const isl = naming.isl;
  naming.t = 0;
  camera.getWorldPosition(_nEye);
  camera.getWorldDirection(_nLook).multiplyScalar(10).add(_nEye);
  let top = 0;
  for (const p of isl.peaks) top = Math.max(top, p.h);
  naming.target = new THREE.Vector3(isl.cx, top * 0.3, isl.cz);
  naming.radius = isl.maxR * 1.25 + 80;
  naming.height = naming.radius * 0.45 + 25;
  naming.angle = Math.atan2(player.pos.z - isl.cz, player.pos.x - isl.cx);
  showIslandBanner(islandTitle(naming.entry.name));
  // Esc skips to the final ease back into the eye.
  setModal('orbit', code => {
    if (code === 'Escape') naming.t = Math.max(naming.t, NAMING.orbit - NAMING.blend);
  });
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
  if (naming.t >= T - NAMING.blend) fadeIslandBanner();
  if (naming.t >= T) endOrbit();
}

function setOrbitFog(near, far) {
  scene.fog.near = oceanUniforms.fogNear.value = near;
  scene.fog.far = oceanUniforms.fogFar.value = far;
}

// Esc while the mouse is held is taken by the browser to release it, so the release skips too.
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && ui.modal === 'orbit') naming.t = Math.max(naming.t, NAMING.orbit - NAMING.blend);
});

function endOrbit() {
  setOrbitFog(CONFIG.fogNear, CONFIG.fogFar);
  player.head.add(camera);
  camera.position.set(0, 0, 0);
  camera.rotation.set(look.pitch, 0, 0);
  hideIslandBanner();
  setModal(null);
}

// Island whose planted flag is within reach, or null.
function flagInReach() {
  if (ui.modal || !player.onFoot || player.swimming) return null;
  const isl = islandAt(player.pos.x, player.pos.z), e = isl && atlasEntry(isl);
  if (!e || !e.flag) return null;
  return Math.hypot(e.flag.x - player.pos.x, e.flag.z - player.pos.z) < NAMING.renameDist ? { isl, e } : null;
}

keyActions.KeyR = () => {
  const hit = flagInReach();
  if (hit) startNaming(hit.isl, hit.e, true);
};
