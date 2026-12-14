// Grade espacial: acha inimigos perto de um ponto sem testar todos.
export class Grid {
  constructor(cell = 80) { this.cell = cell; this.map = new Map(); this.pool = []; }
  clear() { for (const b of this.map.values()) { b.length = 0; this.pool.push(b); } this.map.clear(); }
  key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }
  insert(e) {
    const k = this.key(Math.floor(e.x / this.cell), Math.floor(e.y / this.cell));
    let b = this.map.get(k);
    if (!b) { b = this.pool.pop() || []; this.map.set(k, b); }
    b.push(e);
  }
  // Chama fn(e) para cada item nas células que cobrem o círculo (x, y, r)
  each(x, y, r, fn) {
    const c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const b = this.map.get(this.key(cx, cy));
      if (b) for (let i = 0; i < b.length; i++) if (fn(b[i]) === false) return;
    }
  }
}
