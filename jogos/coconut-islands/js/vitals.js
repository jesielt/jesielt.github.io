// Health in whole percent, its bar under the clock, and death. `vitals` is plain data, ready for the save.
const VITALS = {
  max: 100,
  drink: 5,   // % per coconut
  sleep: 10,  // % per night in the tent
  low: 25,    // % at or below which the bar turns red
};
const vitals = { health: VITALS.max };
const healthHud = { bar: document.getElementById('health'), level: document.getElementById('healthLevel'), shown: -1 };
healthHud.bar.title = t('health');

function addHealth(pct) {
  vitals.health = Math.max(0, Math.min(VITALS.max, Math.round(vitals.health + pct)));
}

function updateHealthHud() {
  if (vitals.health === healthHud.shown) return;
  healthHud.shown = vitals.health;
  healthHud.level.style.width = vitals.health / VITALS.max * 100 + '%';
  healthHud.bar.classList.toggle('low', vitals.health <= VITALS.low);
}

// New game from Day 1. Until the save exists, every state lives in memory, so a reload resets it all.
function newGame() {
  location.reload();
}
