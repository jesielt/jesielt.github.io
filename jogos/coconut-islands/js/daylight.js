// Sky, fog, light and tint colours by sun elevation. Below the horizon the directional light follows the moon.
// Stops by SUN_DIR.y; colours in hex (sRGB). tint: multiplier for unlit white surfaces and the sea body.
const DAYLIGHT_STOPS = [
  { y: -0.22, top: '#02060f', horizon: '#0b1629', tint: '#2c3b58', glow: '#000000', sun: '#000000', sunI: 0, hemiSky: '#4a5f8f', hemiGround: '#0a1a2e', hemiI: 0.55 },
  { y: -0.07, top: '#16224a', horizon: '#a86272', tint: '#6f6a86', glow: '#5a2a30', sun: '#000000', sunI: 0, hemiSky: '#8a80b0', hemiGround: '#1a2a40', hemiI: 0.75 },
  { y: 0.04, top: '#4a72b4', horizon: '#f6bc8c', tint: '#ffd2aa', glow: '#ff9a50', sun: '#ffa860', sunI: 1.3, hemiSky: '#f2d6c8', hemiGround: '#6a5a8a', hemiI: 1.15 },
  // Golden hour: warm light held well above the horizon, lilac shade.
  { y: 0.14, top: '#4f8fd6', horizon: '#f6e2c4', tint: '#fff0dc', glow: '#ffd59a', sun: '#ffd8a8', sunI: 1.95, hemiSky: '#fde6d2', hemiGround: '#8a7aae', hemiI: 1.45 },
  // Day: soft warm light; shade lifted and tinted lilac-blue instead of deep teal.
  { y: 0.3, top: CONFIG.colors.skyTop, horizon: CONFIG.colors.horizon, tint: '#fffaf0', glow: '#ffefc8', sun: '#fff1da', sunI: 2.0, hemiSky: '#e9f2ff', hemiGround: '#7d8fb8', hemiI: 1.6 },
].map(s => {
  const o = { y: s.y, sunI: s.sunI, hemiI: s.hemiI };
  for (const k of ['top', 'horizon', 'tint', 'glow', 'sun', 'hemiSky', 'hemiGround']) o[k] = new THREE.Color(s[k]);
  return o;
});

const MOON = { color: new THREE.Color('#9fb4e6'), intensity: 0.45 };

// Current colours, linear; read by the underwater fog and the cloud material.
const daylight = {
  fog: new THREE.Color(),
  tint: new THREE.Color(),
  night: 0,
};
const _dlA = new THREE.Color(), _dlMoon = new THREE.Vector3(), _dlLeash = new THREE.Color('#f4f4f0');

// Stop pair and blend factor around sun elevation y.
function stopsAt(y) {
  const S = DAYLIGHT_STOPS;
  let i = 1;
  while (i < S.length - 1 && y > S[i].y) i++;
  const f = Math.min(1, Math.max(0, (y - S[i - 1].y) / (S[i].y - S[i - 1].y)));
  return [S[i - 1], S[i], f];
}

function updateDaylight() {
  sunDirAt(gameTime.hour, SUN_DIR);
  _dlMoon.copy(SUN_DIR).negate(); // opposite the sun; its arc also leans to -z
  SKY_UNIFORMS.moonDir.value.copy(_dlMoon);
  const y = SUN_DIR.y;
  const U = SKY_UNIFORMS;
  const [A, B, f] = stopsAt(y);
  const color = (key, out) => out.copy(A[key]).lerp(B[key], f);
  const num = key => A[key] + (B[key] - A[key]) * f;

  U.skyTop.value.copy(color('top', _dlA)).convertLinearToSRGB();
  color('horizon', daylight.fog);
  U.skyHorizon.value.copy(daylight.fog).convertLinearToSRGB();
  U.sunGlow.value.copy(color('glow', _dlA)).convertLinearToSRGB();
  color('tint', daylight.tint);
  U.lightTint.value.copy(daylight.tint).convertLinearToSRGB();
  daylight.night = Math.min(1, Math.max(0, (0.02 - y) / 0.2));
  U.night.value = daylight.night;

  skyLight.color.copy(color('hemiSky', _dlA));
  skyLight.groundColor.copy(color('hemiGround', _dlA));
  skyLight.intensity = num('hemiI');
  const sunI = num('sunI');
  if (sunI > 0) {
    sunLight.position.copy(SUN_DIR).multiplyScalar(100);
    sunLight.color.copy(color('sun', _dlA));
    sunLight.intensity = sunI;
  } else {
    sunLight.position.copy(_dlMoon).multiplyScalar(100);
    sunLight.color.copy(MOON.color);
    sunLight.intensity = MOON.intensity * daylight.night * Math.min(1, Math.max(0, _dlMoon.y * 4));
  }

  cloudMat.color.copy(daylight.tint).multiplyScalar(1 - 0.6 * daylight.night);
  leash.material.color.copy(_dlLeash).multiply(daylight.tint);
  if (!uw.on) {
    scene.fog.color.copy(daylight.fog);
    oceanUniforms.fogColor.value.copy(U.skyHorizon.value);
  }
}
