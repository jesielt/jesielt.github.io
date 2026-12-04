const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const step = Math.min(clock.getDelta(), 0.05); // caps the step after tab switches
  const dt = ui.modal === 'pause' ? 0 : step;
  updateClock(dt);
  updateJetski(dt);
  updateJetskiSpeedo();
  updatePlayer(dt);
  updateNaming(dt);
  jetski.group.updateMatrixWorld(true);
  updateLeash();
  const eye = eyePosition();
  updateIslands(player.onFoot ? player.pos : jetski.group.position);
  updateGrass(eye);
  updateCoconuts(dt);
  updateNutTrails(dt);
  updateDaylight();
  updateShadows(eye);
  updateSky(eye);
  updateOcean(dt, eye);
  updateClouds(dt, eye);
  updateWake(dt);
  updateSpray(dt);
  updateSound(dt);
  updateBreeze(dt);
  updateShoreSound(dt);
  updateSeaSound(dt);
  updateMusic(dt);
  updateFootsteps();
  updateUnderwater(dt, eye);
  updateOpenSea(dt);
  updateFish(dt, eye);
  updateCrabs(dt, eye);
  updateSandPuff(dt);
  updateBoobies(dt, eye);
  updateMigrants(dt, eye);
  updateSharks(dt, eye);
  updateFaunaBook(dt, eye);
  updateHeadlight();
  updateAtlas(dt, eye);
  updateFlags(dt, eye);
  updateHud();
  updateTimeHud(dt);
  updateRest(dt);
  updateTent();
  updateBonfires();
  updateClothesline();
  updateHealthHud();
  updateMinimap(dt);
  updateSave(dt);
  drawWorldMap();
  renderer.render(scene, camera);
}

if (!TOUCH) {
  startGame();
  frame();
}
