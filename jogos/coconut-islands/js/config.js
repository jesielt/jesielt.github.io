const GAME_TITLE = 'Coconut Islands';

const CONFIG = {
  fov: 72,
  eyeHeight: 1.3,         // m, seated eye above the waterline
  eyeBack: 0.55,          // m, eye behind the jet ski origin
  lookSensitivity: 0.0022,
  lookYawMax: 1.9,        // rad, head turn limit
  lookPitchMax: 1.1,
  lookRecenter: 1.5,      // s without mouse input before the head eases back while moving
  jetski: {
    speedMax: 17,         // m/s (~61 km/h)
    speedDash: 25,        // m/s (~90 km/h)
    accel: 6,             // m/s²
    dashAccel: 9,
    brake: 9,
    reverseMax: 3,
    drag: 0.45,           // 1/s when coasting
    grip: 3.2,            // 1/s, velocity alignment with heading; lower = more drift
    turnRate: 1.5,        // rad/s at full lock
    leanMax: 0.09,        // rad
  },
  colors: {
    seaDeep: '#075c9a',
    seaBody: '#17a9d2',
    skyTop: '#2a78cf',
    horizon: '#cfeaf6',   // also the fog colour
    hull: '#f4f1ea',
    trim: '#12a5a0',
    seat: '#2b2f36',
  },
  fogNear: 400,
  fogFar: 3500,
  sunDir: [0.35, 0.5, -0.8],
};

// Hex -> Color holding raw sRGB values, for shaders that write gl_FragColor directly.
function srgb(hex) {
  return new THREE.Color(hex).convertLinearToSRGB();
}

function smoothTo(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
