// Open-sea ambience on the jet ski at low speed, where the engine and foam fall quiet: a low wash
// swelling with the passing swell and small irregular slaps of water against the hull.
const SEA = {
  volume: 0.14,
  quietBelow: 4,   // m/s (~14 km/h): full ambience below this...
  goneAbove: 6.5,  // ...and none above (~23 km/h)
  swell: 5,        // s per swell
  slapMin: 0.5,    // s between slaps
  slapMax: 2.2,
};

function createSea(ctx) {
  const src = ctx.createBufferSource();
  src.buffer = breezeNoise(ctx, 7);
  src.loop = true;
  const filter = (type, f, q) => {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    return b;
  };
  const washCut = filter('lowpass', 450, 0.6);
  const wash = ctx.createGain();
  wash.gain.value = 0;
  src.connect(washCut).connect(wash).connect(ctx.destination);
  const slapBand = filter('lowpass', 380, 0.7);
  const slap = ctx.createGain();
  slap.gain.value = 0;
  src.connect(slapBand).connect(slap).connect(ctx.destination);
  src.start();
  return { washCut, wash, slapBand, slap, level: 0, next: 0 };
}

function updateSeaSound(dt) {
  if (!audio || audio.ctx.state !== 'running') return;
  if (!audio.sea) audio.sea = createSea(audio.ctx);
  const s = audio.sea, t = audio.ctx.currentTime;
  const want = jetski.ridden ? smooth01(SEA.goneAbove, SEA.quietBelow, Math.abs(jetski.speed)) : 0;
  s.level = smoothTo(s.level, want, 1.2, dt);
  const v = SEA.volume * s.level;
  const swell = 0.5 + 0.5 * Math.sin(oceanUniforms.time.value * Math.PI * 2 / SEA.swell);
  s.wash.gain.setTargetAtTime(v * (0.55 + 0.45 * swell), t, 0.3);
  s.washCut.frequency.setTargetAtTime(300 + 300 * swell, t, 0.4);
  // Slaps: short bursts, stronger on the rising swell.
  s.next -= dt;
  if (s.next <= 0 && v > 0.002) {
    s.next = SEA.slapMin + Math.random() * (SEA.slapMax - SEA.slapMin);
    // Low and rounded (slow attack): a short, sharp mid-range burst reads as sniffing.
    const peak = v * 0.6 * (0.4 + 0.6 * Math.random()) * (0.6 + 0.6 * swell);
    s.slapBand.frequency.setValueAtTime(260 + 160 * Math.random(), t);
    s.slap.gain.cancelScheduledValues(t);
    s.slap.gain.setValueAtTime(s.slap.gain.value, t);
    s.slap.gain.linearRampToValueAtTime(peak, t + 0.15);
    s.slap.gain.exponentialRampToValueAtTime(0.0001, t + 0.7 + 0.4 * Math.random());
  }
}
