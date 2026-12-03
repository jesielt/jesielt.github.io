// Pause menu (Esc): sound and graphics options, saved in localStorage. The world stops while it is open.
const OPTIONS_KEY = 'coconut.options';
const SHADOW_SIZES = { high: 2048, low: 1024, off: 0 };
const gameOptions = { volume: 1, music: 0.7, musicOn: true, shadows: 'high' };
try { Object.assign(gameOptions, JSON.parse(localStorage.getItem(OPTIONS_KEY)) || {}); } catch (e) { /* ignored */ }
if (!(gameOptions.shadows in SHADOW_SIZES)) gameOptions.shadows = 'high';

function saveOptions() {
  try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(gameOptions)); } catch (e) { /* ignored */ }
}

function optionMusicGain() {
  return gameOptions.musicOn ? MUSIC.volume * gameOptions.music : 0;
}

function applySoundOptions() {
  if (!audio) return;
  const t = audio.ctx.currentTime;
  audio.master.gain.setTargetAtTime(gameOptions.volume, t, 0.05);
  if (audio.music) audio.music.gain.gain.setTargetAtTime(optionMusicGain(), t, 0.05);
}

// The old map is disposed so three.js allocates one at the new size.
function applyShadowOptions() {
  const size = SHADOW_SIZES[gameOptions.shadows], s = sunLight.shadow;
  sunLight.castShadow = size > 0;
  if (!size || s.mapSize.x === size) return;
  s.mapSize.set(size, size);
  if (s.map) { s.map.dispose(); s.map = null; }
}
applyShadowOptions();

const pauseUi = { box: document.createElement('div') };
pauseUi.box.className = 'pause';
pauseUi.box.setAttribute('role', 'dialog');
pauseUi.box.hidden = true;
pauseUi.box.innerHTML = `
  <h2>${t('pauseTitle')}</h2>
  <section>
    <h3>${t('optSound')}</h3>
    <label class="opt-row"><span>${t('optVolume')}</span><input type="range" min="0" max="100" data-opt="volume"></label>
    <label class="opt-row"><span>${t('optMusic')}</span><input type="range" min="0" max="100" data-opt="music"></label>
    <label class="opt-check"><input type="checkbox" data-opt="musicOn"><span>${t('optMusicOn')}</span></label>
    <label class="opt-check"><input type="checkbox" data-opt="mute"><span>${t('optMute')}</span></label>
  </section>
  <section>
    <h3>${t('optGraphics')}</h3>
    <div class="opt-row"><span>${t('optShadows')}</span><div class="opt-seg">
      ${Object.keys(SHADOW_SIZES).map(q => `<button type="button" data-shadows="${q}">${t('shadow_' + q)}</button>`).join('')}
    </div></div>
  </section>
  <div class="pause-actions">
    <button type="button" class="primary" data-act="resume">${t('resume')}</button>
    <button type="button" data-act="title">${t('backToTitle')}</button>
  </div>`;
document.body.appendChild(pauseUi.box);
const pauseInput = name => pauseUi.box.querySelector(`[data-opt="${name}"]`);

function refreshPauseMenu() {
  pauseInput('volume').value = Math.round(gameOptions.volume * 100);
  pauseInput('music').value = Math.round(gameOptions.music * 100);
  pauseInput('musicOn').checked = gameOptions.musicOn;
  pauseInput('mute').checked = muted;
  pauseUi.box.querySelectorAll('[data-shadows]').forEach(b => b.classList.toggle('on', b.dataset.shadows === gameOptions.shadows));
}

pauseUi.box.addEventListener('input', e => {
  const name = e.target.dataset.opt;
  if (name === 'volume' || name === 'music') gameOptions[name] = e.target.value / 100;
  else if (name === 'musicOn') gameOptions.musicOn = e.target.checked;
  else if (name === 'mute') { if (e.target.checked !== muted) toggleMute(); return; }
  else return;
  applySoundOptions();
  saveOptions();
});
pauseUi.box.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.shadows) {
    gameOptions.shadows = b.dataset.shadows;
    applyShadowOptions();
    saveOptions();
    refreshPauseMenu();
  } else if (b.dataset.act === 'resume') closePauseMenu();
  else if (b.dataset.act === 'title') backToTitle();
});

function openPauseMenu() {
  refreshPauseMenu();
  pauseUi.box.hidden = false;
  setModal('pause', code => { if (code === 'Escape') closePauseMenu(); });
}

function closePauseMenu() {
  pauseUi.box.hidden = true;
  setModal(null);
  lockMouse(); // may be refused right after Esc; the start prompt then asks for a click
}

// Esc releases the pointer lock without a keydown; menus that release it set their modal first.
document.addEventListener('pointerlockchange', () => {
  if (!mouseLocked() && !ui.modal && !TOUCH && document.getElementById('title').hidden) openPauseMenu();
});
