// Mouse and keyboard for Sunnypatch Valley: the canvas reports where the pointer
// is and which clicks happened since the last frame, and the keys pressed. The
// game (main.js) decides what each click means — a plot, a seed, a tool button.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_END_DAY = 1 << 2;
export const ACTION_TOOL_CAN = 1 << 3;
export const ACTION_TOOL_SHOVEL = 1 << 4;
export const ACTION_TOOL_BASKET = 1 << 5;

/** Keys 1-6 pick a seed from the shop; their numbers ride in `seedKey`. */
export function createInput(canvas) {
  let actions = 0;
  let seedKey = -1;
  const mouse = { x: 0, y: 0, inside: false };
  const clicks = [];

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLocal(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLocal(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    clicks.push({ x: p.x, y: p.y });
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    else if (key === 'n') actions |= ACTION_END_DAY;
    else if (key === 'q') actions |= ACTION_TOOL_CAN;
    else if (key === 'w') actions |= ACTION_TOOL_SHOVEL;
    else if (key === 'r') actions |= ACTION_TOOL_BASKET;
    else if (key >= '1' && key <= '6') seedKey = Number(key) - 1;
  });

  return {
    mouse,
    /** Clicks since the last call, in canvas coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Action bits since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Seed index picked by a number key since the last call, or -1. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = -1;
      return taken;
    },
  };
}
