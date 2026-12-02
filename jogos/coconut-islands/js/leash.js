// Leash: white cord from the ankle to the jet ski's stern while swimming. No length limit yet.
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
  leash.visible = player.onFoot && player.swimming;
  if (!leash.visible) return;
  const p = player.pos, bx = Math.sin(look.yaw), bz = Math.cos(look.yaw); // backward from the view
  _la.set(p.x + bx * 1.3, p.y - 0.45, p.z + bz * 1.3); // ankle: behind and below the eye (body level)
  _lb.copy(LEASH_STERN).applyMatrix4(jetski.group.matrixWorld);

  const len = _la.distanceTo(_lb), sag = Math.min(2, Math.max(0.1, 0.04 * len));
  const pos = leash.geometry.attributes.position;
  for (let i = 0; i < LEASH_POINTS; i++) {
    const t = i / (LEASH_POINTS - 1);
    const x = _la.x + (_lb.x - _la.x) * t, z = _la.z + (_lb.z - _la.z) * t;
    let y = _la.y + (_lb.y - _la.y) * t - sag * 4 * t * (1 - t);
    // Floats: rises from a submerged ankle to the surface within ~3 m; never passes through the ground.
    const float = 0.02 + (Math.min(_la.y, 0.02) - 0.02) * Math.max(0, 1 - t * len / 3);
    if (t > 0 && t < 1) y = Math.max(y, float, surfaceHeight(x, z) + 0.03);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
}
