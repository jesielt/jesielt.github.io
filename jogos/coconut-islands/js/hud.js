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
// Start prompt without text: a mouse with its left button clicking.
hud.start.querySelector('span').innerHTML = '<svg class="click-mouse" viewBox="0 0 48 60" aria-hidden="true">'
  + '<rect x="12" y="6" width="30" height="48" rx="15" class="body"/>'
  + '<path d="M27 7.5A13.5 13.5 0 0 0 13.5 21V25H27z" class="btn"/>'
  + '<path d="M27 6v19M12 25h30" class="seam"/>'
  + '<path d="M10 8L5 4M8 15H2M11 2L10 0" class="ripple"/></svg>';
hud.start.setAttribute('aria-label', t('clickToStart'));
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
  [['R'], 'renameIsland'],
  [['C'], 'tent'],
  [['Z'], 'sleep'],
  [[t('click')], 'drink'],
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
  [['M'], 'openMap'],
  [['J'], 'openJournal'],
  [['K'], 'openFlagEditor'],
  [['G'], 'spice'],
  [['T'], 'fastTime'],
  [['N'], 'skipHour'],
  [[], 'healthHint'],
  [['F'], 'toggleHelp'],
];
// One section per group, laid out in two columns.
hud.helpList.innerHTML = HELP_ROWS.map(row => typeof row === 'string'
  ? `</dl></section><section><h3>${t(row)}</h3><dl>`
  : `<dt>${row[0].map(k => `<kbd>${k}</kbd>`).join('')}</dt><dd>${t(row[1])}</dd>`).join('').slice('</dl></section>'.length) + '</dl></section>';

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

// Left button lit on a small mouse.
const MOUSE_LEFT = '<svg class="mouse-icon" viewBox="0 0 12 16" aria-hidden="true"><rect x="0.75" y="0.75" width="10.5" height="14.5" rx="5.25" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M6 1.2A4.8 4.8 0 0 0 1.2 6V6.8H6z" fill="currentColor"/><path d="M6 1v5.8M1 6.8h10" stroke="currentColor" stroke-width="1"/></svg>';

// [key, text key] of the action at hand, by priority.
function currentPrompt() {
  if (ui.modal) return null;
  if (!player.onFoot) return canJumpOff() ? ['E', 'jumpOffPrompt'] : null;
  if (nearJetski()) return ['E', 'boardPrompt'];
  if (aimedNut()) return [MOUSE_LEFT, 'drinkPrompt'];
  if (canSleep()) return ['Z', 'sleepPrompt'];
  if (flagPromptShown()) return ['B', 'plantFlagPrompt'];
  if (flagInReach()) return ['R', 'renamePrompt'];
  if (nearTent()) return ['C', 'packTentPrompt'];
  if (!camp.tent && !isDaytime(gameTime.hour) && !player.swimming) return ['C', 'pitchTentPrompt'];
  return null;
}

let shownSpeed = -1, shownPrompt = null;
function updateHud() {
  hud.speedBox.hidden = player.onFoot;
  const prompt = currentPrompt(), id = prompt && prompt[1];
  hud.prompt.hidden = !prompt;
  if (prompt && id !== shownPrompt) hud.prompt.innerHTML = `<kbd>${prompt[0]}</kbd> ${t(id)}`;
  shownPrompt = id;
  const kmh = Math.round(Math.abs(jetski.speed) * 3.6);
  if (kmh !== shownSpeed) {
    shownSpeed = kmh;
    hud.speed.textContent = kmh;
  }
}
