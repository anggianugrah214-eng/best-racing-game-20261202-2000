// Keyboard and mouse: arrows/WASD to drive, Space to drift, Shift to boost, P to pause,
// Enter to confirm, Esc back to the menu. Touch: the on-screen pedals and steering are
// read the same way, through the same control shape.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BACK = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const touch = { left: false, right: false, gas: false, brake: false };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (e.key === 'Enter' || e.key === ' ') actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'P') actions |= ACTION_PAUSE;
    if (e.key === 'Escape') actions |= ACTION_BACK;
  }
  function onKeyUp(e) {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function down(...names) {
    return names.some((n) => keys.has(n));
  }

  return {
    /** Driving controls for this frame: steer -1..1, throttle/brake 0..1, drift, boost. */
    drive() {
      const steer = (down('ArrowLeft', 'a') || touch.left ? -1 : 0) + (down('ArrowRight', 'd') || touch.right ? 1 : 0);
      return {
        steer,
        throttle: down('ArrowUp', 'w') || touch.gas ? 1 : 0,
        brake: down('ArrowDown', 's') || touch.brake ? 1 : 0,
        drift: down(' ') || false,
        boost: down('Shift') || false,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Mouse position in canvas CSS pixels, for menu buttons. */
    mouse: { x: 0, y: 0, clicked: false },
    touch,
    attachMouse() {
      canvas.addEventListener('mousemove', (e) => {
        const r = canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - r.left;
        this.mouse.y = e.clientY - r.top;
      });
      canvas.addEventListener('mousedown', (e) => {
        const r = canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - r.left;
        this.mouse.y = e.clientY - r.top;
        this.mouse.clicked = true;
      });
    },
  };
}
