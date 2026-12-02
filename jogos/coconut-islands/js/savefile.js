// Save slot in localStorage. The format carries `v`; older versions go through SAVE_UPGRADES, unknown ones are dropped.
const SAVE_KEY = 'coconut.save';
const SAVE_VERSION = 1;
const SAVE_UPGRADES = {}; // v -> function turning a save of version v into v + 1

function readSave() {
  try {
    let s = JSON.parse(localStorage.getItem(SAVE_KEY));
    while (s && s.v < SAVE_VERSION && SAVE_UPGRADES[s.v]) s = SAVE_UPGRADES[s.v](s);
    return s && s.v === SAVE_VERSION ? s : null;
  } catch (e) {
    return null;
  }
}

function writeSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* full or blocked storage */ }
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignored */ }
}
