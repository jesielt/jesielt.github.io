// Open sea past the world edge: darker water and closing fog, a warning, then a blackout and waking up
// on the beach of the nearest island.

const OPEN_SEA = {
  dark: 1200,        // m past the edge where the change is complete
  warn: 500,         // m past the edge: warning notice
  warnEvery: 8,      // s between warnings
  lost: 1800,        // m past the edge: blackout
  fogNear: 30,       // m, fog at full strength
  fogFar: 350,
  fogColor: '#8a98a3',
  seaDeep: '#06304f',
  seaBody: '#1b5e78',
  fadeOut: 2, hold: 1.5, fadeIn: 2, // s
};

const openSea = {
  f: 0,              // 0 inside the world, 1 deep in the open sea
  warnLeft: 0,
  t: -1,             // s into the blackout; -1 none
  fog: new THREE.Color(OPEN_SEA.fogColor),
  baseDeep: oceanUniforms.seaDeep.value.clone(),
  baseBody: oceanUniforms.seaBody.value.clone(),
  deep: srgb(OPEN_SEA.seaDeep),
  body: srgb(OPEN_SEA.seaBody),
};

// Nearest landable island to (x, z): giants first, then loaded regular islands with a beach.
function nearestIsland(x, z) {
  let best = null, bd = Infinity;
  for (const map of [giants, islands]) {
    for (const isl of map.values()) {
      if (!isl || isl.mini) continue;
      const d = Math.hypot(isl.cx - x, isl.cz - z) - isl.maxR;
      if (d < bd) { bd = d; best = isl; }
    }
  }
  return best;
}

function updateOpenSeaLook(f) {
  const O = OPEN_SEA;
  oceanUniforms.seaDeep.value.copy(openSea.baseDeep).lerp(openSea.deep, f);
  oceanUniforms.seaBody.value.copy(openSea.baseBody).lerp(openSea.body, f);
  // Fog: underwater and the naming orbit set their own.
  if (uw.on || ui.modal === 'orbit') return;
  scene.fog.near = oceanUniforms.fogNear.value = CONFIG.fogNear + (O.fogNear - CONFIG.fogNear) * f;
  scene.fog.far = oceanUniforms.fogFar.value = CONFIG.fogFar + (O.fogFar - CONFIG.fogFar) * f;
  if (f > 0) {
    scene.fog.color.lerp(openSea.fog, f * 0.85);
    oceanUniforms.fogColor.value.lerp(openSea.fog, f * 0.85);
  }
}

function updateOpenSea(dt) {
  const O = OPEN_SEA, p = player.onFoot ? player.pos : jetski.group.position;
  const out = outsideWorld(p.x, p.z);
  const f = smooth01(0, O.dark, out);
  if (f > 0 || openSea.f > 0) updateOpenSeaLook(f);
  openSea.f = f;

  if (openSea.t >= 0) {
    const t0 = openSea.t;
    openSea.t += dt;
    if (t0 < O.fadeOut && openSea.t >= O.fadeOut) {
      const isl = nearestIsland(p.x, p.z);
      if (isl) landOnBeach(isl, p.x, p.z);
      saveSoon();
    }
    const end = O.fadeOut + O.hold + O.fadeIn;
    const o = openSea.t < O.fadeOut ? openSea.t / O.fadeOut
      : openSea.t < O.fadeOut + O.hold ? 1 : Math.max(0, 1 - (openSea.t - O.fadeOut - O.hold) / O.fadeIn);
    rest.el.style.opacity = o;
    if (openSea.t >= end) {
      openSea.t = -1;
      rest.el.style.opacity = rest.shown = 0;
      setModal(null);
      showNotice(t('openSeaWoke'));
    }
    return;
  }

  openSea.warnLeft -= dt;
  if (ui.modal) return;
  if (out > O.lost) {
    openSea.t = 0;
    setModal('drift');
  } else if (out > O.warn && openSea.warnLeft <= 0) {
    showNotice(t('openSeaWarn'));
    openSea.warnLeft = O.warnEvery;
  }
}
