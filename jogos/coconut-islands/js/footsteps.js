// Footsteps on foot: soil and grass crunch, a sand hiss on beaches, a hard knock on rock, a splash
// in shallow water. Crunch: ~300 ms, a heel burst then a toe/roll bump, both made of crackles.
// A few crunch buffers are rendered once and picked at random.
// One step per whole unit of player.step (player.js, which also caps the rate); alternate steps lean left and right.
const FOOTSTEP = {
  volume: 0.02,
  thump: 0.055,   // low heel thump under the crunch
  pan: 0.25,      // stereo lean of each foot
  variants: 8,
  length: 0.2,   // s per crunch buffer
  highCut: 2600,  // Hz, low-pass: tames the crackle
  body: 6,        // dB low shelf at 250 Hz
};

// Sand: a light "shhh", smooth band-passed hiss with a few soft grains.
const SAND_STEP = {
  volume: 0.01,
  length: 0.26,   // s
  low: 1200,      // Hz, high-pass
  high: 4000,     // Hz, low-pass
  thump: 0.4,     // heel thump relative to the dirt step's
};

// Rock (terracotta faces and cliff rock masses): a hard "toc", short resonant knock with little grit.
const ROCK_STEP = {
  volume: 0.05,
  tocHz: 700,     // knock pitch (±15% per step)
  tocQ: 1,        // resonance: higher rings more, sounds harder
  tocDecay: 0.05, // s
  grit: 0.02,     // dirt crunch underneath, relative to the knock
  thump: 0.5,     // heel thump relative to the dirt step's
};

// Shallow water: a splash, a short high hiss and many tiny high resonances, kept above ~2.5 kHz
// (lower ones read as vowels), optionally mixed with the sand hiss (SAND_STEP). Louder when deeper.
const WATER_STEP = {
  volume: 0.08,
  sand: 1,          // share of the sand step mixed in (0 = none, 1 = as on the beach)
  splashTime: 0.06, // s, splash fall (time constant); droplets thin out over ~3x this
  hiss: 0.1,        // the short noise hit, relative to the droplets
  drops:20,       // tiny resonances per splash
  dropPitch: [2500, 5000], // Hz
  dropRing: [0.001, 0.004], // s each one rings
  deep: 0.6,        // extra volume at wading depth (0 = same as ankle-deep)
};

let _footstepLast = 0, _footstepCount = 0;

// Crackle grains (3-9 ms Hann-windowed bursts of smoothed noise) scattered with a density that follows a heel bump
// and a randomly placed toe bump, over a soft noise bed.
function buildFootstepCrunch(ctx) {
  const sr = ctx.sampleRate, n = Math.floor(sr * FOOTSTEP.length);
  const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  const toeAt = 0.13 + 0.1 * Math.random(), toe = 0.4 + 0.5 * Math.random();
  const shape = s => {
    const heel = s < 0.025 ? s / 0.025 : Math.exp(-(s - 0.025) / 0.05);
    const roll = toe * Math.exp(-(((s - toeAt) / 0.045) ** 2));
    const tail = 0.15 * Math.max(0, 1 - s / FOOTSTEP.length);
    return heel + roll + tail;
  };
  const grains = 110 + Math.floor(Math.random() * 70);
  for (let g = 0; g < grains; g++) {
    let s;
    do s = Math.random() * FOOTSTEP.length; while (Math.random() * 1.6 > shape(s)); // rejection sampling
    const at = Math.floor(s * sr), len = Math.floor(sr * (0.003 + 0.006 * Math.random()));
    const amp = (0.3 + 0.7 * Math.random() ** 2) * (Math.random() < 0.5 ? -1 : 1);
    // Hann window and one-pole smoothed noise: no hard edges, so no 8-bit clicks.
    let lp = 0;
    for (let i = 0; i < len && at + i < n; i++) {
      lp += 0.35 * ((Math.random() * 2 - 1) - lp);
      d[at + i] += amp * 2 * lp * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / len));
    }
  }
  let peak = 0, bed = 0;
  for (let i = 0; i < n; i++) {
    bed += 0.3 * ((Math.random() * 2 - 1) - bed);
    d[i] += 0.6 * shape(i / sr) * bed;
    peak = Math.max(peak, Math.abs(d[i]));
  }
  // Each step fades out over its last ~200 ms (squared: quiet tail, no lone grains standing out).
  const fadeIn = Math.floor(sr * 0.004), fadeOut = Math.floor(sr * 0.2);
  for (let i = 0; i < n; i++) d[i] = d[i] / peak * Math.min(1, i / fadeIn, ((n - i) / fadeOut) ** 2);
  return buf;
}

function buildFootstepSand(ctx) {
  const sr = ctx.sampleRate, n = Math.floor(sr * SAND_STEP.length);
  const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  const swish = 0.6 + 0.4 * Math.random();
  let hiss = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    const s = i / sr;
    const env = (s < 0.03 ? s / 0.03 : Math.exp(-(s - 0.03) / (0.07 * swish))) * (1 - i / n);
    hiss += 0.6 * ((Math.random() * 2 - 1) - hiss);
    d[i] = env * hiss;
  }
  for (let g = 0; g < 25; g++) {
    const at = Math.floor(Math.random() * n * 0.5), len = Math.floor(sr * (0.004 + 0.006 * Math.random()));
    const amp = 0.3 * Math.random();
    for (let i = 0; i < len && at + i < n; i++) d[at + i] += amp * (Math.random() * 2 - 1) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / len));
  }
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < n; i++) d[i] /= peak;
  return buf;
}

// 'sand', 'rock' or 'ground' under (x, z), from the hue of the drawn terrain face (faces vary in
// brightness, so only the normalised colour is compared). Cliff rock masses above the face count as rock.
let _stepHues = null;
const _stepHue = new THREE.Vector3();
function footSurface(x, z) {
  const isl = islandAt(x, z);
  if (!isl || !isl.terrainCol) return 'ground';
  const t = surfaceTri(isl, x, z);
  if (t < 0) return 'ground';
  if (rockTop(isl, x, z) > surfaceAt.y + 0.05) return 'rock';
  if (!_stepHues) {
    const hue = c => new THREE.Vector3(c.r, c.g, c.b).normalize();
    const C = ISLAND_COLORS;
    _stepHues = { sand: [hue(C.sand), hue(C.sandWet)], rock: [hue(C.rock), hue(C.rockDark)] };
  }
  const c = isl.terrainCol;
  _stepHue.set(c[t], c[t + 1], c[t + 2]).normalize();
  for (const k of ['sand', 'rock']) if (_stepHues[k].some(h => h.distanceTo(_stepHue) < 0.04)) return k;
  return 'ground';
}

function playRockStep(side) {
  const ctx = audio.ctx, t = ctx.currentTime;
  if (!audio.stepCrunch) audio.stepCrunch = Array.from({ length: FOOTSTEP.variants }, () => buildFootstepCrunch(ctx));
  if (!audio.stepClick) {
    const len = Math.floor(ctx.sampleRate * 0.006), buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / len));
    audio.stepClick = buf;
  }
  const out = ctx.createGain();
  out.gain.value = ROCK_STEP.volume * (0.8 + 0.4 * Math.random());
  const pan = ctx.createStereoPanner();
  pan.pan.value = side * FOOTSTEP.pan;
  out.connect(pan).connect(audio.out);
  // Knock: a short noise click ringing a resonant band-pass.
  const click = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), env = ctx.createGain();
  click.buffer = audio.stepClick;
  bp.type = 'bandpass';
  bp.frequency.value = ROCK_STEP.tocHz * (0.85 + 0.3 * Math.random());
  bp.Q.value = ROCK_STEP.tocQ;
  env.gain.setValueAtTime(ROCK_STEP.tocQ, t); // band-pass loses level as Q rises
  env.gain.exponentialRampToValueAtTime(0.001, t + ROCK_STEP.tocDecay);
  click.connect(bp).connect(env).connect(out);
  click.start(t);
  // Grit: the dirt crunch, quieter and brighter.
  const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = audio.stepCrunch[Math.floor(Math.random() * FOOTSTEP.variants)];
  src.playbackRate.value = 1.2 + 0.2 * Math.random();
  hp.type = 'highpass';
  hp.frequency.value = 900;
  g.gain.value = ROCK_STEP.grit;
  src.connect(hp).connect(g).connect(out);
  src.start(t);
  stepThump(t, out, FOOTSTEP.thump * ROCK_STEP.thump / ROCK_STEP.volume);
}

function playSandStep(side, share = 1) {
  const ctx = audio.ctx, t = ctx.currentTime;
  if (!audio.stepSand) audio.stepSand = Array.from({ length: FOOTSTEP.variants }, () => buildFootstepSand(ctx));
  const out = ctx.createGain();
  out.gain.value = SAND_STEP.volume * share * (0.75 + 0.5 * Math.random());
  const pan = ctx.createStereoPanner();
  pan.pan.value = side * FOOTSTEP.pan;
  out.connect(pan).connect(audio.out);
  const src = ctx.createBufferSource();
  src.buffer = audio.stepSand[Math.floor(Math.random() * FOOTSTEP.variants)];
  src.playbackRate.value = 0.9 + 0.2 * Math.random();
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = SAND_STEP.low;
  lp.type = 'lowpass';
  lp.frequency.value = SAND_STEP.high * (0.85 + 0.3 * Math.random());
  src.connect(hp).connect(lp).connect(out);
  src.start(t);
  stepThump(t, out, FOOTSTEP.thump * SAND_STEP.thump / SAND_STEP.volume);
}

function stepThump(t, out, level) {
  const ctx = audio.ctx, o = ctx.createOscillator(), og = ctx.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(65, t + 0.1);
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(level, t + 0.01);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(og).connect(out);
  o.start(t);
  o.stop(t + 0.14);
}

function buildFootstepSplash(ctx) {
  const sr = ctx.sampleRate, W = WATER_STEP, n = Math.floor(sr * W.splashTime * 5);
  const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  for (let k = 0; k < W.drops; k++) {
    const at = Math.floor(sr * Math.min(W.splashTime * 4, -W.splashTime * Math.log(1 - 0.98 * Math.random())));
    const f = W.dropPitch[0] * (W.dropPitch[1] / W.dropPitch[0]) ** Math.random();
    const ring = W.dropRing[0] + (W.dropRing[1] - W.dropRing[0]) * Math.random();
    const r = Math.exp(-1 / (ring * sr)), c = 2 * r * Math.cos(2 * Math.PI * f / sr);
    const level = (0.2 + 0.8 * Math.random() ** 2) * (1 - r) * Math.exp(-at / (sr * W.splashTime * 2));
    const len = Math.min(n - at, Math.floor(ring * sr * 5));
    let y1 = 0, y2 = 0;
    for (let i = 0; i < len; i++) {
      const y = c * y1 - r * r * y2 + (i < 3 ? Math.random() * 2 - 1 : 0);
      y2 = y1; y1 = y;
      d[at + i] += level * y;
    }
  }
  let peakDrops = 0;
  for (let i = 0; i < n; i++) peakDrops = Math.max(peakDrops, Math.abs(d[i]));
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const s = i / sr, env = s < 0.003 ? s / 0.003 : Math.exp(-(s - 0.003) / (W.splashTime * 0.5));
    d[i] = d[i] / peakDrops + W.hiss * env * (Math.random() * 2 - 1);
    peak = Math.max(peak, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i++) d[i] = d[i] / peak * Math.min(1, (n - i) / (sr * 0.02));
  return buf;
}

function playWaterStep(side, depth) {
  const ctx = audio.ctx, t = ctx.currentTime, W = WATER_STEP;
  if (!audio.stepSplash) audio.stepSplash = Array.from({ length: FOOTSTEP.variants }, () => buildFootstepSplash(ctx));
  const deep = Math.min(1, depth / CONFIG.walk.wadeMax);
  const out = ctx.createGain();
  out.gain.value = W.volume * (1 + W.deep * deep) * (0.7 + 0.6 * Math.random());
  const pan = ctx.createStereoPanner();
  pan.pan.value = side * FOOTSTEP.pan;
  out.connect(pan).connect(audio.out);
  const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter();
  src.buffer = audio.stepSplash[Math.floor(Math.random() * FOOTSTEP.variants)];
  src.playbackRate.value = 0.9 + 0.2 * Math.random();
  hp.type = 'highpass';
  hp.frequency.value = 1500;
  src.connect(hp).connect(out);
  src.start(t);
  if (W.sand > 0) playSandStep(side, W.sand);
}

function playFootstep(wet, side) {
  const ctx = audio.ctx, t = ctx.currentTime;
  if (!audio.stepCrunch) audio.stepCrunch = Array.from({ length: FOOTSTEP.variants }, () => buildFootstepCrunch(ctx));
  const out = ctx.createGain();
  out.gain.value = FOOTSTEP.volume * (0.75 + 0.5 * Math.random());
  const pan = ctx.createStereoPanner();
  pan.pan.value = side * FOOTSTEP.pan;
  out.connect(pan).connect(audio.out);

  const src = ctx.createBufferSource();
  src.buffer = audio.stepCrunch[Math.floor(Math.random() * FOOTSTEP.variants)];
  src.playbackRate.value = 0.88 + 0.24 * Math.random();
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), body = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 120;
  lp.type = 'lowpass';
  lp.frequency.value = FOOTSTEP.highCut * (wet ? 0.7 : 0.85 + 0.3 * Math.random()); // shallow water: duller
  lp.Q.value = 0.5;
  body.type = 'lowshelf';
  body.frequency.value = 250;
  body.gain.value = FOOTSTEP.body;
  src.connect(hp).connect(lp).connect(body).connect(out);
  src.start(t);

  stepThump(t, out, FOOTSTEP.thump / FOOTSTEP.volume);
}

function updateFootsteps() {
  const n = Math.floor(player.step);
  if (!player.onFoot || player.swimming || player.vy !== 0) { _footstepLast = n; return; }
  if (n === _footstepLast) return;
  _footstepLast = n;
  if (!audio || audio.ctx.state !== 'running') return;
  const side = (_footstepCount++ % 2) * 2 - 1, x = player.pos.x, z = player.pos.z;
  const ground = surfaceHeight(x, z), wet = ground < 0;
  const surface = wet ? 'water' : footSurface(x, z);
  if (wet) playWaterStep(side, -ground);
  else if (surface === 'sand') playSandStep(side);
  else if (surface === 'rock') playRockStep(side);
  else playFootstep(wet, side);
}
