// Light wind on land, ported from Namek's still wind (som.js): stereo pink noise through two
// low-passes, a soft resonance and a bass shelf; slow gusts per side keep it from sounding static.
// Silent while riding (the engine and foam cover it).
const BREEZE = {
  volume: 0.04,   // overall level on foot
  cutoff: 300,    // Hz, low-pass: low and soft
  gust: 0.35,     // gust effect on each side's level (0 = none)
};

// Pink noise (Paul Kellet filter), looped seamlessly.
function breezeNoise(ctx, sec) {
  const n = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  const f = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < f; i++) { const t = i / f; d[n - f + i] = d[n - f + i] * (1 - t) + d[i] * t; }
  return buf;
}

function createBreeze(ctx) {
  const filter = (type, f, q) => {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    return b;
  };
  const cut1 = filter('lowpass', BREEZE.cutoff, 0.5);
  const cut2 = filter('lowpass', BREEZE.cutoff * 1.3, 0.5);
  const resonance = filter('peaking', BREEZE.cutoff * 0.45, 0.9);
  resonance.gain.value = 3;
  const body = filter('lowshelf', 180, 1);
  body.gain.value = 5;
  const volume = ctx.createGain();
  volume.gain.value = 0;
  cut1.connect(cut2).connect(resonance).connect(body).connect(volume).connect(ctx.destination);
  // One noise per side, of different lengths so the loops never line up.
  const sides = [-0.7, 0.7].map(side => {
    const src = ctx.createBufferSource();
    src.buffer = breezeNoise(ctx, 6 + side);
    src.loop = true;
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    const g = ctx.createGain();
    src.connect(g).connect(pan).connect(cut1);
    src.start();
    return g;
  });
  return { cut1, volume, sides, level: 0, gust: [1, 1], target: [1, 1], next: [0, 0] };
}

function updateBreeze(dt) {
  if (!audio || audio.ctx.state !== 'running') return;
  if (!audio.breeze) audio.breeze = createBreeze(audio.ctx);
  const b = audio.breeze, t = audio.ctx.currentTime;
  for (let i = 0; i < 2; i++) {
    b.next[i] -= dt;
    if (b.next[i] <= 0) {
      b.next[i] = 1.5 + Math.random() * 3;
      b.target[i] = 1 + (Math.random() * 2 - 1) * BREEZE.gust;
    }
    b.gust[i] = smoothTo(b.gust[i], b.target[i], 0.8, dt);
    b.sides[i].gain.setTargetAtTime(b.gust[i], t, 0.3);
  }
  b.level = smoothTo(b.level, player.onFoot ? 1 : 0, 1.2, dt);
  b.volume.gain.setTargetAtTime(BREEZE.volume * b.level, t, 0.1);
  b.cut1.frequency.setTargetAtTime(BREEZE.cutoff * (0.85 + 0.15 * (b.gust[0] + b.gust[1]) / 2), t, 0.12);
}
