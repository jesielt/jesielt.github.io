const BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  dash: ['ShiftLeft', 'ShiftRight'],
};
const keysDown = new Set();
const keyActions = {}; // code -> handler, filled by later parts

// Open modal (cutscene, naming box, map): no movement or look; `onKey` gets the key presses.
const ui = { modal: null, onKey: null };

function setModal(name, onKey = null) {
  ui.modal = name;
  document.body.dataset.modal = name || '';
  ui.onKey = onKey;
  keysDown.clear();
  refreshStartPrompt();
}

function lockMouse() {
  if (mouseLocked() || TOUCH) return;
  const req = canvas.requestPointerLock();
  if (req && req.catch) req.catch(() => {}); // refused without a user gesture: the start prompt stays
}

function held(action) {
  return !ui.modal && BINDINGS[action].some(code => keysDown.has(code));
}

window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.code === 'Tab') e.preventDefault();
  // A letter that opens a text box must not type itself into it.
  if (e.code.startsWith('Key') && !e.ctrlKey && !e.metaKey && (ui.modal || keyActions[e.code])) e.preventDefault();
  if (ui.modal) {
    if (ui.onKey && !e.repeat) ui.onKey(e.code);
    return;
  }
  if (!e.repeat && keyActions[e.code]) keyActions[e.code]();
  keysDown.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', e => keysDown.delete(e.code));
window.addEventListener('blur', () => keysDown.clear());

// Head orientation: relative to the vehicle when riding, absolute on foot (`free`).
const look = { yaw: 0, pitch: 0, idle: 0, free: false };

function mouseLocked() {
  return document.pointerLockElement === canvas;
}
canvas.addEventListener('click', () => {
  if (!ui.modal) lockMouse();
});
document.addEventListener('mousemove', e => {
  if (!mouseLocked() || ui.modal) return;
  look.yaw -= e.movementX * CONFIG.lookSensitivity;
  look.pitch -= e.movementY * CONFIG.lookSensitivity;
  const pitchMax = look.free ? CONFIG.walk.pitchMax : CONFIG.lookPitchMax;
  if (!look.free) look.yaw = Math.max(-CONFIG.lookYawMax, Math.min(CONFIG.lookYawMax, look.yaw));
  look.pitch = Math.max(-pitchMax, Math.min(pitchMax, look.pitch));
  look.idle = 0;
});

// Eases the head back to centre after a pause in mouse input while the vehicle moves.
function updateLook(dt, moving) {
  look.idle += dt;
  if (moving && look.idle > CONFIG.lookRecenter) {
    look.yaw = smoothTo(look.yaw, 0, 1.5, dt);
    look.pitch = smoothTo(look.pitch, 0, 1.5, dt);
  }
}
