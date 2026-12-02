// Leash: white cord from the ankle to the jet ski's stern while off it. No length limit yet.
const LEASH_POINTS = 40;
const leash = new THREE.Line(
  new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LEASH_POINTS * 3), 3)),
  new THREE.LineBasicMaterial({ color: '#f4f4f0' }),
);
leash.frustumCulled = false;
leash.visible = false;
scene.add(leash);

const _la = new THREE.Vector3(), _lb = new THREE.Vector3();
const LEASH_STERN = new THREE.Vector3(0, 0.3, 1.55); // jet ski local

function updateLeash() {
  leash.visible = player.onFoot;
  if (!leash.visible) return;
  const p = player.pos, bx = Math.sin(look.yaw), bz = Math.cos(look.yaw); // backward from the view
  // Ankle: below the feet's spot when walking; behind and below the eye when swimming (body level).
  if (player.swimming) _la.set(p.x + bx * 1.3, p.y - 0.45, p.z + bz * 1.3);
  else _la.set(p.x + bx * 0.1, p.y + 0.08, p.z + bz * 0.1);
  _lb.copy(LEASH_STERN).applyMatrix4(jetski.group.matrixWorld);

  const len = _la.distanceTo(_lb), sag = Math.min(2, Math.max(0.1, 0.04 * len));
  const pos = leash.geometry.attributes.position;
  for (let i = 0; i < LEASH_POINTS; i++) {
    const t = i / (LEASH_POINTS - 1);
    const x = _la.x + (_lb.x - _la.x) * t, z = _la.z + (_lb.z - _la.z) * t;
    let y = _la.y + (_lb.y - _la.y) * t - sag * 4 * t * (1 - t);
    // Lies on the ground or seabed instead of passing through it.
    if (t > 0 && t < 1) y = Math.max(y, surfaceHeight(x, z) + 0.03);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
}
