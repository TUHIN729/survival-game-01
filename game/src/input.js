// Ember Isle — input: keyboard and mouse, turned into one plain object the player
// and the game loop read each frame. Clicking sets a move target; clicking a nearby
// resource or wolf acts on it; keys are the fast path for everything.
export class Input {
  constructor(canvas, onAction) {
    this.up = false; this.down = false; this.left = false; this.right = false;
    this.gather = false; // E, consumed by the game loop
    this.attack = false; // Space, consumed by the game loop
    this.keys = new Set();
    this.onAction = onAction; // (action: 'craft:campfire' | 'eat' | 'restart' | 'mute' | 'pause') => void
    this.click = null; // { x, y } in world coordinates, consumed by the game loop
    this.canvas = canvas;
    this.camera = { x: 0, y: 0 };

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'w' || k === 'arrowup') this.up = true;
      if (k === 's' || k === 'arrowdown') this.down = true;
      if (k === 'a' || k === 'arrowleft') this.left = true;
      if (k === 'd' || k === 'arrowright') this.right = true;
      if (k === 'e') this.gather = true;
      if (k === ' ') { this.attack = true; e.preventDefault(); }
      if (k === '1') this.onAction('craft:campfire');
      if (k === '2') this.onAction('craft:shelter');
      if (k === '3') this.onAction('craft:torch');
      if (k === '4') this.onAction('craft:meal');
      if (k === 'f') this.onAction('eat');
      if (k === 'r') this.onAction('restart');
      if (k === 'm') this.onAction('mute');
      if (k === 'p' || k === 'escape') this.onAction('pause');
      if (k === 'enter') this.onAction('start');
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if (k === 'w' || k === 'arrowup') this.up = false;
      if (k === 's' || k === 'arrowdown') this.down = false;
      if (k === 'a' || k === 'arrowleft') this.left = false;
      if (k === 'd' || k === 'arrowright') this.right = false;
    });
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.click = { x: sx + this.camera.x, y: sy + this.camera.y };
      this.onAction('click');
    });
    window.addEventListener('blur', () => {
      this.up = this.down = this.left = this.right = false;
    });
  }

  /** The state the player reads each frame; one-shot flags are cleared here. */
  snapshot() {
    const s = {
      up: this.up, down: this.down, left: this.left, right: this.right,
      gather: this.gather, attack: this.attack, click: this.click,
    };
    this.gather = false;
    this.attack = false;
    this.click = null;
    return s;
  }
}
