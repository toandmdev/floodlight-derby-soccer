// Keyboard and mouse: held keys, presses since the last frame, and mouse clicks on the pitch.

const held = new Set();
const pressed = new Set();
const released = new Set();
const mouse = { x: 0, y: 0, clicks: [] };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'pass', KeyJ: 'pass',
  KeyF: 'shoot', KeyK: 'shoot',
  KeyE: 'lob', KeyL: 'lob',
  KeyQ: 'switch', Tab: 'switch',
  Enter: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute',
};

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    held.delete(action);
    released.add(action);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => { mouse.x = e.offsetX; mouse.y = e.offsetY; });
  canvas.addEventListener('mousedown', (e) => {
    mouse.clicks.push({ x: e.offsetX, y: e.offsetY, button: e.button });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export const input = {
  isHeld: (a) => held.has(a),
  wasPressed: (a) => pressed.has(a),
  wasReleased: (a) => released.has(a),
  takeClicks() { const c = mouse.clicks; mouse.clicks = []; return c; },
  mouse,
  // The direction the arrows or WASD point, as a unit vector or zero.
  moveVector() {
    let x = 0; let y = 0;
    if (held.has('left')) x -= 1;
    if (held.has('right')) x += 1;
    if (held.has('up')) y -= 1;
    if (held.has('down')) y += 1;
    const len = Math.hypot(x, y);
    return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  },
  endFrame() { pressed.clear(); released.clear(); },
};
