// Keyboard and mouse state: movement keys, the dash trigger, restart.
// Controls answer in the same frame: keydown sets state, the next step reads it.
export function makeInput(canvas) {
  const state = {
    left: false, right: false, up: false, down: false,
    dashQueued: false, restartQueued: false, startQueued: false,
    mouseX: 640, mouseY: 360, mouseDown: false, usingMouse: false,
  };
  const moveKeys = {
    arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
    arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
  };
  addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (moveKeys[key]) { state[moveKeys[key]] = true; state.usingMouse = false; event.preventDefault(); }
    if (key === ' ' || key === 'shift') { state.dashQueued = true; event.preventDefault(); }
    if (key === 'r') state.restartQueued = true;
    if (key === 'enter') state.startQueued = true;
  });
  addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (moveKeys[key]) state[moveKeys[key]] = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    state.usingMouse = true;
  });
  canvas.addEventListener('mousedown', () => {
    state.mouseDown = true;
    state.dashQueued = true;
    state.startQueued = true;
  });
  addEventListener('mouseup', () => { state.mouseDown = false; });
  return state;
}

// The direction the player wants to travel this step, from keys or mouse.
export function moveVector(input, player) {
  let x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (x === 0 && y === 0 && input.usingMouse) {
    const dx = input.mouseX - player.x;
    const dy = input.mouseY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 18) { x = dx / dist; y = dy / dist; }
  }
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}
