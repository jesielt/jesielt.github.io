// Sticker pictures for the fauna album, rendered once per species from the game's own models
// in a small offscreen renderer and kept as data URLs.
const FAUNA_PIC = { size: 128, fov: 28, distance: 2.4 };
const faunaPics = new Map(); // species id -> data URL
let faunaPicRenderer = null;

// pose: { mesh() -> source InstancedMesh, color? -> THREE.Color, yaw: rad, el: camera elevation in rad }
function faunaPic(sp) {
  if (faunaPics.has(sp.id)) return faunaPics.get(sp.id);
  if (!faunaPicRenderer) {
    faunaPicRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    faunaPicRenderer.setPixelRatio(1);
    faunaPicRenderer.setSize(FAUNA_PIC.size, FAUNA_PIC.size);
  }
  const pose = sp.pic, src = pose.mesh();
  const picScene = new THREE.Scene();
  picScene.add(new THREE.HemisphereLight(0xfff8e8, 0x8a7a5a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(1, 2, 2);
  picScene.add(sun);

  const model = new THREE.InstancedMesh(src.geometry, src.material, 1);
  model.setMatrixAt(0, new THREE.Matrix4());
  if (pose.color) model.setColorAt(0, pose.color());
  model.frustumCulled = false;
  // Centred and scaled to unit size, then turned to the pose.
  src.geometry.computeBoundingBox();
  const box = src.geometry.boundingBox, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const k = 1 / Math.max(size.x, size.y, size.z);
  const holder = new THREE.Group(), turn = new THREE.Group();
  model.position.copy(mid).multiplyScalar(-k);
  model.scale.setScalar(k);
  turn.rotation.y = pose.yaw;
  turn.add(model);
  holder.add(turn);
  picScene.add(holder);

  const cam = new THREE.PerspectiveCamera(FAUNA_PIC.fov, 1, 0.01, 50), d = FAUNA_PIC.distance;
  cam.position.set(0, Math.sin(pose.el) * d, Math.cos(pose.el) * d);
  cam.lookAt(0, 0, 0);
  faunaPicRenderer.render(picScene, cam);
  const url = faunaPicRenderer.domElement.toDataURL('image/png');
  model.dispose();
  faunaPics.set(sp.id, url);
  return url;
}
