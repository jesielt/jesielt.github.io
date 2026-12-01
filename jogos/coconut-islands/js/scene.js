const TOUCH = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;

const canvas = document.getElementById('screen');
// Log depth keeps precision from the handlebars (cm) to the horizon (km).
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(CONFIG.colors.horizon, CONFIG.fogNear, CONFIG.fogFar);

const camera = new THREE.PerspectiveCamera(CONFIG.fov, 1, 0.05, 20000);
camera.rotation.order = 'YXZ';

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const SUN_DIR = new THREE.Vector3(...CONFIG.sunDir).normalize();
scene.add(new THREE.HemisphereLight(0xcfeaff, 0x1a6f9a, 1.4));
const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
sunLight.position.copy(SUN_DIR).multiplyScalar(100);
scene.add(sunLight);
