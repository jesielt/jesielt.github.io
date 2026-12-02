// Sleep in the tent, blinks from midnight without sleep, fainting and death. Fades through a black screen.
const REST = {
  blinkEvery: 60,                  // real s between blinks after midnight
  blinkHold: [0.4, 0.9, 1.6, 2.6], // s of black per blink; the next one faints
  close: 0.25, open: 0.6,          // s, blink lids
  fadeOut: 1.5, hold: 2, fadeIn: 2, // s, sleep and faint
  wakeHour: 7,                     // h
  lateHours: 3,                    // game h slept when it starts after wakeHour
  deadHold: 5,                     // s on the death screen
};
Object.assign(vitals, { tired: false, blinks: 0, nextBlink: 0 }); // saved state
const rest = {
  el: document.getElementById('blackout'),
  text: document.getElementById('blackoutText'),
  day: gameTime.day, // day seen last frame; a change means midnight passed
  phase: null,       // 'sleep' | 'faint' | 'dead'
  t: 0,
  blink: null,       // { t, hold }
  shown: -1,
};

const canSleep = () => !ui.modal && insideTent() && (!isDaytime(gameTime.hour) || vitals.tired);

function trySleep() {
  if (!insideTent()) return;
  if (!canSleep()) return showNotice(t('sleepOnlyNight'));
  startRest('sleep');
}
keyActions.KeyZ = trySleep;

function startRest(phase) {
  rest.phase = phase;
  rest.t = 0;
  rest.blink = null;
  setModal('rest');
}

// Clock to the next morning: wakeHour, or lateHours on when already past it in daytime.
function passNight() {
  const h = gameTime.hour;
  advanceClock(isDaytime(h) && h >= REST.wakeHour ? REST.lateHours : (REST.wakeHour - h + 24) % 24);
  rest.day = gameTime.day;
  vitals.tired = false;
  vitals.blinks = 0;
}

// Nearest landable island with a beach, from the current position.
function faintAshore() {
  const p = player.onFoot ? player.pos : jetski.group.position;
  const list = [];
  for (const map of [giants, islands]) {
    for (const isl of map.values()) if (isl && !isl.mini) list.push(isl);
  }
  list.sort((a, b) => Math.hypot(a.cx - p.x, a.cz - p.z) - a.maxR - (Math.hypot(b.cx - p.x, b.cz - p.z) - b.maxR));
  const x = p.x, z = p.z;
  for (const isl of list) if (landOnBeach(isl, x, z)) return;
}

// Runs once the screen is fully black.
function restInDark() {
  if (rest.phase === 'sleep') {
    passNight();
    addHealth(VITALS.sleep);
  } else if (rest.phase === 'faint') {
    passNight();
    vitals.health = Math.floor(vitals.health / 2);
    faintAshore();
    if (vitals.health <= 0) {
      rest.phase = 'dead';
      rest.t = 0;
      rest.text.textContent = t('deathText');
    }
  }
}

function restOpacity(dt) {
  if (rest.phase === 'dead') {
    rest.t += dt;
    if (rest.t > REST.deadHold) newGame();
    return 1;
  }
  if (rest.phase) {
    const t0 = rest.t, R = REST;
    rest.t += dt;
    if (t0 < R.fadeOut && rest.t >= R.fadeOut) restInDark();
    if (rest.phase === 'dead') return 1;
    if (rest.t >= R.fadeOut + R.hold + R.fadeIn) {
      const slept = rest.phase === 'sleep';
      rest.phase = null;
      setModal(null);
      showNotice(slept ? t('slept') : t('fainted'));
      return 0;
    }
    if (rest.t < R.fadeOut) return rest.t / R.fadeOut;
    if (rest.t < R.fadeOut + R.hold) return 1;
    return 1 - (rest.t - R.fadeOut - R.hold) / R.fadeIn;
  }
  const b = rest.blink;
  if (!b) return 0;
  b.t += dt;
  const { close, open } = REST;
  if (b.t >= close + b.hold + open) { rest.blink = null; return 0; }
  return b.t < close ? b.t / close : b.t < close + b.hold ? 1 : 1 - (b.t - close - b.hold) / open;
}

function updateRest(dt) {
  if (gameTime.day !== rest.day) {
    rest.day = gameTime.day;
    if (!vitals.tired && !rest.phase) {
      vitals.tired = true;
      vitals.blinks = 0;
      vitals.nextBlink = REST.blinkEvery;
      showNotice(t('tiredNotice'));
    }
  }
  if (vitals.tired && !ui.modal && !rest.blink) {
    vitals.nextBlink -= dt;
    if (vitals.nextBlink <= 0) {
      vitals.nextBlink = REST.blinkEvery;
      const hold = REST.blinkHold[vitals.blinks++];
      if (hold === undefined) startRest('faint');
      else rest.blink = { t: 0, hold };
    }
  }
  const o = Math.round(Math.max(0, Math.min(1, restOpacity(dt))) * 100) / 100;
  if (o !== rest.shown) rest.el.style.opacity = rest.shown = o;
  rest.text.hidden = rest.phase !== 'dead';
}

// Debug: clock to 23:59, one minute before the blinks start counting.
keyActions.KeyK = () => advanceClock((24 - 1 / 60 - gameTime.hour + 24) % 24);
