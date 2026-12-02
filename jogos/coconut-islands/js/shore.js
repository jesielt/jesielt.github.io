// Beach wave sound, in step with the swash (swash.js): a soft low roar as each wave rushes up the
// sand, then a long fizz while it drains. Loud near a beach waterline, gone ~100 m away.
// The small along-shore phase offsets of the swash shader are ignored.
const SHORE = {
  volume: 0.3,
  near: 12,     // m from the waterline at full volume
  far: 100,     // m where it fades out
  roarTime: 1.8, // s, decay of the roar after the wave peaks (time constant)
  fizzTime: 4.5, // s, fizz from the peak until silent; keep below ~5.7 s (the rest of the wave period)
};

function createShore(ctx) {
  const src = ctx.createBufferSource();
  src.buffer = breezeNoise(ctx, 5);
  src.loop = true;
  const filter = (type, f, q) => {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    return b;
  };
  // Roar: low-passed noise, cutoff opening as the wave breaks.
  const roarCut = filter('lowpass', 500, 0.7);
  const roar = ctx.createGain();
  roar.gain.value = 0;
  src.connect(roarCut).connect(roar).connect(ctx.destination);
  // Fizz: bubbles draining through the sand, high and soft.
  const fizzCut = filter('bandpass', 3200, 4.0);
  const fizz = ctx.createGain();
  fizz.gain.value = 0;
  src.connect(fizzCut).connect(fizz).connect(ctx.destination);
  src.start();
  return { roarCut, roar, fizz, level: 0 };
}

// 0..1 from the distance to the nearest beach waterline (radial, on the island around the ear).
function shoreLevel(x, z) {
  const isl = islandAt(x, z);
  if (!isl || isl.mini) return 0;
  const th = Math.atan2(z - isl.cz, x - isl.cx);
  const d = Math.abs(Math.hypot(x - isl.cx, z - isl.cz) - tabAt(isl.rTab, th));
  return smooth01(0.3, 0.7, tabAt(isl.bTab, th)) * smooth01(SHORE.far, SHORE.near, d);
}

function updateShoreSound(dt) {
  if (!audio || audio.ctx.state !== 'running') return;
  if (!audio.shore) audio.shore = createShore(audio.ctx);
  const s = audio.shore, t = audio.ctx.currentTime, ear = eyePosition();
  s.level = smoothTo(s.level, shoreLevel(ear.x, ear.z), 1.5, dt);
  const u = (oceanUniforms.time.value / SWASH.period) % 1, r = SWASH.rush;
  const since = (u - r) * SWASH.period; // s after the wave peak
  const crash = u < r ? Math.sin(u / r * Math.PI / 2) : Math.exp(-since / SHORE.roarTime);
  const drain = u < r ? 0.3 * u / r : Math.pow(Math.max(0, 1 - since / SHORE.fizzTime), 1.3);
  const v = SHORE.volume * s.level;
  s.roar.gain.setTargetAtTime(v * (0.15 + 0.85 * crash), t, 0.08);
  s.roarCut.frequency.setTargetAtTime(350 + 1100 * crash, t, 0.1);
  s.fizz.gain.setTargetAtTime(v * 0.35 * drain, t, 0.15);
}
