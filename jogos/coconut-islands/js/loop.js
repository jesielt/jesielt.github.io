const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05); // caps the step after tab switches
  updateJetski(dt);
  jetski.group.updateMatrixWorld(true);
  const eye = eyePosition();
  updateIslands(jetski.group.position);
  updateSky(eye);
  updateOcean(dt, eye);
  updateClouds(dt, eye);
  updateWake(dt);
  updateSpray(dt);
  updateSound(dt);
  updateHud();
  renderer.render(scene, camera);
}

if (!TOUCH) {
  updateIslands(jetski.group.position, true);
  frame();
}
