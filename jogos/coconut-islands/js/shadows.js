// Sun (or moon) shadow map in a box centred on the player.
const SHADOW = {
  mapSize: 2048,   // texels per side; resolution = 2 * range / mapSize
  range: 60,       // m, half-width of the shadowed square around the player
  depth: 400,      // m, light distance from the player; covers casters toward a low sun
  softness: 2,     // PCF filter radius, in texels
  bias: 0,         // depth units over 2 * depth (800 m); -0.0005 would lift shadows 40 cm off the ground
  normalBias: 0.06, // m along the receiver normal; removes acne on flat-shaded faces
  minLight: 0.05,  // below this light intensity the map stops updating
  // Casters by material key (material.userData.shadow), read by chunkedInstances.
  cast: { trees: true, bushes: true, rocks: true },
};

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // honours shadow.radius, unlike PCFSoft
sunLight.castShadow = true;
{
  const s = sunLight.shadow, c = s.camera;
  s.mapSize.set(SHADOW.mapSize, SHADOW.mapSize);
  s.radius = SHADOW.softness;
  s.bias = SHADOW.bias;
  s.normalBias = SHADOW.normalBias;
  c.left = c.bottom = -SHADOW.range;
  c.right = c.top = SHADOW.range;
  c.near = 1;
  c.far = SHADOW.depth * 2;
  c.updateProjectionMatrix();
}
scene.add(sunLight.target);

const _shDir = new THREE.Vector3(), _shP = new THREE.Vector3();
const _shQ = new THREE.Quaternion(), _shM = new THREE.Matrix4(), _shO = new THREE.Vector3();

// Runs after updateDaylight, which leaves the light direction in sunLight.position.
// The centre snaps to whole texels in light space so edges do not crawl as the player moves.
function updateShadows(center) {
  renderer.shadowMap.autoUpdate = sunLight.intensity > SHADOW.minLight;
  if (!renderer.shadowMap.autoUpdate) return;
  _shDir.copy(sunLight.position).normalize();
  _shQ.setFromRotationMatrix(_shM.lookAt(_shDir, _shO, sunLight.shadow.camera.up));
  const texel = (2 * SHADOW.range) / SHADOW.mapSize;
  _shP.copy(center).applyQuaternion(_shQ.invert());
  _shP.x = Math.round(_shP.x / texel) * texel;
  _shP.y = Math.round(_shP.y / texel) * texel;
  _shP.applyQuaternion(_shQ.invert());
  sunLight.target.position.copy(_shP);
  sunLight.position.copy(_shP).addScaledVector(_shDir, SHADOW.depth);
  sunLight.target.updateMatrixWorld();
}

// Sets castShadow on every opaque mesh under obj; transparent parts (flames, glass) cast none.
function castShadows(obj) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    o.castShadow = mats.every(m => !m.transparent);
  });
  return obj;
}
