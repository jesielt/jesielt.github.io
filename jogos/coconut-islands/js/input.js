const BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  dash: ['ShiftLeft', 'ShiftRight'],
};
const keysDown = new Set();
const keyActions = {}; // code -> handler, filled by later parts

function held(action) {
  return BINDINGS[action].some(code => keysDown.has(code));
}

window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (!e.repeat && keyActions[e.code]) keyActions[e.code]();
  keysDown.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', e => keysDown.delete(e.code));
window.addEventListener('blur', () => keysDown.clear());

// Head orientation relative to the vehicle.
const look = { yaw: 0, pitch: 0, idle: 0 };

function mouseLocked() {
  return document.pointerLockElement === canvas;
}
canvas.addEventListener('click', () => {
  if (!mouseLocked() && !TOUCH) canvas.requestPointerLock();
});
document.addEventListener('mousemove', e => {
  if (!mouseLocked()) return;
  look.yaw -= e.movementX * CONFIG.lookSensitivity;
  look.pitch -= e.movementY * CONFIG.lookSensitivity;
  look.yaw = Math.max(-CONFIG.lookYawMax, Math.min(CONFIG.lookYawMax, look.yaw));
  look.pitch = Math.max(-CONFIG.lookPitchMax, Math.min(CONFIG.lookPitchMax, look.pitch));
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
