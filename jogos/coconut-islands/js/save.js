// Collects and restores the game state. Autosaves on a timer, shortly after key events and when the page is hidden.
// Death erases the save and returns to the title screen; the help panel has a button back to it that keeps the save.
const SAVE = {
  every: 30, // s between autosaves
  soon: 1,   // s after an event (debounces typing in the journal)
  deathDelay: 2.5, // s from death to the title screen
};
const saver = { left: SAVE.every, off: false };
const round2 = x => Math.round(x * 100) / 100;

function collectSave() {
  const j = jetski.group.position, p = player.pos;
  return {
    v: SAVE_VERSION,
    seed: WORLD_SEED,
    lang: LANG,
    time: { day: gameTime.day, hour: Math.round(gameTime.hour * 1e4) / 1e4 },
    health: vitals.health,
    flagDesign,
    islands: atlas.islands,
    journal: journal.entries,
    fauna: [...faunaSeen],
    camp: { tent: camp.tent, fires: camp.fires },
    jetski: { x: round2(j.x), z: round2(j.z), heading: round2(jetski.heading) },
    player: {
      onFoot: player.onFoot, swimming: player.swimming,
      x: round2(p.x), y: round2(p.y), z: round2(p.z), yaw: round2(look.yaw), pitch: round2(look.pitch),
    },
  };
}

function saveGame() {
  if (!saver.off) writeSave(collectSave());
  saver.left = SAVE.every;
}

function saveSoon() {
  saver.left = Math.min(saver.left, SAVE.soon);
}

function restoreSave(s) {
  gameTime.day = s.time.day;
  gameTime.hour = s.time.hour;
  vitals.health = s.health;
  loadFlagDesigns(s.flagDesign);
  Object.assign(atlas.islands, s.islands);
  for (const e of Object.values(atlas.islands)) {
    const isl = islandById(e.id);
    if (isl) buildRelief(isl, e.id);
    if (e.flag) addFlagMesh(e.flag.x, e.flag.y, e.flag.z, e.flag.d);
  }
  journal.entries.push(...s.journal);
  refreshJournalAlert();
  for (const id of s.fauna || []) faunaSeen.add(id);
  camp.tent = s.camp.tent;
  placeTentMesh();
  for (const f of s.camp.fires) {
    camp.fires.push(f);
    buildFire(f);
  }

  const J = s.jetski, P = s.player;
  jetski.group.position.set(J.x, 0, J.z);
  jetski.heading = J.heading;
  updateIslands(P.onFoot ? new THREE.Vector3(P.x, P.y, P.z) : jetski.group.position, true);
  if (P.onFoot) {
    disembark(J.heading);
    player.pos.set(P.x, P.y, P.z);
    player.swimming = P.swimming;
  }
  look.yaw = P.yaw;
  look.pitch = P.pitch;
}

function startGame() {
  // Plays at once when the browser allows it (e.g. arriving by a click on this site); else on the first click or key.
  startSound();
  if (gameStart.backdrop) return startBackdrop();
  if (gameStart.save) restoreSave(gameStart.save);
  else {
    updateIslands(jetski.group.position, true);
    spawnOnBeach();
  }
  saveGame();
  document.getElementById('title').hidden = true;
  lockMouse();
}

function backToTitle() {
  saveGame();
  saver.off = true;
  location.reload();
}

function die() {
  saver.off = true;
  clearSave();
  try { sessionStorage.setItem('coconut.died', '1'); } catch (e) { /* ignored */ }
  setModal('dead');
  if (document.pointerLockElement) document.exitPointerLock();
  showNotice(t('youDied'));
  setTimeout(() => location.reload(), SAVE.deathDelay * 1000);
}

function updateSave(dt) {
  if (saver.off) return;
  if (vitals.health <= 0) return die();
  saver.left -= dt;
  if (saver.left <= 0) saveGame();
}

addEventListener('pagehide', saveGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });

const helpExit = document.getElementById('helpExit');
helpExit.textContent = t('backToTitle');
helpExit.addEventListener('click', backToTitle);
