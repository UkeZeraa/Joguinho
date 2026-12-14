// Teclado (WASD/setas) + joystick virtual (toque ou arrastar o mouse em qualquer lugar).
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.onKey = null; // callback(tecla) para atalhos (pausa, escolhas)
    addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.onKey) this.onKey(e.code, e);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.joy.active = false; });

    canvas.addEventListener('pointerdown', e => {
      if (this.joy.active) return;
      canvas.setPointerCapture?.(e.pointerId);
      Object.assign(this.joy, { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY });
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.joy.active || e.pointerId !== this.joy.id) return;
      this.joy.x = e.clientX; this.joy.y = e.clientY;
      // a base acompanha o dedo quando ele vai longe demais
      const dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy, d = Math.hypot(dx, dy), max = 60;
      if (d > max) { this.joy.ox = this.joy.x - dx / d * max; this.joy.oy = this.joy.y - dy / d * max; }
    });
    const end = e => { if (e.pointerId === this.joy.id) this.joy.active = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  // Vetor de movimento com tamanho de 0 a 1
  move() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    if (this.joy.active) {
      const dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy, d = Math.hypot(dx, dy);
      if (d > 6) { const m = Math.min(1, d / 50); x += dx / d * m; y += dy / d * m; }
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }
}
