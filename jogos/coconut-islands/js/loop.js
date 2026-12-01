const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05); // caps the step after tab switches
  updateJetski(dt);
  jetski.group.updateMatrixWorld(true);
  const eye = eyePosition();
  updateSky(eye);
  updateOcean(dt, eye);
  updateWake(dt);
  updateSpray(dt);
  updateSound(dt);
  updateHud();
  renderer.render(scene, camera);
}

if (!TOUCH) frame();
