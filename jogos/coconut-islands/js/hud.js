const hud = {
  start: document.getElementById('start'),
  help: document.getElementById('help'),
  helpList: document.getElementById('helpList'),
  helpButton: document.getElementById('helpButton'),
  spice: document.getElementById('spiceButton'),
  speed: document.getElementById('speedNum'),
  mute: document.getElementById('muteIcon'),
  speedBox: document.querySelector('.speed'),
  prompt: document.getElementById('prompt'),
};

document.title = GAME_TITLE;
document.documentElement.lang = LANG === 'pt' ? 'pt-BR' : 'en';
document.getElementById('version').textContent = 'v' + VERSION;
hud.start.querySelector('span').textContent = t('clickToStart');
document.getElementById('touchText').textContent = t('touchSoon');
document.getElementById('helpTitle').textContent = t('help');
if (TOUCH) document.body.classList.add('touch');

// [keys, description key]; a string is a group heading.
const HELP_ROWS = [
  'onJetski',
  [['W', '↑'], 'accelerate'],
  [['S', '↓'], 'brake'],
  [['A', 'D', '←', '→'], 'steer'],
  [['Shift'], 'dash'],
  [['E'], 'jumpOff'],
  [[], 'landHint'],
  'onFoot',
  [['W', 'A', 'S', 'D'], 'walk'],
  [['Shift'], 'run'],
  [[t('space')], 'jump'],
  [['E'], 'board'],
  [['B'], 'plantFlag'],
  'swimming',
  [['W', 'A', 'S', 'D'], 'swim'],
  [['Shift'], 'dive'],
  [[t('space')], 'surface'],
  [['E'], 'board'],
  [[], 'airHint'],
  'general',
  [[t('mouse')], 'look'],
  [[t('click')], 'lockMouse'],
  [['Esc'], 'releaseMouse'],
  [['Tab'], 'openMap'],
  [['M'], 'sound'],
  [['G'], 'spice'],
  [['T'], 'fastTime'],
  [['N'], 'skipHour'],
  [['F'], 'toggleHelp'],
];
hud.helpList.innerHTML = HELP_ROWS.map(row => typeof row === 'string'
  ? `<dt class="group">${t(row)}</dt>`
  : `<dt>${row[0].map(k => `<kbd>${k}</kbd>`).join('')}</dt><dd>${t(row[1])}</dd>`).join('');

function toggleHelp() {
  hud.help.hidden = !hud.help.hidden;
  hud.helpButton.classList.toggle('on', !hud.help.hidden);
}
keyActions.KeyF = toggleHelp;
hud.helpButton.addEventListener('click', toggleHelp);

function refreshSpiceButton() {
  hud.spice.classList.toggle('on', jetski.turbo);
}
hud.spice.addEventListener('click', toggleSpice);

function refreshMuteIcon() {
  hud.mute.classList.toggle('muted', muted);
}
refreshMuteIcon();
hud.mute.addEventListener('click', toggleMute);

function refreshStartPrompt() {
  hud.start.hidden = mouseLocked() || TOUCH || !!ui.modal;
}
document.addEventListener('pointerlockchange', refreshStartPrompt);
refreshStartPrompt();

let shownSpeed = -1, shownPrompt = null;
function updateHud() {
  hud.speedBox.hidden = player.onFoot;
  const prompt = ui.modal ? null
    : player.onFoot ? (nearJetski() ? 'boardPrompt' : canPlantFlag() ? 'plantFlagPrompt' : null)
    : (canJumpOff() ? 'jumpOffPrompt' : null);
  hud.prompt.hidden = !prompt;
  if (prompt && prompt !== shownPrompt) hud.prompt.innerHTML = `<kbd>${prompt === 'plantFlagPrompt' ? 'B' : 'E'}</kbd> ${t(prompt)}`;
  shownPrompt = prompt;
  const kmh = Math.round(Math.abs(jetski.speed) * 3.6);
  if (kmh !== shownSpeed) {
    shownSpeed = kmh;
    hud.speed.textContent = kmh;
  }
}
