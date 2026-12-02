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
    space: 'Espaço',
    onJetski: 'No jet ski',
    onFoot: 'A pé',
    general: 'Geral',
    walk: 'Andar',
    run: 'Correr (segurar)',
    jump: 'Pular',
    board: 'Subir no jet ski (perto dele)',
    landHint: 'Pare numa praia para descer',
    boardPrompt: 'Subir no jet ski',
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
    space: 'Space',
    onJetski: 'On the jet ski',
    onFoot: 'On foot',
    general: 'General',
    walk: 'Walk',
    run: 'Run (hold)',
    jump: 'Jump',
    board: 'Board the jet ski (when close)',
    landHint: 'Stop on a beach to land',
    boardPrompt: 'Board the jet ski',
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
