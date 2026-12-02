// Staring at the sun for GLARE.stare s whitens the screen, which then fades over GLARE.fade s.
const GLARE = { stare: 2, fade: 4, cone: 0.995 }; // cone: cos of the angle to the sun that counts as looking at it
const glare = { el: document.getElementById('glare'), stared: 0, flash: 0, shown: -1 };
const _glDir = new THREE.Vector3();

// True when terrain blocks the line of sight to the sun within ~400 m.
function sunBlocked(eye) {
  for (let d = 8; d < 400; d *= 1.5) {
    const x = eye.x + SUN_DIR.x * d, z = eye.z + SUN_DIR.z * d;
    if (groundHeight(x, z) > eye.y + SUN_DIR.y * d) return true;
  }
  return false;
}

function updateGlare(dt, eye) {
  camera.getWorldDirection(_glDir);
  const looking = !uw.on && SUN_DIR.y > 0.03 && _glDir.dot(SUN_DIR) > GLARE.cone && !sunBlocked(eye);
  glare.stared = looking ? glare.stared + dt : Math.max(0, glare.stared - dt * 2);
  if (glare.stared > GLARE.stare) {
    glare.flash = 1;
    glare.stared = 0;
  }
  glare.flash = Math.max(0, glare.flash - dt / GLARE.fade);
  // Slight build-up while staring, then the flash eased out.
  const o = Math.max(glare.stared / GLARE.stare * 0.25, glare.flash * glare.flash * (3 - 2 * glare.flash));
  const r = Math.round(o * 100) / 100;
  if (r !== glare.shown) glare.el.style.opacity = glare.shown = r;
}
