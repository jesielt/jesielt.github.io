// Title screen: language and Continue / New game, over a live view of the world.
// game.js loads the world parts once `titleChoice` resolves; `gameStart` = { save|null, backdrop }.
// A choice is kept in sessionStorage and the page reloads, so the game starts from a fresh page.
let gameStart = null;

// Backdrop: someone standing TITLE_VIEW.inland metres in from a random beach, looking out to sea
// toward the setting sun (sunset at CONFIG.time.sunset).
const TITLE_VIEW = { inland: 30, pitch: 0.04, hours: [17.2, 17.4, 17.6], facing: 0.6 }; // facing: min cos to the sun
const PICK_KEY = 'coconut.pick';

const titleUi = {
  box: document.getElementById('title'),
  name: document.getElementById('titleName'),
  died: document.getElementById('titleDied'),
  cont: document.getElementById('titleContinue'),
  fresh: document.getElementById('titleNew'),
  dev: document.getElementById('titleDev'),
  langs: document.querySelectorAll('#title [data-lang]'),
  save: readSave(),
  confirm: false, // New game clicked once over an existing save
};

function renderTitle() {
  const u = titleUi;
  document.title = u.name.textContent = u.name.dataset.text = GAME_TITLE;
  u.died.textContent = t('died');
  u.cont.textContent = u.save ? `${t('continueGame')} · ${t('day')} ${u.save.time.day}` : '';
  u.fresh.textContent = t(u.box.classList.contains('loading') ? 'loading' : u.confirm ? 'newGameConfirm' : 'newGame');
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
    gameStart = { save: pick.cont ? u.save : null, backdrop: false };
    u.box.classList.add('loading');
    u.cont.hidden = true;
  } else {
    gameStart = { save: null, backdrop: true };
    try {
      u.died.hidden = !sessionStorage.getItem('coconut.died');
      sessionStorage.removeItem('coconut.died');
    } catch (e) { u.died.hidden = true; }
    u.cont.hidden = !u.save;
  }

  const choose = cont => {
    try { sessionStorage.setItem(PICK_KEY, JSON.stringify({ cont })); } catch (e) { /* ignored */ }
    location.reload();
  };
  u.cont.addEventListener('click', () => choose(true));
  const fresh = () => {
    if (u.save && !u.confirm) {
      u.confirm = true;
      return renderTitle();
    }
    clearSave();
    choose(false);
  };
  u.fresh.addEventListener('click', fresh);
  u.langs.forEach(b => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    renderTitle();
  }));
  renderTitle();
  u.box.hidden = false;
  resolve();
});

// Random beach of a landable island facing the sun's azimuth at `hour`: { x, z, yaw } inland of it.
function titleSpot(hour) {
  const pool = [...giants.values(), ...islands.values()].filter(isl => !isl.mini);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const sun = sunDirAt(hour, new THREE.Vector3()), sl = Math.hypot(sun.x, sun.z);
  for (let t = 0; t < 400; t++) {
    const isl = pick(pool), th = Math.random() * TAU;
    if (tabAt(isl.bTab, th) < 0.95 || (Math.cos(th) * sun.x + Math.sin(th) * sun.z) / sl < TITLE_VIEW.facing) continue;
    const r = tabAt(isl.rTab, th) - TITLE_VIEW.inland;
    const x = isl.cx + Math.cos(th) * r, z = isl.cz + Math.sin(th) * r;
    if (islandHeight(isl, x, z) < 0.5) continue;
    return { x, z, yaw: Math.atan2(-Math.cos(th), -Math.sin(th)) }; // forward (-sin yaw, -cos yaw) = outward
  }
  const c = giants.get(COCONUT_KEY);
  return { x: c.cx, z: c.cz + 870, yaw: Math.PI };
}

// Called by startGame: the player stands still at a random beach, without HUD, input or saving.
function startBackdrop() {
  const hour = TITLE_VIEW.hours[Math.floor(Math.random() * TITLE_VIEW.hours.length)];
  const v = titleSpot(hour);
  saver.off = true;
  gameTime.hour = hour;
  jetski.group.visible = false;
  jetski.ridden = false;
  player.onFoot = true;
  player.pos.set(v.x, 0, v.z);
  updateIslands(player.pos, true);
  player.pos.y = surfaceHeight(v.x, v.z);
  look.free = true;
  look.yaw = v.yaw;
  look.pitch = TITLE_VIEW.pitch;
  player.head.add(camera);
  setModal('title');
  document.body.classList.add('backdrop');
  titleUi.box.classList.add('live');
}
