// Keyboard and mouse (and touch) input, read once per frame.
//
// Jump is Space, ArrowUp or W, or a click/tap on the canvas. Duck is
// ArrowDown or S, held. Confirm (start, restart, unpause) is Space, Enter
// or a click. Pause is P or Escape. The game never reads a key the browser
// needs: Space and the arrows are prevented from scrolling the page.

export const ACTION_JUMP = 1;
export const ACTION_DUCK = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK_KEYS = new Set(['ArrowDown', 'KeyS']);
const CONFIRM_KEYS = new Set(['Space', 'Enter', 'NumpadEnter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

/** Wire the listeners onto the canvas and return the frame's input state. */
export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let duckHeld = false;
  let pointerDown = false;

  function press(code) {
    if (JUMP_KEYS.has(code)) queued |= ACTION_JUMP;
    if (CONFIRM_KEYS.has(code)) queued |= ACTION_CONFIRM;
    if (PAUSE_KEYS.has(code)) queued |= ACTION_PAUSE;
  }

  function onKeyDown(event) {
    const code = event.code;
    if (
      JUMP_KEYS.has(code) ||
      DUCK_KEYS.has(code) ||
      CONFIRM_KEYS.has(code) ||
      PAUSE_KEYS.has(code)
    ) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(code);
    if (DUCK_KEYS.has(code)) duckHeld = true;
    press(code);
  }

  function onKeyUp(event) {
    held.delete(event.code);
    if (DUCK_KEYS.has(event.code)) {
      duckHeld = [...held].some((code) => DUCK_KEYS.has(code));
    }
  }

  function onPointerDown(event) {
    event.preventDefault();
    pointerDown = true;
    queued |= ACTION_JUMP | ACTION_CONFIRM;
  }

  function onPointerUp() {
    pointerDown = false;
  }

  function onBlur() {
    held.clear();
    duckHeld = false;
    pointerDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** True while a duck key is held down (a pointer press is a jump). */
    get duck() {
      return duckHeld;
    },
    /** Actions pressed since the last call, then cleared. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** True while the turkey should hold a duck (key or pointer). */
    get ducking() {
      return duckHeld;
    },
  };
}
