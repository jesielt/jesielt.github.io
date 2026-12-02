// Title screen: language, Continue / New game and the world seed, over a live view of a fixed world.
// game.js loads the world parts once `titleChoice` resolves; `gameStart` = { seed, save|null, backdrop }.
// A choice is kept in sessionStorage and the page reloads, so the chosen world is built from scratch.
let gameStart = null;

// Backdrop view; img/title.jpg is the same view, shown while it loads.
const TITLE_VIEW = { seed: 12345, x: 3005.26, z: -3428.16, yaw: -0.392, pitch: 0.06, hour: 16.8 };
const PICK_KEY = 'coconut.pick';

const titleUi = {
  box: document.getElementById('title'),
  name: document.getElementById('titleName'),
  died: document.getElementById('titleDied'),
  cont: document.getElementById('titleContinue'),
  fresh: document.getElementById('titleNew'),
  seedLabel: document.getElementById('titleSeedLabel'),
  seed: document.getElementById('titleSeed'),
  dev: document.getElementById('titleDev'),
  langs: document.querySelectorAll('#title [data-lang]'),
  save: readSave(),
  confirm: false, // New game clicked once over an existing save
};

const randomSeed = () => (Math.random() * 0x100000000) >>> 0;

// Digits below 2^32 are the seed itself; any other text is hashed (FNV-1a).
function parseSeed(text) {
  const s = text.trim();
  if (!s) return randomSeed();
  if (/^\d{1,10}$/.test(s) && +s < 0x100000000) return +s;
  let h = 0x811c9dc5;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193);
  return h >>> 0;
}

function renderTitle() {
  const u = titleUi;
  document.title = u.name.textContent = GAME_TITLE;
  u.died.textContent = t('died');
  u.cont.textContent = u.save ? `${t('continueGame')} · ${t('day')} ${u.save.time.day}` : '';
  u.fresh.textContent = t(u.box.classList.contains('loading') ? 'loading' : u.confirm ? 'newGameConfirm' : 'newGame');
  u.seedLabel.textContent = t('seed');
  u.seed.title = t('seedHint');
  u.dev.textContent = t('devBy');
  document.getElementById('titleVersion').textContent = 'v' + VERSION;
  u.langs.forEach(b => b.classList.toggle('on', b.dataset.lang === LANG));
  document.getElementById('touchText').textContent = t('touchSoon');
}

function takePick() {
  try {
    const p = JSON.parse(sessionStorage.getItem(PICK_KEY));
    sessionStorage.removeItem(PICK_KEY);
    return p;
  } catch (e) {
    return null;
  }
}

const titleChoice = new Promise(resolve => {
  const u = titleUi;
  if (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0) {
    document.body.classList.add('touch');
    renderTitle();
    return; // touch screens only get the notice
  }
  const pick = takePick();
  if (pick && (!pick.cont || u.save)) {
    gameStart = { seed: pick.seed, save: pick.cont ? u.save : null, backdrop: false };
    u.box.classList.add('loading');
    u.cont.hidden = true;
  } else {
    gameStart = { seed: TITLE_VIEW.seed, save: null, backdrop: true };
    try {
      u.died.hidden = !sessionStorage.getItem('coconut.died');
      sessionStorage.removeItem('coconut.died');
    } catch (e) { u.died.hidden = true; }
    u.cont.hidden = !u.save;
    u.seed.value = randomSeed();
  }

  const choose = (seed, cont) => {
    try { sessionStorage.setItem(PICK_KEY, JSON.stringify({ seed, cont })); } catch (e) { /* ignored */ }
    location.reload();
  };
  u.cont.addEventListener('click', () => choose(u.save.seed, true));
  const fresh = () => {
    if (u.save && !u.confirm) {
      u.confirm = true;
      return renderTitle();
    }
    clearSave();
    choose(parseSeed(u.seed.value), false);
  };
  u.fresh.addEventListener('click', fresh);
  u.seed.addEventListener('keydown', e => { if (e.key === 'Enter') fresh(); });
  u.langs.forEach(b => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    renderTitle();
  }));
  renderTitle();
  u.box.hidden = false;
  resolve();
});

// Called by startGame: the player stands still at TITLE_VIEW, without HUD, input or saving.
function startBackdrop() {
  const v = TITLE_VIEW;
  saver.off = true;
  gameTime.hour = v.hour;
  jetski.group.visible = false;
  jetski.ridden = false;
  player.onFoot = true;
  player.pos.set(v.x, 0, v.z);
  updateIslands(player.pos, true);
  player.pos.y = surfaceHeight(v.x, v.z);
  look.free = true;
  look.yaw = v.yaw;
  look.pitch = v.pitch;
  player.head.add(camera);
  setModal('title');
  document.body.classList.add('backdrop');
  titleUi.box.classList.add('live');
}
