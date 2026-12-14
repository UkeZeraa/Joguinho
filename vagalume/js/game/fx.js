// EFEITOS — partículas, números de dano, raios, anéis e meteoros.
import { rand, TAU } from '../core/util.js';
import { glow } from './sprites.js';

export class FX {
  constructor() { this.parts = []; this.texts = []; this.bolts = []; this.rings = []; this.meteors = []; this.max = 900; }
  setQuality(q) { this.max = q === 'baixa' ? 250 : 900; }

  burst(x, y, n, color, speed = 120, size = 3, life = 0.5) {
    for (let i = 0; i < n && this.parts.length < this.max; i++) {
      const a = rand(0, TAU), v = rand(0.3, 1) * speed;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.5, 1) * life, max: life, size: rand(0.6, 1.2) * size, color });
    }
  }
  text(x, y, txt, color = '#fff', big = false) {
    if (this.texts.length > 80) this.texts.shift();
    this.texts.push({ x: x + rand(-6, 6), y, txt, color, life: big ? 1.4 : 0.7, max: big ? 1.4 : 0.7, big });
  }
  lightning(pts, color) {
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const n = 6; let px = ax, py = ay;
      for (let k = 1; k <= n; k++) {
        const t = k / n, j = k === n ? 0 : 14;
        const nx = ax + (bx - ax) * t + rand(-j, j), ny = ay + (by - ay) * t + rand(-j, j);
        segs.push(px, py, nx, ny); px = nx; py = ny;
      }
    }
    this.bolts.push({ segs, color, life: 0.22 });
  }
  ring(x, y, r, color) { this.rings.push({ x, y, r, color, life: 0.35, max: 0.35 }); }
  meteor(x, y, r, color, delay) { this.meteors.push({ x, y, r, color, t: 0, delay }); }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt; if (p.life <= 0) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
    }
    for (const arr of [this.texts, this.bolts, this.rings]) {
      for (let i = arr.length - 1; i >= 0; i--) { arr[i].life -= dt; if (arr[i].life <= 0) arr.splice(i, 1); }
    }
    for (const t of this.texts) t.y -= dt * (t.big ? 20 : 40);
    for (let i = this.meteors.length - 1; i >= 0; i--) { const m = this.meteors[i]; m.t += dt; if (m.t >= m.delay) this.meteors.splice(i, 1); }
  }

  // Desenho "aditivo" (brilha por cima da escuridão)
  drawGlow(g) {
    for (const p of this.parts) {
      const k = p.life / p.max, s = p.size * 4 * (0.4 + k);
      g.globalAlpha = k; g.drawImage(glow(p.color), p.x - s, p.y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    g.lineCap = 'round';
    for (const b of this.bolts) {
      g.globalAlpha = b.life / 0.22;
      for (const [w, c] of [[7, b.color], [2.5, '#ffffff']]) {
        g.strokeStyle = c; g.lineWidth = w; g.beginPath();
        for (let i = 0; i < b.segs.length; i += 4) { g.moveTo(b.segs[i], b.segs[i + 1]); g.lineTo(b.segs[i + 2], b.segs[i + 3]); }
        g.stroke();
      }
    }
    for (const r of this.rings) {
      const k = r.life / r.max;
      g.globalAlpha = k; g.strokeStyle = r.color; g.lineWidth = 4 * k + 1;
      g.beginPath(); g.arc(r.x, r.y, r.r * (1.15 - k * 0.15), 0, TAU); g.stroke();
    }
    for (const m of this.meteors) {
      const k = m.t / m.delay;
      g.globalAlpha = 0.25 + k * 0.4; g.strokeStyle = m.color; g.lineWidth = 2;
      g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.stroke();
      const sx = m.x + (1 - k) * 160, sy = m.y - (1 - k) * 420, s = 26;
      g.globalAlpha = 1; g.drawImage(glow(m.color), sx - s, sy - s, s * 2, s * 2);
      g.strokeStyle = m.color; g.lineWidth = 3; g.globalAlpha = 0.6;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 50, sy - 130); g.stroke();
    }
    g.globalAlpha = 1;
  }
  drawTexts(g) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const t of this.texts) {
      g.globalAlpha = Math.min(1, t.life / t.max * 2);
      g.font = t.big ? 'bold 22px system-ui, sans-serif' : 'bold 13px system-ui, sans-serif';
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t.txt, t.x, t.y);
      g.fillStyle = t.color; g.fillText(t.txt, t.x, t.y);
    }
    g.globalAlpha = 1;
  }
}
