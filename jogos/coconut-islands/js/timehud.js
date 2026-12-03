// Day and hour in a corner; sleep reminder after sunset.
const timeHud = {
  box: document.getElementById('clock'),
  notice: document.getElementById('notice'),
  shown: '',
  noticeDay: 0,     // day of the last dusk notice
  noticeLeft: 0,    // s
};
const NOTICE_SECONDS = 9;

keyActions.KeyN = () => advanceClock(1); // debug

function showNotice(text, seconds = NOTICE_SECONDS) {
  timeHud.noticeLeft = seconds;
  timeHud.notice.textContent = text;
  timeHud.notice.classList.add('shown');
}

function updateTimeHud(dt) {
  const h = Math.floor(gameTime.hour), m = Math.floor((gameTime.hour - h) * 60);
  const text = `${t('day')} ${gameTime.day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  if (text !== timeHud.shown) timeHud.box.textContent = timeHud.shown = text;

  const T = CONFIG.time;
  if (timeHud.noticeDay !== gameTime.day && gameTime.hour >= T.sunset && gameTime.hour < T.sunset + 1) {
    timeHud.noticeDay = gameTime.day;
    showNotice(t('duskNotice'));
  }
  if (timeHud.noticeLeft > 0) {
    timeHud.noticeLeft -= dt;
    if (timeHud.noticeLeft <= 0) timeHud.notice.classList.remove('shown');
  }
}
