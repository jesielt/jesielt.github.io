// Being under water: blue fog darkening with depth, no sky, muffled sound, tinted screen and the air bar.
const uw = {
  on: false,
  overlay: document.getElementById('underwater'),
  airBar: document.getElementById('air'),
  airLevel: document.getElementById('airLevel'),
  top: new THREE.Color(CONFIG.underwater.fogTop),
  deep: new THREE.Color(CONFIG.underwater.fogDeep),
  fog: new THREE.Color(),
  dim: new THREE.Color(),
};

const _uwWhite = new THREE.Color(1, 1, 1);

function setSubmerged(on) {
  uw.on = on;
  sky.visible = !on;
  for (const m of cloudMeshes) m.visible = !on;
  uw.overlay.classList.toggle('on', on);
  const U = CONFIG.underwater;
  scene.fog.near = on ? U.fogNear : CONFIG.fogNear;
  scene.fog.far = on ? U.fogFar : CONFIG.fogFar;
  oceanUniforms.fogNear.value = scene.fog.near;
  oceanUniforms.fogFar.value = scene.fog.far;
  if (!on) {
    scene.fog.color.copy(daylight.fog);
    scene.background = null;
    oceanUniforms.fogColor.value.copy(daylight.fog).convertLinearToSRGB();
  }
  if (audio) {
    const t = audio.ctx.currentTime;
    audio.out.frequency.setTargetAtTime(on ? 380 : 20000, t, 0.05);
    audio.master.gain.setTargetAtTime(on ? 0.6 : 1, t, 0.05);
  }
}

function updateUnderwater(dt, eye) {
  const under = eye.y < 0;
  if (under !== uw.on) setSubmerged(under);
  if (under) {
    uw.fog.copy(uw.top).lerp(uw.deep, Math.min(1, -eye.y / CONFIG.underwater.fogDeepAt));
    uw.fog.multiply(uw.dim.copy(daylight.tint).lerp(_uwWhite, 0.12)); // darker at dusk and night
    scene.fog.color.copy(uw.fog);
    scene.background = uw.fog;
    oceanUniforms.fogColor.value.copy(uw.fog).convertLinearToSRGB();
  }

  const swimming = player.onFoot && player.swimming;
  const rebuilt = updateSeabed(swimming, eye);
  updateSeaPlants(swimming, rebuilt, eye);
  updateSeaRocks(swimming, rebuilt, eye);
  updateBubbles(dt, eye, under);

  const S = CONFIG.swim;
  if (!swimming) player.air = Math.min(S.air, player.air + S.airRefill * dt);
  const air = player.air;
  uw.airBar.classList.toggle('shown', swimming && (under || air < S.air - 0.05));
  uw.airLevel.style.width = (air / S.air * 100).toFixed(1) + '%';
  uw.airBar.classList.toggle('low', air < S.air * 0.2);
}
