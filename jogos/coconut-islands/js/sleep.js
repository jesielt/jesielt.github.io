// Sleep: Z near the pitched tent at night fades through black to the next morning and restores health.
const REST = {
  fadeOut: 1.5, hold: 2, fadeIn: 2, // s
  wakeHour: 7,                      // h
};
const rest = {
  el: document.getElementById('blackout'),
  t: -1, // s since falling asleep; -1 awake
  shown: -1,
};

const canSleep = () => !ui.modal && nearTent() && !isDaytime(gameTime.hour);

function trySleep() {
  if (!nearTent()) return;
  if (!canSleep()) return showNotice(t('sleepOnlyNight'));
  rest.t = 0;
  setModal('rest');
}
keyActions.KeyZ = trySleep;

function updateRest(dt) {
  let o = 0;
  if (rest.t >= 0) {
    const R = REST, t0 = rest.t;
    rest.t += dt;
    if (t0 < R.fadeOut && rest.t >= R.fadeOut) {
      advanceClock((R.wakeHour - gameTime.hour + 24) % 24);
      addHealth(VITALS.sleep);
      saveSoon();
    }
    if (rest.t >= R.fadeOut + R.hold + R.fadeIn) {
      rest.t = -1;
      setModal(null);
      showNotice(t('slept'));
    } else {
      o = rest.t < R.fadeOut ? rest.t / R.fadeOut : rest.t < R.fadeOut + R.hold ? 1 : 1 - (rest.t - R.fadeOut - R.hold) / R.fadeIn;
    }
  }
  o = Math.round(o * 100) / 100;
  if (o !== rest.shown) rest.el.style.opacity = rest.shown = o;
}
