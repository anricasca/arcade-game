// Keyboard + mouse state. The world reads this plain object; one-shot actions
// (dash, bomb, pause, mute, restart, confirm) are flags the consumer clears.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    fire: false, // held: mouse button or Space
    mouseX: 640, mouseY: 360,
    dash: false, bomb: false, pause: false, mute: false,
    restart: false, confirm: false,
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'fire',
};

const ONESHOT = {
  ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyQ: 'bomb',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
};

export function bindInput(input, canvas) {
  const down = (e) => {
    if (e.code === 'Space') e.preventDefault();
    const held = KEYMAP[e.code];
    if (held) input[held] = true;
    const once = ONESHOT[e.code];
    if (once && !e.repeat) input[once] = true;
  };
  const up = (e) => {
    const held = KEYMAP[e.code];
    if (held) input[held] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.fire = false;
  });
  const track = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
  };
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    if (e.button === 0) input.fire = true;
    input.confirm = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.fire = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function clearOneShots(input) {
  input.dash = input.bomb = input.pause = input.mute = false;
  input.restart = input.confirm = false;
}
