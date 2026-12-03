// Real-time synthesized audio (no files): engine, foam and surf. Foam ported from Namek (som.js).
// Browsers only allow audio after the first click, key or touch.
const SOUND = {
  foam: 0.52,        // foam hiss volume
  engineIdle: 0.03,
  engineMax: 0.085,
  engineHzIdle: 70,  // firing frequency of the two-stroke
  engineHzMax: 240,
  engineSub: 0.22,   // wide sub-octave layer (two detuned sines, panned apart)
  surf: 0.25,         // surf "schwaaa" on rocky shores at full level
};
// Foam: volume follows spray power; a slow irregular swell (0.5 to 2 Hz) moves volume and
// cutoff together. When foam starts, a short sweep turns the "chu" into "aaa".
const FOAM = {
  cutMin: 700,       // Hz, low-pass cutoff at the swell trough...
  cutMax: 2600,      // ...and at the crest
  sweepFrom: 5500,   // Hz
  sweepTo: 900,
  sweepDur: 0.4,     // s
  swell: 2.8,        // hiss gain at the sweep peak (× normal)
  hiss: 0.35,        // mid layer (muffled pink noise)
  highHiss: 0.14,    // highs above 3.5 kHz
  full: 0.2,         // spray power at which the foam is at full volume
  attack: 30,
  release: 15,
};

let audio = null;
function createAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  // Master output; underwater.js closes the filter to muffle everything.
  const out = ctx.createBiquadFilter();
  out.type = 'lowpass';
  out.frequency.value = 20000;
  const master = ctx.createGain();
  out.connect(master).connect(ctx.destination);
  const fade = (d, n) => { // seamless loop
    const f = Math.floor(ctx.sampleRate * 0.05);
    for (let i = 0; i < f; i++) { const t = i / f; d[n - f + i] = d[n - f + i] * (1 - t) + d[i] * t; }
  };
  // Pink noise (Paul Kellet filter).
  function pink(sec) {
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
    fade(d, n);
    return buf;
  }
  function brown(sec) {
    const n = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    fade(d, n);
    return buf;
  }
  const filter = (type, f, q) => {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    return b;
  };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };

  // Foam in three layers: brown-noise wash and pink-noise hiss, both low-passed, plus
  // the highs of pink noise. Each side has its own noise (decorrelated stereo).
  const foam = gain(0);
  foam.connect(out);
  const lowPass = filter('lowpass', 500, 0.7);
  const wash = gain(0.9);
  lowPass.connect(wash).connect(foam);
  const hissPass = filter('lowpass', 1500, 0.5);
  const hiss = gain(FOAM.hiss);
  hissPass.connect(hiss).connect(foam);
  const highPass = filter('highpass', 3500, 0.5);
  const highHiss = gain(FOAM.highHiss);
  highPass.connect(highHiss).connect(foam);
  for (const side of [-1, 1]) {
    for (const [buf, dest] of [[brown(5 + side * 0.7), lowPass], [pink(4.6 + side * 0.3), hissPass], [pink(3.7 - side * 0.4), highPass]]) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const pan = ctx.createStereoPanner();
      pan.pan.value = side * 0.6;
      src.connect(pan).connect(dest);
      src.start();
    }
  }

  // Engine: buzzy two-stroke. Detuned saws and squares, a resonant exhaust band and a
  // sub-harmonic flutter on the gain; pitch and cutoff follow speed and throttle.
  const engine = gain(0);
  const flutter = gain(1);
  const engineCut = filter('lowpass', 1200, 1.6);
  const rumbleCut = filter('highpass', 40, 0.7);
  const exhaust = filter('bandpass', 900, 3);
  const exhaustGain = gain(0.6);
  rumbleCut.connect(engineCut).connect(flutter).connect(engine).connect(out);
  rumbleCut.connect(exhaust).connect(exhaustGain).connect(flutter);
  const oscs = [[1, 'sawtooth', 0.45], [1.012, 'square', 0.3], [2.005, 'sawtooth', 0.2], [0.5, 'square', 0.12]]
    .map(([ratio, type, level]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.connect(gain(level)).connect(rumbleCut);
      o.start();
      return { o, ratio };
    });
  // Sub-octave sines detuned and panned apart: a broad low end around the rider.
  for (const [ratio, side] of [[0.5, -0.7], [0.504, 0.7]]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    o.connect(gain(SOUND.engineSub)).connect(pan).connect(flutter);
    o.start();
    oscs.push({ o, ratio });
  }
  const lfo = ctx.createOscillator();
  const lfoDepth = gain(0.3);
  lfo.connect(lfoDepth).connect(flutter.gain);
  lfo.start();

  // Surf: mostly brown noise through two low-passes in series (steep roll-off, no radio hiss);
  // the cutoff opens a little as the wave hits.
  const surf = gain(0);
  const surfBand = filter('lowpass', 400, 0.5);
  const surfBand2 = filter('lowpass', 1100, 0.5);
  surfBand.connect(surfBand2).connect(surf).connect(out);
  for (const [buf, level] of [[brown(4.1), 1], [pink(3.3), 0.25]]) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain(level)).connect(surfBand);
    src.start();
  }

  return {
    ctx, out, master, foam, lowPass, wash, hissPass, hiss, highHiss, engine, engineCut, exhaust, lfo, oscs, surf, surfBand,
    f: { next: 0, swell: 0.5, before: 0, sweep: 0, lastSweep: -9, presence: 0 },
  };
}

let muted = false;
try { muted = localStorage.getItem('coconut.muted') === '1'; } catch (e) { /* ignored */ }
function applySound() {
  if (!audio) return;
  const play = !muted && !document.hidden && document.hasFocus();
  if (play && audio.ctx.state !== 'running') audio.ctx.resume();
  if (!play && audio.ctx.state === 'running') audio.ctx.suspend();
}
function startSound() {
  if (!audio) audio = createAudio();
  if (typeof applySoundOptions === 'function') applySoundOptions();
  applySound();
}
function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('coconut.muted', muted ? '1' : '0'); } catch (e) { /* ignored */ }
  applySound();
  if (typeof refreshMuteIcon === 'function') refreshMuteIcon();
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, startSound, { passive: true }));
window.addEventListener('blur', applySound);
window.addEventListener('focus', applySound);
document.addEventListener('visibilitychange', applySound);

function updateEngine(t) {
  const j = CONFIG.jetski;
  const load = jetski.ridden && held('forward') ? 1 : 0;
  const rev = Math.min(1.2, Math.abs(jetski.speed) / j.speedMax * 0.8 + load * 0.25);
  const hz = SOUND.engineHzIdle + (SOUND.engineHzMax - SOUND.engineHzIdle) * rev;
  for (const { o, ratio } of audio.oscs) o.frequency.setTargetAtTime(hz * ratio, t, 0.15);
  audio.lfo.frequency.setTargetAtTime(hz * 0.25, t, 0.15);
  audio.exhaust.frequency.setTargetAtTime(hz * 4, t, 0.15);
  audio.engineCut.frequency.setTargetAtTime(600 + 1200 * rev + 400 * load, t, 0.15);
  // Engine off while parked or once the jet ski coasts to a stop (~0 km/h) with no throttle.
  const running = jetski.ridden && (load > 0 || Math.abs(jetski.speed) > 0.15);
  const on = running ? SOUND.engineIdle + (SOUND.engineMax - SOUND.engineIdle) * Math.min(1, rev) : 0;
  audio.engine.gain.setTargetAtTime(on, t, running ? 0.1 : 0.4);
}

function updateFoam(dt, t) {
  const e = audio.f, power = sprayPower;
  const want = Math.min(1, sprayTarget / FOAM.full);
  e.presence = smoothTo(e.presence, want, want > e.presence ? FOAM.attack : FOAM.release, dt);
  const fast = Math.min(1, Math.max(0, jetski.speed / CONFIG.jetski.speedDash));
  audio.foam.gain.setTargetAtTime(SOUND.foam * e.presence * (0.6 + 0.4 * fast), t, 0.015);
  // Sweep when foam starts (at most once per second).
  if (e.before < 0.03 && power >= 0.03 && t - e.lastSweep > 1) {
    e.lastSweep = t;
    e.sweep = FOAM.sweepDur + 0.05;
    const cut = audio.hissPass.frequency, g = audio.hiss.gain;
    cut.cancelScheduledValues(t); g.cancelScheduledValues(t);
    cut.setValueAtTime(FOAM.sweepFrom, t);
    cut.exponentialRampToValueAtTime(FOAM.sweepTo, t + FOAM.sweepDur);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(FOAM.hiss * FOAM.swell, t + FOAM.sweepDur * 0.4);
    g.linearRampToValueAtTime(FOAM.hiss, t + FOAM.sweepDur);
  }
  e.before = power;
  if (power < 0.01) return;
  e.next -= dt;
  if (e.next <= 0) {
    e.next = 0.5 + Math.random() * 1.5;
    e.swell = Math.random();
  }
  const w = e.swell;
  audio.wash.gain.setTargetAtTime(0.9 * (0.7 + 0.5 * w), t, 0.35);
  audio.highHiss.gain.setTargetAtTime(FOAM.highHiss * (0.6 + 0.6 * w) * (0.6 + 0.4 * fast), t, 0.2);
  audio.lowPass.frequency.setTargetAtTime((300 + 300 * fast) * (0.8 + 0.4 * w), t, 0.35);
  if (e.sweep > 0) { e.sweep -= dt; return; }
  audio.hiss.gain.setTargetAtTime(FOAM.hiss * (0.55 + 0.6 * w), t, 0.35);
  audio.hissPass.frequency.setTargetAtTime(FOAM.cutMin + (FOAM.cutMax - FOAM.cutMin) * (0.4 * fast + 0.6 * w), t, 0.35);
}

function updateSound(dt) {
  if (!audio || audio.ctx.state !== 'running') return;
  const t = audio.ctx.currentTime;
  updateEngine(t);
  updateFoam(dt, t);
  updateSurfSound(t);
}

function updateSurfSound(t) {
  const p = eyePosition();
  const [level, bright] = surfLevel(p.x, p.z, oceanUniforms.time.value);
  audio.surf.gain.setTargetAtTime(level * SOUND.surf, t, 0.06);
  audio.surfBand.frequency.setTargetAtTime(280 + 520 * bright, t, 0.08);
}
