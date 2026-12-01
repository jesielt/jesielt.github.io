const STRINGS = {
  pt: {
    clickToStart: 'Clique para começar',
    touchSoon: 'Em implementação. Jogue no computador.',
    help: 'Comandos',
    accelerate: 'Acelerar',
    brake: 'Frear / ré',
    steer: 'Virar',
    dash: 'Dash (segurar)',
    look: 'Olhar em volta',
    lockMouse: 'Começar (prende o mouse)',
    releaseMouse: 'Soltar o mouse',
    sound: 'Som liga / desliga',
    toggleHelp: 'Mostrar / esconder comandos',
    mouse: 'Mouse',
    click: 'Clique',
  },
  en: {
    clickToStart: 'Click to start',
    touchSoon: 'In development. Play on a computer.',
    help: 'Controls',
    accelerate: 'Accelerate',
    brake: 'Brake / reverse',
    steer: 'Steer',
    dash: 'Dash (hold)',
    look: 'Look around',
    lockMouse: 'Start (locks the mouse)',
    releaseMouse: 'Release the mouse',
    sound: 'Sound on / off',
    toggleHelp: 'Show / hide controls',
    mouse: 'Mouse',
    click: 'Click',
  },
};

// Chosen on the title screen later; until then, saved choice or browser language.
let LANG = (() => {
  try { const s = localStorage.getItem('coconut.lang'); if (s in STRINGS) return s; } catch (e) { /* ignored */ }
  return /^pt/i.test(navigator.language) ? 'pt' : 'en';
})();

function t(key) {
  return STRINGS[LANG][key] ?? STRINGS.en[key] ?? key;
}
