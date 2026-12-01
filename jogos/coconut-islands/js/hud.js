const hud = {
  start: document.getElementById('start'),
  help: document.getElementById('help'),
  helpList: document.getElementById('helpList'),
  helpButton: document.getElementById('helpButton'),
  speed: document.getElementById('speedNum'),
  mute: document.getElementById('muteIcon'),
};

document.title = GAME_TITLE;
document.documentElement.lang = LANG === 'pt' ? 'pt-BR' : 'en';
document.getElementById('version').textContent = 'v' + VERSION;
hud.start.querySelector('span').textContent = t('clickToStart');
document.getElementById('touchText').textContent = t('touchSoon');
document.getElementById('helpTitle').textContent = t('help');
if (TOUCH) document.body.classList.add('touch');

// [keys, description key]
const HELP_ROWS = [
  [['W', '↑'], 'accelerate'],
  [['S', '↓'], 'brake'],
  [['A', 'D', '←', '→'], 'steer'],
  [['Shift'], 'dash'],
  [[t('mouse')], 'look'],
  [[t('click')], 'lockMouse'],
  [['Esc'], 'releaseMouse'],
  [['M'], 'sound'],
  [['F'], 'toggleHelp'],
];
hud.helpList.innerHTML = HELP_ROWS.map(([keys, desc]) =>
  `<dt>${keys.map(k => `<kbd>${k}</kbd>`).join('')}</dt><dd>${t(desc)}</dd>`).join('');

function toggleHelp() {
  hud.help.hidden = !hud.help.hidden;
  hud.helpButton.classList.toggle('on', !hud.help.hidden);
}
keyActions.KeyF = toggleHelp;
hud.helpButton.addEventListener('click', toggleHelp);

function refreshMuteIcon() {
  hud.mute.classList.toggle('muted', muted);
}
refreshMuteIcon();
hud.mute.addEventListener('click', toggleMute);

function refreshStartPrompt() {
  hud.start.hidden = mouseLocked() || TOUCH;
}
document.addEventListener('pointerlockchange', refreshStartPrompt);
refreshStartPrompt();

let shownSpeed = -1;
function updateHud() {
  const kmh = Math.round(Math.abs(jetski.speed) * 3.6);
  if (kmh !== shownSpeed) {
    shownSpeed = kmh;
    hud.speed.textContent = kmh;
  }
}
