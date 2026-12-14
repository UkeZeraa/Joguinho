// MUNDO — chão infinito com decoração gerada por pedaços (sempre igual no mesmo lugar).
import { hash2, TAU } from '../core/util.js';
import { decor, glow } from './sprites.js';

const CHUNK = 320;
const GLOWS = { cogu: ['#7fe3ff', '#b8ffb0', '#ff9bd2'], flor: ['#ff9bd2', '#ffe27a', '#9ef0ff', '#c9b6ff'] };

export class World {
  constructor(map) { this.map = map; this.chunks = new Map(); }

  chunk(cx, cy) {
    const k = cx + ',' + cy;
    let c = this.chunks.get(k);
    if (c) return c;
    const items = [], list = this.map.decor;
    for (let i = 0; i < 12; i++) {
      const h = hash2(cx, cy, i * 7 + 1), type = list[Math.floor(h * list.length)];
      if (type === 'arvore' && hash2(cx, cy, i + 99) > 0.3) continue;
      items.push({ type, x: cx * CHUNK + hash2(cx, cy, i * 7 + 2) * CHUNK, y: cy * CHUNK + hash2(cx, cy, i * 7 + 3) * CHUNK, v: Math.floor(hash2(cx, cy, i * 7 + 4) * 12) });
    }
    items.sort((a, b) => (a.type === 'arvore') - (b.type === 'arvore') || a.y - b.y);
    const flies = [];
    for (let i = 0; i < 2; i++) flies.push({ x: cx * CHUNK + hash2(cx, cy, 50 + i) * CHUNK, y: cy * CHUNK + hash2(cx, cy, 60 + i) * CHUNK, s: hash2(cx, cy, 70 + i) * 10 });
    c = { items, flies, blob: { x: cx * CHUNK + hash2(cx, cy, 80) * CHUNK, y: cy * CHUNK + hash2(cx, cy, 81) * CHUNK, r: 90 + hash2(cx, cy, 82) * 120 } };
    if (this.chunks.size > 300) this.chunks.clear();
    this.chunks.set(k, c);
    return c;
  }

  // Chama fn(chunk) para cada pedaço visível
  visible(view, fn) {
    const x0 = Math.floor((view.x0 - 80) / CHUNK), x1 = Math.floor((view.x1 + 80) / CHUNK);
    const y0 = Math.floor((view.y0 - 80) / CHUNK), y1 = Math.floor((view.y1 + 80) / CHUNK);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) fn(this.chunk(cx, cy));
  }

  drawGround(g, view) {
    g.fillStyle = this.map.ground2;
    this.visible(view, c => { g.beginPath(); g.arc(c.blob.x, c.blob.y, c.blob.r, 0, TAU); g.fill(); });
    this.visible(view, c => {
      for (const it of c.items) {
        const img = decor(it.type, this.map.tint, it.v);
        g.drawImage(img, it.x - img.s, it.y - img.s);
      }
    });
  }

  // Luzes do cenário (cogumelos e flores brilham) — chamada no mapa de luz
  lights(view, add) {
    this.visible(view, c => { for (const it of c.items) if (GLOWS[it.type]) add(it.x, it.y, 34, 0.5); });
  }

  drawGlow(g, view, t) {
    this.visible(view, c => {
      for (const it of c.items) {
        const cols = GLOWS[it.type];
        if (!cols) continue;
        const col = cols[it.v % cols.length], s = 14 + Math.sin(t * 2 + it.v) * 2;
        g.globalAlpha = 0.45; g.drawImage(glow(col), it.x - s, it.y - s - 2, s * 2, s * 2);
      }
      for (const f of c.flies) {
        const x = f.x + Math.sin(t * 0.7 + f.s) * 40, y = f.y + Math.cos(t * 0.53 + f.s * 2) * 30;
        const a = Math.max(0, Math.sin(t * 1.7 + f.s * 3)), s = 8;
        g.globalAlpha = a * 0.8; g.drawImage(glow('#d7ff7a'), x - s, y - s, s * 2, s * 2);
      }
    });
    g.globalAlpha = 1;
  }
}
