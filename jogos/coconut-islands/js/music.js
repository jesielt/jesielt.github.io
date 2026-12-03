// Generative background music, synthesized: plucked ukulele (Karplus-Strong) on a calypso strum,
// marimba melody on the major pentatonic and a soft bass. Short pieces separated by long silences.
// Day: brisk, all three layers. Night: slower, no ukulele, softer.
const MUSIC = {
  volume: 0.3,
  firstRest: 8,              // s before the first piece
  restMin: 60, restMax: 150, // s of silence between pieces
  bpmDay: 92, bpmNight: 66,
  ukulele: 0.11,             // per string
  marimba: 0.28,
  bass: 0.3,
};
const MUSIC_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MUSIC_PENTA = [0, 2, 4, 7, 9];
const MUSIC_KEYS = [60, 65, 67, 62]; // C, F, G, D
const MUSIC_PROGS = [[0, 3, 4, 3], [0, 5, 3, 4], [0, 4, 5, 3], [1, 4, 0, 0], [0, 3, 0, 4]];
const MUSIC_STRUM = [1, 0, 0.6, -0.7, 0, -0.6, 0.8, -0.6]; // per eighth: >0 down, <0 up, 0 rest

const musicHz = m => 440 * Math.pow(2, (m - 69) / 12);
const musicPick = a => a[Math.floor(Math.random() * a.length)];

// Karplus-Strong string, cached per note. Pre-smoothed noise gives a soft nylon attack.
const pluckCache = new Map();
function pluckBuffer(ctx, midi) {
  if (pluckCache.has(midi)) return pluckCache.get(midi);
  const sr = ctx.sampleRate, n = Math.round(sr / musicHz(midi)), len = Math.floor(sr * 1.6);
  const ring = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) { prev = prev * 0.6 + (Math.random() * 2 - 1) * 0.4; ring[i] = prev; }
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  for (let i = 0, k = 0; i < len; i++) {
    const k2 = (k + 1) % n;
    d[i] = ring[k];
    ring[k] = (ring[k] + ring[k2]) * 0.4985;
    k = k2;
  }
  const f = Math.floor(sr * 0.05);
  for (let i = 0; i < f; i++) d[len - f + i] *= 1 - i / f;
  pluckCache.set(midi, buf);
  return buf;
}

function createMusic(ctx) {
  const gain = ctx.createGain();
  gain.gain.value = optionMusicGain();
  gain.connect(audio.out);
  const bus = pan => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(gain); return p; };
  return { gain, uke: bus(-0.3), mar: bus(0.3), low: bus(0), piece: null, rest: MUSIC.firstRest, next: 0, step: 0 };
}

function musicPluck(m, midi, t, vel) {
  const ctx = audio.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = pluckBuffer(ctx, midi);
  g.gain.value = vel;
  src.connect(g).connect(m.uke);
  src.start(t);
}

// Marimba: fundamental plus the ~4× bar overtone, which dies out first.
function musicMarimba(m, midi, t, vel) {
  const ctx = audio.ctx, f = musicHz(midi);
  [[1, 1, 1.2], [3.93, 0.25, 0.22]].forEach(([ratio, amp, dur]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(m.mar);
    o.start(t); o.stop(t + dur + 0.05);
  });
}

function musicBass(m, midi, t, vel) {
  const ctx = audio.ctx, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = musicHz(midi);
  lp.frequency.value = 600;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9);
  o.connect(lp).connect(g).connect(m.low);
  o.start(t); o.stop(t + 1);
}

// Note of scale degree deg (any integer) in the key whose tonic is root.
function musicDegree(root, deg) {
  const o = Math.floor(deg / 7);
  return root + 12 * o + MUSIC_SCALE[deg - 7 * o];
}

function newMusicPiece() {
  const night = !isDaytime(gameTime.hour);
  const prog = musicPick(MUSIC_PROGS);
  return {
    night,
    root: musicPick(MUSIC_KEYS),
    prog,
    bars: night ? 12 : 16,
    eighth: 30 / (night ? MUSIC.bpmNight : MUSIC.bpmDay),
    motif: null,
    tune: 2, // pentatonic index of the last melody note
  };
}

// Two-bar melody as pentatonic indices (null = rest), a gentle random walk.
function newMusicMotif(p) {
  const motif = [];
  let idx = p.tune;
  for (let s = 0; s < 16; s++) {
    const strong = s % 4 === 0;
    const chance = p.night ? (s % 2 ? 0 : 0.45) : strong ? 0.75 : 0.3;
    if (Math.random() > chance) { motif.push(null); continue; }
    idx = Math.max(0, Math.min(9, idx + musicPick([-2, -1, -1, 1, 1, 2, 0])));
    motif.push(idx);
  }
  p.tune = idx;
  return motif;
}

function playMusicStep(m, p, step, t) {
  const bar = Math.floor(step / 8), s = step % 8, last = bar === p.bars - 1;
  const deg = last ? 0 : p.prog[bar % p.prog.length];
  const chord = [0, 2, 4].map(i => musicDegree(p.root, deg + i));
  const tonic = p.root - 12 * Math.floor((p.root - 55) / 12); // tonic in 55..66
  // Ukulele: chord tones folded into 60..71 plus the root an octave up; the strum rolls in ~12 ms per string.
  if (!p.night && (!last || s === 0)) {
    const dir = last ? 1 : MUSIC_STRUM[s];
    if (dir) {
      const notes = chord.map(n => 60 + ((n - 60) % 12 + 12) % 12).sort((a, b) => a - b);
      notes.push(notes[0] + 12);
      if (dir < 0) notes.reverse();
      const gap = last ? 0.05 : 0.012;
      notes.forEach((n, i) => musicPluck(m, n, t + i * gap, MUSIC.ukulele * Math.abs(dir)));
    }
  }
  // Bass: root on 1, fifth on the "and" of 2, root on 3 (night: root on 1 only).
  if (bar >= (p.night ? 0 : 2)) {
    const r = 36 + ((chord[0] - 36) % 12 + 12) % 12;
    const hit = s === 0 ? r : !p.night && !last && s === 3 ? r + 7 : !p.night && !last && s === 4 ? r : null;
    if (hit !== null) musicBass(m, hit, t, MUSIC.bass * (p.night ? 0.7 : 1));
  }
  // Marimba: enters in bar 4 by day, from the start at night; new motif every four bars, kept or varied.
  if (bar >= (p.night ? 0 : 4) && bar < p.bars - 1) {
    if (step % 32 === 0 || !p.motif) p.motif = p.motif && Math.random() < 0.5 ? p.motif : newMusicMotif(p);
    const idx = p.motif[step % 16];
    if (idx !== null) {
      const base = tonic + (p.night ? 0 : 12);
      const n = base + 12 * Math.floor(idx / 5) + MUSIC_PENTA[idx % 5];
      musicMarimba(m, n, t, MUSIC.marimba * (s % 4 === 0 ? 1 : 0.7) * (p.night ? 0.7 : 1));
    }
  }
  if (last && s === 0) musicMarimba(m, tonic + 12, t, MUSIC.marimba * 0.8);
}

function updateMusic(dt) {
  if (!audio || audio.ctx.state !== 'running') return;
  if (!audio.music) audio.music = createMusic(audio.ctx);
  const m = audio.music, now = audio.ctx.currentTime;
  if (!m.piece) {
    m.rest -= dt;
    if (m.rest > 0) return;
    m.piece = newMusicPiece();
    m.next = now + 0.1;
    m.step = 0;
  }
  const p = m.piece;
  while (m.next < now + 0.25) {
    playMusicStep(m, p, m.step, m.next);
    m.next += p.eighth;
    if (++m.step >= p.bars * 8) {
      m.piece = null;
      m.rest = MUSIC.restMin + Math.random() * (MUSIC.restMax - MUSIC.restMin);
      break;
    }
  }
}
