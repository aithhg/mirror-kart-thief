// Keyboard and mouse input. The mirror curse lives here at the boundary:
// raw keys are read honestly, then the race decides whether left means left.

export class Input {
  constructor(canvas, viewW, viewH) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.viewW = viewW;
    this.viewH = viewH;
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(code);
      this.keys.add(code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    const toView = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.viewW,
        y: ((e.clientY - rect.top) / rect.height) * this.viewH,
      };
    };
    canvas.addEventListener('mousemove', (e) => { Object.assign(this.mouse, toView(e)); });
    canvas.addEventListener('mousedown', (e) => {
      Object.assign(this.mouse, toView(e));
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      Object.assign(this.mouse, toView(t));
      this.mouse.down = true;
      this.mouse.clicked = true;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { this.mouse.down = false; });
  }

  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  justPressed(...codes) { return codes.some((c) => this.pressed.has(c)); }

  // Raw driving keys, before any mirror curse is applied.
  driveKeys() {
    const left = this.down('ArrowLeft', 'KeyA') ? 1 : 0;
    const right = this.down('ArrowRight', 'KeyD') ? 1 : 0;
    return {
      steer: right - left,
      throttle: this.down('ArrowUp', 'KeyW'),
      brake: this.down('ArrowDown', 'KeyS'),
      drift: this.down('ShiftLeft', 'ShiftRight'),
      item: this.justPressed('Space', 'KeyE'),
    };
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  mouseIn(rect) {
    const m = this.mouse;
    return m.x >= rect.x && m.x <= rect.x + rect.w && m.y >= rect.y && m.y <= rect.y + rect.h;
  }
}

// Apply the curse: when steering is stolen, the pressed direction flips.
export function mirrorSteer(rawSteer, mirrored) {
  return mirrored ? -rawSteer : rawSteer;
}
