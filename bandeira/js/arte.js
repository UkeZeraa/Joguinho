'use strict';
// =====================================================================
//  Arte procedural: chão pré-renderizado, personagens, torres, objetos
// =====================================================================
const CONTORNO = '#1c1726';
const FONTE = '"Lilita One", "Arial Black", sans-serif';
const iso = (x, y) => [(x - y) * HW, (x + y) * HH];

const _tons = new Map();
function tom(hex, f) {
  const k = hex + f; let r = _tons.get(k); if (r) return r;
  const n = parseInt(hex.slice(1), 16); let R = n >> 16, G = (n >> 8) & 255, B = n & 255;
  if (f < 0) { R *= 1 + f; G *= 1 + f; B *= 1 + f; } else { R += (255 - R) * f; G += (255 - G) * f; B += (255 - B) * f; }
  r = '#' + ((1 << 24) | (Math.round(R) << 16) | (Math.round(G) << 8) | Math.round(B)).toString(16).slice(1);
  _tons.set(k, r); return r;
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
}
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function elip(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function pinta(g, cor) { g.fillStyle = cor; g.fill(); g.stroke(); }
function poly(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); }

// caixa isométrica: (px,py) = centro do chão, hw = meia largura
function caixaIso(g, px, py, hw, alt, cTopo, cEsq, cDir) {
  const hh = hw / 2;
  poly(g, [px - hw, py - alt, px, py + hh - alt, px, py + hh, px - hw, py]); pinta(g, cEsq);
  poly(g, [px, py + hh - alt, px + hw, py - alt, px + hw, py, px, py + hh]); pinta(g, cDir);
  poly(g, [px, py - hh - alt, px + hw, py - alt, px, py + hh - alt, px - hw, py - alt]); pinta(g, cTopo);
}

// ---------------------------------------------------------------------
//  Chão
// ---------------------------------------------------------------------
let CHAO = null; const CHAO_PR = 1.5; let CHAO_OX = 0, CHAO_OY = 0;
const COR = {
  grama: ['#67b84a', '#5fae43'], gramaC: ['#93ad3e', '#88a338'],
  estrada: '#d9b77a', estradaC: '#c9a067', agua: '#2f9fd8', aguaF: '#1f7fb8',
  terra: '#7a5532', terraE: '#5c3e24', pedra: '#6e6a78',
};
function corTile(x, y) {
  const t = M.tipo[idx(x, y)], caos = x - y > 0;
  if (t === 3) return caos ? COR.estradaC : COR.estrada;
  const ruido = ((x * 7 + y * 13) % 5 < 2) ? 1 : 0;
  return (caos ? COR.gramaC : COR.grama)[ruido];
}
function losango(g, x, y) {
  const [ax, ay] = iso(x, y), [bx, by] = iso(x + 1, y), [cx, cy] = iso(x + 1, y + 1), [dx, dy] = iso(x, y + 1);
  poly(g, [ax, ay, bx, by, cx, cy, dx, dy]);
}
function prerenderChao() {
  const pad = 40, prof = 96;
  const w = N * TW + pad * 2, h = N * TH + prof + pad * 2;
  CHAO_OX = N * HW + pad; CHAO_OY = pad;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * CHAO_PR); cv.height = Math.ceil(h * CHAO_PR);
  const g = cv.getContext('2d');
  g.scale(CHAO_PR, CHAO_PR); g.translate(CHAO_OX, CHAO_OY);
  g.lineJoin = 'round';
  const agua = (x, y) => dentro(x, y) && M.tipo[idx(x, y)] === 1;
  // 1) água
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = M.tipo[idx(x, y)];
    if (t !== 1 && t !== 2) continue;
    losango(g, x, y); g.fillStyle = COR.agua; g.fill();
    const [px, py] = iso(x + 0.5, y + 0.5);
    g.fillStyle = 'rgba(255,255,255,0.12)'; elip(g, px - 6, py - 2, 9, 3); g.fill();
  }
  // 2) chão em ordem de profundidade, com barrancos
  const ordem = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) ordem.push([x, y]);
  ordem.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
  for (const [x, y] of ordem) {
    const t = M.tipo[idx(x, y)];
    const [rx, ry] = iso(x + 1, y), [bx, by] = iso(x + 1, y + 1), [lx, ly] = iso(x, y + 1);
    // borda da ilha
    if (x === N - 1 || y === N - 1) {
      const d = 78;
      const faces = [];
      if (x === N - 1) faces.push([rx, ry, bx, by, -0.42]);
      if (y === N - 1) faces.push([lx, ly, bx, by, -0.3]);
      for (const [ax, ay, cx, cy, sh] of faces) {
        if (t === 1) {
          poly(g, [ax, ay, cx, cy, cx, cy + d, ax, ay + d]);
          const gr = g.createLinearGradient(0, ay, 0, ay + d); gr.addColorStop(0, '#7fd3ff'); gr.addColorStop(1, 'rgba(127,211,255,0.1)');
          g.fillStyle = gr; g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
          for (let k = 0; k < 3; k++) { const f = 0.2 + k * 0.3; g.beginPath(); g.moveTo(ax + (cx - ax) * f, ay + (cy - ay) * f + 4); g.lineTo(ax + (cx - ax) * f, ay + (cy - ay) * f + d * 0.8); g.stroke(); }
          continue;
        }
        g.strokeStyle = CONTORNO; g.lineWidth = 2;
        poly(g, [ax, ay, cx, cy, cx, cy + d, ax, ay + d]); g.fillStyle = tom(COR.terra, sh); g.fill();
        poly(g, [ax, ay + d * 0.55, cx, cy + d * 0.55, cx, cy + d, ax, ay + d]); g.fillStyle = tom(COR.pedra, sh); g.fill();
        poly(g, [ax, ay, cx, cy, cx, cy + 7, ax, ay + 7]); g.fillStyle = tom(corTile(x, y), -0.25); g.fill();
        g.beginPath(); g.moveTo(ax, ay + d); g.lineTo(cx, cy + d); g.stroke();
      }
    }
    if (t === 1) continue;
    // barranco para a água
    const lados = [];
    if (agua(x + 1, y)) lados.push([rx, ry, bx, by, -0.35]);
    if (agua(x, y + 1)) lados.push([lx, ly, bx, by, -0.2]);
    for (const [ax, ay, cx, cy, sh] of lados) {
      const d = t === 2 ? 6 : 10;
      poly(g, [ax, ay, cx, cy, cx, cy + d, ax, ay + d]);
      g.fillStyle = t === 2 ? tom('#8a5a32', sh) : tom(COR.terra, sh); g.fill();
      g.strokeStyle = 'rgba(28,23,38,0.6)'; g.lineWidth = 1.5; g.stroke();
    }
    losango(g, x, y);
    if (t === 2) {
      g.fillStyle = '#a8713f'; g.fill();
      g.strokeStyle = '#6e4423'; g.lineWidth = 1.5;
      for (const c of [-0.66, -0.33, 0, 0.33, 0.66]) {
        const p0 = c >= 0 ? [x + c, y] : [x, y - c], p1 = c >= 0 ? [x + 1, y + 1 - c] : [x + 1 + c, y + 1];
        const [ax, ay] = iso(p0[0], p0[1]), [cx, cy] = iso(p1[0], p1[1]);
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(cx, cy); g.stroke();
      }
      // vigas laterais
      g.strokeStyle = '#5a361b'; g.lineWidth = 3;
      if (agua(x - 1, y - 1) || agua(x, y - 1) && agua(x - 1, y)) { const [ax, ay] = iso(x, y), [cx, cy] = iso(x + 1, y); g.beginPath(); g.moveTo(ax, ay); g.lineTo(cx, cy); g.stroke(); }
      if (agua(x + 1, y + 1) || agua(x + 1, y) && agua(x, y + 1)) { const [ax, ay] = iso(x, y + 1), [cx, cy] = iso(x + 1, y + 1); g.beginPath(); g.moveTo(ax, ay); g.lineTo(cx, cy); g.stroke(); }
    } else {
      g.fillStyle = corTile(x, y); g.fill();
    }
  }
  // 3) decoração
  for (const d of M.decor) {
    const [px, py] = iso(d.x, d.y), caos = d.x - d.y > 0;
    g.lineWidth = 1.6; g.strokeStyle = caos ? '#5d7320' : '#3d8a2c';
    if (d.tipo === 'tufo') {
      g.beginPath(); g.moveTo(px - 4, py); g.lineTo(px - 6, py - 6); g.moveTo(px, py); g.lineTo(px, py - 8); g.moveTo(px + 4, py); g.lineTo(px + 6, py - 6); g.stroke();
    } else if (d.tipo === 'pedrinha') {
      g.fillStyle = '#9c97a3'; g.strokeStyle = 'rgba(28,23,38,0.5)'; g.lineWidth = 1; elip(g, px, py, 3 + d.v * 2, 2 + d.v); g.fill(); g.stroke();
    } else if (d.tipo === 'flor') {
      g.fillStyle = d.v < 0.5 ? '#ffd23f' : '#ffffff'; circ(g, px, py - 3, 2.2); g.fill();
      g.strokeStyle = '#3d8a2c'; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - 2); g.stroke();
    } else {
      g.fillStyle = '#f3e9d2'; g.fillRect(px - 1, py - 4, 2, 4);
      g.fillStyle = '#c0392b'; elip(g, px, py - 4, 4, 2.4); g.fill();
    }
  }
  // 4) bases (plataformas)
  for (let t = 0; t < 2; t++) desenharBase(g, M.casas[t], t);
  CHAO = cv;
}
function desenharBase(g, c, t) {
  const [px, py] = iso(c.x, c.y), r = 2.4, rx = r * HW * 1.414, ry = r * HH * 1.414;
  g.strokeStyle = CONTORNO; g.lineWidth = 3;
  elip(g, px, py + 7, rx, ry); g.fillStyle = '#4c4858'; g.fill(); g.stroke();
  elip(g, px, py, rx, ry); g.fillStyle = '#8f8a9c'; g.fill(); g.stroke();
  elip(g, px, py, rx * 0.8, ry * 0.8); g.fillStyle = TIMES[t].cor; g.fill(); g.stroke();
  elip(g, px, py, rx * 0.62, ry * 0.62); g.fillStyle = '#aaa5b6'; g.fill(); g.stroke();
  // pedras do anel
  g.strokeStyle = 'rgba(28,23,38,0.45)'; g.lineWidth = 1.5;
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(px + Math.cos(a) * rx * 0.8, py + Math.sin(a) * ry * 0.8); g.lineTo(px + Math.cos(a) * rx, py + Math.sin(a) * ry); g.stroke(); }
  g.save(); g.translate(px, py); g.scale(1, 0.5); emblema(g, t, 0, 0, 26, 'rgba(28,23,38,0.28)'); g.restore();
}
function emblema(g, t, x, y, s, cor) {
  g.fillStyle = cor; g.beginPath();
  if (t === AZUL) { // raio
    poly(g, [x + s * 0.15, y - s, x - s * 0.55, y + s * 0.12, x - s * 0.02, y + s * 0.12, x - s * 0.2, y + s, x + s * 0.55, y - s * 0.15, x + s * 0.03, y - s * 0.15]);
  } else { // caveira de chifre estilizada: X com pontas
    g.save(); g.translate(x, y); g.lineWidth = s * 0.34; g.strokeStyle = cor; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * 0.6, -s * 0.6); g.lineTo(s * 0.6, s * 0.6); g.moveTo(s * 0.6, -s * 0.6); g.lineTo(-s * 0.6, s * 0.6); g.stroke();
    g.restore(); return;
  }
  g.fill();
}

// ---------------------------------------------------------------------
//  Objetos do cenário
// ---------------------------------------------------------------------
function desenharObstaculo(g, o, px, py) {
  g.strokeStyle = CONTORNO; g.lineWidth = 3; g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,0.22)'; elip(g, px, py + 2, 22, 11); g.fill();
  if (o.tipo === 'arvore') {
    const caos = o.lado === CAOS;
    rr(g, px - 5, py - 22, 10, 24, 3); pinta(g, '#7a4a26');
    if (caos) { // pinheiro escuro
      const c1 = '#2f6b3a', c2 = '#3f8448';
      for (let k = 0; k < 3; k++) {
        const y0 = py - 18 - k * 16, w = 24 - k * 5;
        poly(g, [px - w, y0, px + w, y0, px, y0 - 26]); pinta(g, k % 2 ? c2 : c1);
      }
      g.fillStyle = 'rgba(255,255,255,0.18)'; poly(g, [px, py - 76, px + 6, py - 62, px + 1, py - 62]); g.fill();
    } else {
      const s = 1 + o.v * 0.25;
      const bolas = [[-12 * s, -32 * s, 14 * s], [12 * s, -34 * s, 14 * s], [0, -48 * s, 17 * s], [0, -30 * s, 14 * s]];
      g.lineWidth = 6; for (const [bx, by, r] of bolas) { circ(g, px + bx, py + by, r); g.stroke(); }
      for (const [bx, by, r] of bolas) { circ(g, px + bx, py + by, r); g.fillStyle = '#3f9a3c'; g.fill(); }
      g.fillStyle = '#5bbd4c'; circ(g, px - 3 * s, py - 52 * s, 10 * s); g.fill(); circ(g, px - 14 * s, py - 36 * s, 7 * s); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.28)'; circ(g, px - 6 * s, py - 57 * s, 4 * s); g.fill();
    }
  } else if (o.tipo === 'pedra') {
    const s = 0.9 + o.v * 0.35;
    poly(g, [px - 22 * s, py, px - 18 * s, py - 18 * s, px - 4 * s, py - 28 * s, px + 14 * s, py - 22 * s, px + 22 * s, py - 4 * s, px + 8 * s, py + 6 * s]); pinta(g, '#8d8899');
    poly(g, [px - 18 * s, py - 18 * s, px - 4 * s, py - 28 * s, px + 14 * s, py - 22 * s, px + 2 * s, py - 14 * s]); pinta(g, '#b3aebf');
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(px + 2 * s, py - 14 * s); g.lineTo(px + 8 * s, py + 6 * s); g.stroke();
  } else {
    caixaIso(g, px, py, 20, 26, '#d49a52', '#b07a3c', '#946431');
    g.strokeStyle = '#6e4423'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(px - 20, py - 26); g.lineTo(px, py + 10); g.moveTo(px, py - 16); g.lineTo(px - 20, py); g.stroke();
    g.beginPath(); g.moveTo(px, py + 10 - 26); g.lineTo(px + 20, py); g.moveTo(px + 20, py - 26); g.lineTo(px, py + 10); g.stroke();
  }
}

// ---------------------------------------------------------------------
//  Personagens
// ---------------------------------------------------------------------
function desenharUnidade(g, u, px, py, t, semSombra) {
  const v = u.c.v, esc = u.c.esc, fl = u.flash > 0;
  const C = c => fl ? '#ffffff' : c;
  const mov = Math.hypot(u.vx, u.vy) > 0.4;
  const bob = mov ? Math.abs(Math.sin(u.walk)) * 2.6 : Math.sin(t * 2.5 + u.id) * 0.8;
  const passo = mov ? Math.sin(u.walk) * 4.5 : 0;
  if (!semSombra) { g.fillStyle = 'rgba(0,0,0,0.28)'; elip(g, px, py, 14 * esc, 7 * esc); g.fill(); }
  g.save(); g.translate(px, py);
  if (u.invuln > 0 && Math.floor(t * 12) % 2) g.globalAlpha = 0.55;
  g.scale(esc * u.face, esc);
  g.strokeStyle = CONTORNO; g.lineWidth = 2.6; g.lineJoin = 'round'; g.lineCap = 'round';
  // bandeira nas costas
  if (u.carregando) {
    const ft = TIMES[u.carregando.time];
    g.lineWidth = 3; g.beginPath(); g.moveTo(-11, -22 - bob); g.lineTo(-13, -86 - bob); g.stroke();
    g.lineWidth = 2.6;
    const w = Math.sin(t * 9) * 3;
    poly(g, [-13, -86 - bob, -40, -80 - bob + w, -38, -66 - bob - w, -13, -64 - bob]); pinta(g, C(ft.cor));
    emblema(g, u.carregando.time, -26, -75 - bob, 6, C(ft.acento === '#2b2236' ? '#ffffff' : ft.acento));
  }
  // pernas
  rr(g, -8.5 + passo * 0.6, -14, 7, 13, 3); pinta(g, C(v.calca));
  rr(g, 1.5 - passo * 0.6, -14, 7, 13, 3); pinta(g, C(v.calca));
  rr(g, -10 + passo * 0.6, -5, 10, 6, 3); pinta(g, C(v.bota));
  rr(g, 0.5 - passo * 0.6, -5, 10, 6, 3); pinta(g, C(v.bota));
  g.translate(0, -bob);
  // braço de trás
  braco(g, -7, -28, -11, -17 + passo * 0.4, C(v.pele), C(v.corpo));
  // corpo
  rr(g, -12, -33, 24, 22, 8); pinta(g, C(v.corpo));
  g.save(); rr(g, -12, -33, 24, 22, 8); g.clip();
  g.fillStyle = C(v.detalhe); g.fillRect(-13, -18, 26, 4.5);
  if (v.cabeca === 'sapo') { g.fillStyle = C('#e0413a'); g.fillRect(2, -30, 3, 9); g.fillRect(-1, -27, 9, 3); }
  else if (v.cabeca === 'humano') { g.fillStyle = C(TIMES[u.time].acento); g.save(); g.translate(3, -25); g.scale(0.32, 0.32); emblema(g, AZUL, 0, 0, 14, C('#ffd23f')); g.restore(); }
  else { g.fillStyle = C('rgba(0,0,0,0.25)'); g.fillRect(-13, -33, 26, 5); }
  g.restore();
  rr(g, -12, -33, 24, 22, 8); g.stroke();
  // cabeça
  cabeca(g, v, C, u, t);
  // braço da frente + arma
  const ataque = u.atkAnim > 0 ? Math.sin((1 - u.atkAnim) * Math.PI) : 0;
  arma(g, v, C, ataque, u);
  g.restore();
  if (u.atordoado > 0) {
    for (let k = 0; k < 3; k++) {
      const a = t * 5 + k * 2.1;
      estrela(g, px + Math.cos(a) * 14 * esc, py - 62 * esc + Math.sin(a) * 5, 4, '#ffd23f');
    }
  }
}
function braco(g, x0, y0, x1, y1, pele, manga) {
  g.lineCap = 'round';
  g.lineWidth = 8.5; g.strokeStyle = CONTORNO; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  g.lineWidth = 5; g.strokeStyle = manga; g.beginPath(); g.moveTo(x0, y0); g.lineTo((x0 + x1) / 2, (y0 + y1) / 2); g.stroke();
  g.strokeStyle = pele; g.beginPath(); g.moveTo((x0 + x1) / 2, (y0 + y1) / 2); g.lineTo(x1, y1); g.stroke();
  g.lineWidth = 2.6; g.strokeStyle = CONTORNO;
}
function olhos(g, C, x1, x2, y, raiva = 1) {
  g.lineWidth = 1.8;
  elip(g, x1, y, 2.4, 3); pinta(g, C('#ffffff'));
  elip(g, x2, y, 2.4, 3); pinta(g, C('#ffffff'));
  g.fillStyle = CONTORNO; circ(g, x1 + 0.9, y + 0.4, 1.3); g.fill(); circ(g, x2 + 0.9, y + 0.4, 1.3); g.fill();
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(x1 - 3, y - 5 - raiva); g.lineTo(x1 + 2.5, y - 3.4); g.moveTo(x2 - 1.5, y - 3.4); g.lineTo(x2 + 3.5, y - 5 - raiva); g.stroke();
}
function cabeca(g, v, C, u, t) {
  const hy = -44;
  g.lineWidth = 2.6; g.strokeStyle = CONTORNO;
  switch (v.cabeca) {
    case 'humano': {
      if (v.chapeu === 'capuz') { circ(g, 0, hy, 14); pinta(g, C(TIMES[u.time].escuro)); }
      circ(g, 1, hy, 11.5); pinta(g, C(v.pele));
      // nariz e boca
      g.lineWidth = 2; g.beginPath(); g.moveTo(8, hy + 7); g.lineTo(11.5, hy + 6.2); g.stroke();
      olhos(g, C, 3, 8.5, hy - 0.5);
      g.lineWidth = 2.6;
      if (v.chapeu === 'capacete') {
        g.beginPath(); g.arc(1, hy - 1, 12.5, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); pinta(g, C(TIMES[u.time].cor));
        g.fillStyle = C('#ffd23f'); g.fillRect(-1, hy - 13, 4, 11);
        rr(g, -12, hy - 3, 26, 4, 2); pinta(g, C('#1a4c94'));
      } else if (v.chapeu === 'oculos') {
        g.fillStyle = C(v.cabelo);
        poly(g, [-11, hy - 2, -13, hy - 14, -6, hy - 11, -4, hy - 19, 1, hy - 12, 6, hy - 18, 8, hy - 10, 13, hy - 9, 11, hy - 4]); pinta(g, C(v.cabelo));
        g.lineWidth = 2; rr(g, -8, hy - 10, 20, 4, 2); pinta(g, C('#3b3b3b'));
        circ(g, 3, hy - 8, 3.4); pinta(g, C('#ff8c2a')); circ(g, 9.5, hy - 8, 3.4); pinta(g, C('#ff8c2a'));
      } else if (v.chapeu === 'capuz') {
        g.fillStyle = C(v.cabelo); poly(g, [-9, hy - 7, 12, hy - 9, 10, hy - 4, 2, hy - 6, -2, hy - 2]); pinta(g, C(v.cabelo));
        g.beginPath(); g.arc(0, hy, 14, Math.PI * 0.95, Math.PI * 1.85); g.stroke();
      } else if (v.chapeu === 'soldador') {
        poly(g, [-11, hy - 6, 12, hy - 9, 11, hy - 17, -9, hy - 15]); pinta(g, C('#5c6270'));
        rr(g, -2, hy - 15, 9, 4, 1); pinta(g, C('#2a2f3a'));
      }
      if (v.chapeu === 'capacete') { g.lineWidth = 2; g.beginPath(); g.moveTo(5, hy + 7); g.lineTo(9, hy + 6); g.stroke(); }
      break;
    }
    case 'rato': {
      circ(g, -6, hy - 11, 6.5); pinta(g, C(v.pele)); circ(g, -6, hy - 11, 3.4); g.fillStyle = C('#e89aa8'); g.fill();
      circ(g, 3, hy - 13, 6.5); pinta(g, C(v.pele)); circ(g, 3, hy - 13, 3.4); g.fillStyle = C('#e89aa8'); g.fill();
      circ(g, 0, hy, 10.5); pinta(g, C(v.pele));
      elip(g, 9, hy + 3, 8, 5.2); pinta(g, C(tom(v.pele, 0.2)));
      circ(g, 16.5, hy + 2, 2.6); pinta(g, C('#e86a85'));
      rr(g, 7, hy + 7, 3, 4, 1); pinta(g, C('#ffffff')); rr(g, 10, hy + 7, 3, 4, 1); pinta(g, C('#ffffff'));
      rr(g, -6, hy - 4.5, 21, 6.5, 3); pinta(g, C('#1c1726'));
      g.fillStyle = '#fff'; circ(g, 4, hy - 1.5, 1.6); g.fill(); circ(g, 10, hy - 1.5, 1.6); g.fill();
      g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, hy - 8); g.lineTo(6, hy - 5.5); g.moveTo(8, hy - 5.5); g.lineTo(13, hy - 8); g.stroke();
      g.lineWidth = 1; g.beginPath(); g.moveTo(13, hy + 3); g.lineTo(21, hy + 1); g.moveTo(13, hy + 5); g.lineTo(21, hy + 6); g.stroke();
      // bandana
      g.lineWidth = 2.4; g.beginPath(); g.arc(0, hy, 10.5, Math.PI * 1.15, Math.PI * 1.75); g.lineTo(-3, hy - 6); g.closePath(); pinta(g, C(v.detalhe));
      poly(g, [-9, hy - 5, -16, hy - 2, -14, hy + 2]); pinta(g, C(v.detalhe));
      break;
    }
    case 'javali': {
      poly(g, [-10, hy - 8, -8, hy - 20, -2, hy - 11]); pinta(g, C(tom(v.pele, -0.2)));
      circ(g, 0, hy, 13); pinta(g, C(v.pele));
      // moicano
      poly(g, [-12, hy - 4, -10, hy - 18, -6, hy - 12, -3, hy - 21, 1, hy - 13, 5, hy - 20, 7, hy - 11]); pinta(g, C('#1c1726'));
      elip(g, 11, hy + 4, 7.5, 6); pinta(g, C('#c98f7a'));
      g.fillStyle = CONTORNO; elip(g, 9, hy + 3, 1.2, 2); g.fill(); elip(g, 13.5, hy + 3, 1.2, 2); g.fill();
      // presas
      g.lineWidth = 2; poly(g, [5, hy + 8, 9, hy + 8, 5, hy - 1]); pinta(g, C('#fffbe8'));
      poly(g, [12, hy + 9, 16, hy + 9, 15, hy]); pinta(g, C('#fffbe8'));
      // olhos pequenos vermelhos
      g.lineWidth = 1.6; circ(g, 2.5, hy - 3, 2.4); pinta(g, C('#ffde59')); circ(g, 8, hy - 3.5, 2.4); pinta(g, C('#ffde59'));
      g.fillStyle = CONTORNO; circ(g, 3.2, hy - 3, 1.1); g.fill(); circ(g, 8.7, hy - 3.5, 1.1); g.fill();
      g.lineWidth = 3; g.beginPath(); g.moveTo(-1, hy - 8.5); g.lineTo(4.5, hy - 5.5); g.moveTo(6, hy - 6); g.lineTo(11.5, hy - 9); g.stroke();
      // cicatriz
      g.lineWidth = 1.5; g.strokeStyle = C('#3b2a22'); g.beginPath(); g.moveTo(-6, hy + 1); g.lineTo(-2, hy + 7); g.moveTo(-6, hy + 4); g.lineTo(-3, hy + 3); g.stroke();
      g.strokeStyle = CONTORNO;
      break;
    }
    case 'macaco': {
      circ(g, -9, hy - 1, 5); pinta(g, C(v.pele)); circ(g, -9, hy - 1, 2.5); g.fillStyle = C(v.rosto); g.fill();
      circ(g, 0, hy, 11.5); pinta(g, C(v.pele));
      g.lineWidth = 2; g.beginPath(); g.ellipse(5, hy + 1, 8, 8.5, 0, 0, Math.PI * 2); pinta(g, C(v.rosto));
      olhos(g, C, 2.5, 8.5, hy - 1.5);
      g.lineWidth = 2; g.beginPath(); g.arc(6, hy + 4, 4, 0.2, Math.PI - 0.4); g.stroke();
      // boné virado
      g.lineWidth = 2.4; g.beginPath(); g.arc(0, hy - 2, 11.5, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); pinta(g, C(v.corpo));
      rr(g, -18, hy - 7, 10, 4, 2); pinta(g, C(v.corpo));
      break;
    }
    case 'toupeira': {
      circ(g, 0, hy, 11.5); pinta(g, C(v.pele));
      elip(g, 12, hy + 3, 6.5, 4); pinta(g, C('#f09aa8'));
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(13, hy + 7); g.lineTo(19, hy + 9); g.moveTo(12, hy + 8); g.lineTo(16, hy + 12); g.stroke();
      g.lineWidth = 2.4;
      rr(g, -10, hy - 6, 22, 5, 2); pinta(g, C('#3b3b3b'));
      circ(g, 3, hy - 3.5, 4); pinta(g, C('#7fe0ff')); circ(g, 10, hy - 3.5, 4); pinta(g, C('#7fe0ff'));
      g.fillStyle = 'rgba(255,255,255,0.8)'; circ(g, 2, hy - 5, 1.3); g.fill(); circ(g, 9, hy - 5, 1.3); g.fill();
      // capacete de mineiro
      g.beginPath(); g.arc(0, hy - 4, 12, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); pinta(g, C('#f2c230'));
      rr(g, 2, hy - 18, 7, 6, 2); pinta(g, C('#cfd6dc'));
      g.fillStyle = 'rgba(255,240,150,0.85)'; circ(g, 5.5, hy - 15, 2.3); g.fill();
      break;
    }
    case 'sapo': {
      elip(g, 2, hy + 1, 14, 10); pinta(g, C(v.pele));
      circ(g, -4, hy - 9, 5.5); pinta(g, C(v.pele)); circ(g, 7, hy - 10, 5.5); pinta(g, C(v.pele));
      g.lineWidth = 1.8; circ(g, -3.5, hy - 9.5, 3.4); pinta(g, C('#ffffff')); circ(g, 7.5, hy - 10.5, 3.4); pinta(g, C('#ffffff'));
      g.fillStyle = CONTORNO; circ(g, -2.4, hy - 9, 1.6); g.fill(); circ(g, 8.6, hy - 10, 1.6); g.fill();
      g.lineWidth = 3; g.beginPath(); g.moveTo(-8, hy - 15); g.lineTo(-1, hy - 13); g.moveTo(4, hy - 14); g.lineTo(11, hy - 16.5); g.stroke();
      g.lineWidth = 2.2; g.beginPath(); g.moveTo(-4, hy + 4); g.quadraticCurveTo(6, hy + 9, 15, hy + 2); g.stroke();
      // faixa de médico
      rr(g, -12, hy - 4, 27, 5, 2); pinta(g, C('#ffffff'));
      g.fillStyle = C('#e0413a'); g.fillRect(2, hy - 3.5, 2, 4); g.fillRect(1, hy - 2.5, 4, 2);
      break;
    }
  }
}
function arma(g, v, C, a, u) {
  const sx = 6, sy = -27;
  const ang = -0.3 - a * 1.6;
  let hx = sx + Math.cos(ang + 1.0) * 11, hy = sy + Math.sin(ang + 1.0) * 11;
  g.strokeStyle = CONTORNO; g.lineWidth = 2.6;
  switch (v.arma) {
    case 'escudo': {
      braco(g, sx, sy, 12 + a * 6, -20, C(v.pele), C(v.corpo));
      const x = 10 + a * 7;
      rr(g, x, -38, 13, 30, 6); pinta(g, C('#7d8aa3'));
      rr(g, x + 2, -35, 9, 24, 4); pinta(g, C(TIMES[u.time].cor));
      g.save(); g.translate(x + 6.5, -23); emblema(g, AZUL, 0, 0, 7, C('#ffd23f')); g.restore();
      return;
    }
    case 'adagas': {
      hx = 13 + a * 6; hy = -21 - a * 4;
      braco(g, sx, sy, hx, hy, C(v.pele), C(v.corpo));
      g.save(); g.translate(hx, hy); g.rotate(-0.9 + a * 1.2);
      poly(g, [0, -2, 15, -1, 18, 0, 15, 1.5, 0, 2]); pinta(g, C('#e3e8ee'));
      rr(g, -4, -3, 5, 6, 1.5); pinta(g, C('#5a3a22'));
      g.restore();
      return;
    }
    case 'besta': {
      braco(g, sx, sy, 13, -24, C(v.pele), C(v.corpo));
      g.save(); g.translate(13 - a * 3, -25);
      rr(g, -6, -2, 22, 5, 2); pinta(g, C('#7a4a26'));
      g.beginPath(); g.moveTo(10, -10); g.quadraticCurveTo(16, -1, 10, 9); g.lineWidth = 3.5; g.stroke(); g.lineWidth = 2; g.strokeStyle = C('#b9845a'); g.stroke();
      g.strokeStyle = CONTORNO; g.lineWidth = 1; g.beginPath(); g.moveTo(10, -10); g.lineTo(2 - a * 3, 0); g.lineTo(10, 9); g.stroke();
      g.restore();
      return;
    }
    case 'chave': {
      braco(g, sx, sy, hx, hy, C(v.pele), C(v.corpo));
      g.save(); g.translate(hx, hy); g.rotate(ang + 0.4);
      rr(g, -2, -18, 5, 20, 2); pinta(g, C('#a4adbb'));
      g.beginPath(); g.arc(0.5, -20, 6, 0.6, Math.PI * 2 - 0.9); g.lineWidth = 2.6; g.fillStyle = C('#a4adbb'); g.fill(); g.stroke();
      g.restore();
      return;
    }
    case 'marreta': {
      const ang2 = -1.9 + a * 2.6;
      g.save(); g.translate(4, -26); g.rotate(ang2);
      rr(g, -2.5, -4, 5, 34, 2); pinta(g, C('#7a4a26'));
      rr(g, -11, 24, 22, 13, 3); pinta(g, C('#5d6170'));
      g.fillStyle = C('#8a90a2'); g.fillRect(-9, 26, 18, 3);
      g.restore();
      braco(g, sx, sy, 4 + Math.cos(ang2 + 1.57) * 10, -26 + Math.sin(ang2 + 1.57) * 10, C(v.pele), C(v.corpo));
      return;
    }
    case 'estilingue': {
      braco(g, sx, sy, 14, -27, C(v.pele), C(v.corpo));
      g.save(); g.translate(14, -27);
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -1); g.lineTo(-4, -9); g.moveTo(0, -1); g.lineTo(5, -9); g.stroke();
      g.lineWidth = 2; g.strokeStyle = C('#8a5a32'); g.stroke();
      g.strokeStyle = '#d24a3a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-4, -9); g.lineTo(-8 + a * 6, -4); g.lineTo(5, -9); g.stroke();
      g.restore();
      return;
    }
    case 'dinamite': {
      hx = 12 + a * 4; hy = -24 - a * 8;
      braco(g, sx, sy, hx, hy, C(v.pele), C(v.corpo));
      g.save(); g.translate(hx, hy); g.rotate(-0.3);
      rr(g, -3, -12, 7, 15, 2); pinta(g, C('#d9372e'));
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(0.5, -12); g.quadraticCurveTo(3, -16, 1, -19); g.stroke();
      estrela(g, 1, -20, 3 + Math.random() * 2, '#ffcf3a');
      g.restore();
      // cinturão de bananas de dinamite
      g.lineWidth = 2; for (let k = 0; k < 3; k++) { rr(g, -10 + k * 6, -20, 4, 8, 1); pinta(g, C('#d9372e')); }
      return;
    }
    case 'maleta': {
      braco(g, sx, sy, 11, -16, C(v.pele), C(v.corpo));
      rr(g, 7, -17, 16, 12, 3); pinta(g, C('#ffffff'));
      g.fillStyle = C('#e0413a'); g.fillRect(13.5, -15, 3, 8); g.fillRect(11, -12.5, 8, 3);
      return;
    }
  }
}
function estrela(g, x, y, r, cor) {
  g.fillStyle = cor; g.beginPath();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr2 = k % 2 ? r * 0.4 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  g.closePath(); g.fill();
}

// ---------------------------------------------------------------------
//  Torres
// ---------------------------------------------------------------------
function angTela(dx, dy) { return Math.atan2((dx + dy) * HH, (dx - dy) * HW); }
function desenharTorre(g, tr, px, py, t, fantasma) {
  const time = TIMES[tr.time], fl = tr.flash > 0 && !fantasma;
  const C = c => fl ? '#ffffff' : c;
  g.strokeStyle = CONTORNO; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
  if (!fantasma) { g.fillStyle = 'rgba(0,0,0,0.25)'; elip(g, px, py + 2, 26, 13); g.fill(); }
  if (tr.tipo === 'mini') {
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(px, py - 12); g.lineTo(px - 9, py + 2); g.moveTo(px, py - 12); g.lineTo(px + 9, py + 2); g.moveTo(px, py - 12); g.lineTo(px, py + 4); g.stroke();
    rr(g, px - 8, py - 22, 16, 11, 4); pinta(g, C(time.cor));
    g.save(); g.translate(px, py - 17); g.rotate(tr.ang || 0); rr(g, 2, -2.5, 14, 5, 2); pinta(g, C('#3a3f4c')); g.restore();
    return;
  }
  if (tr.tipo === 'muralha') {
    caixaIso(g, px, py, 28, 38, C('#b8b2c4'), C('#8a8497'), C('#6f697c'));
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(28,23,38,0.5)';
    for (let k = 1; k < 3; k++) { const y = py - k * 12.6; g.beginPath(); g.moveTo(px - 28, y); g.lineTo(px, y + 14); g.lineTo(px + 28, y); g.stroke(); }
    g.beginPath(); g.moveTo(px - 14, py - 31 + 7); g.lineTo(px - 14, py - 19 + 7); g.moveTo(px + 14, py - 19 + 7); g.lineTo(px + 14, py - 7 + 7); g.stroke();
    g.fillStyle = C(time.cor); g.strokeStyle = CONTORNO; g.lineWidth = 2;
    poly(g, [px - 6, py - 52, px + 6, py - 46, px + 6, py - 36, px - 6, py - 42]); pinta(g, C(time.cor));
    return;
  }
  // base de pedra comum
  caixaIso(g, px, py, 24, 16, C('#a9a3b6'), C('#7d778a'), C('#655f71'));
  g.lineWidth = 2; poly(g, [px - 24, py - 9, px, py + 3, px + 24, py - 9, px + 24, py - 5, px, py + 7, px - 24, py - 5]); g.fillStyle = C(time.cor); g.fill();
  g.lineWidth = 3;
  const topo = py - 16;
  switch (tr.tipo) {
    case 'canhao': {
      rr(g, px - 11, topo - 10, 22, 12, 4); pinta(g, C('#5a5e6e'));
      circ(g, px, topo - 14, 12); pinta(g, C('#3d4150'));
      g.save(); g.translate(px, topo - 14); g.rotate(tr.ang || 0);
      const rec = tr.recuo > 0 ? tr.recuo * 6 : 0;
      rr(g, 2 - rec, -6, 22, 12, 4); pinta(g, C('#2b2e39'));
      rr(g, 20 - rec, -7.5, 6, 15, 2); pinta(g, C('#4a4f60'));
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.3)'; circ(g, px - 4, topo - 19, 3.5); g.fill();
      break;
    }
    case 'gelo': {
      const b = Math.sin(t * 2 + tr.id) * 2;
      poly(g, [px, topo - 46 + b, px + 11, topo - 26 + b, px + 7, topo - 2, px - 7, topo - 2, px - 11, topo - 26 + b]); pinta(g, C('#9fe6ff'));
      g.lineWidth = 2; poly(g, [px, topo - 46 + b, px + 3, topo - 24 + b, px, topo - 2, px - 7, topo - 2, px - 11, topo - 26 + b]); g.fillStyle = C('#d8f6ff'); g.fill();
      g.lineWidth = 3; poly(g, [px, topo - 46 + b, px + 11, topo - 26 + b, px + 7, topo - 2, px - 7, topo - 2, px - 11, topo - 26 + b]); g.stroke();
      for (let k = 0; k < 2; k++) { const a = t * 1.5 + k * Math.PI; estrela(g, px + Math.cos(a) * 16, topo - 26 + Math.sin(a) * 6, 3, '#e8fbff'); }
      break;
    }
    case 'tesla': {
      rr(g, px - 4, topo - 34, 8, 34, 3); pinta(g, C('#5a5e6e'));
      for (let k = 0; k < 3; k++) { elip(g, px, topo - 8 - k * 9, 10 - k * 1.5, 4); pinta(g, C('#d9822b')); }
      circ(g, px, topo - 40, 8); pinta(g, C('#8fe3ff'));
      g.fillStyle = 'rgba(143,227,255,' + (0.25 + 0.2 * Math.sin(t * 10)) + ')'; circ(g, px, topo - 40, 14); g.fill();
      g.fillStyle = '#ffffff'; circ(g, px - 2, topo - 42, 2.5); g.fill();
      break;
    }
    case 'radar': {
      rr(g, px - 3.5, topo - 24, 7, 24, 3); pinta(g, C('#5a5e6e'));
      const a = tr.ang || 0, s = Math.cos(a);
      g.save(); g.translate(px, topo - 28);
      elip(g, 0, 0, Math.max(3, Math.abs(s) * 16), 12); pinta(g, C('#e6e9ef'));
      elip(g, 0, 0, Math.max(1.5, Math.abs(s) * 9), 7); g.fillStyle = C('#b8bfcc'); g.fill();
      g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * 14, -4); g.stroke();
      circ(g, Math.sin(a) * 14, -4, 3); pinta(g, C(time.cor));
      g.restore();
      break;
    }
    case 'cura': {
      const b = Math.sin(t * 3 + tr.id) * 3;
      rr(g, px - 9, topo - 10, 18, 10, 3); pinta(g, C('#7a4a26'));
      g.fillStyle = 'rgba(120,255,140,0.25)'; circ(g, px, topo - 30 + b, 17); g.fill();
      g.save(); g.translate(px, topo - 30 + b);
      poly(g, [-4, -13, 4, -13, 4, -4, 13, -4, 13, 4, 4, 4, 4, 13, -4, 13, -4, 4, -13, 4, -13, -4, -4, -4]); pinta(g, C('#4fd16a'));
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(-2, -11, 3, 8);
      g.restore();
      break;
    }
  }
}

// ---------------------------------------------------------------------
//  Bandeira
// ---------------------------------------------------------------------
function desenharBandeira(g, b, px, py, t) {
  const tm = TIMES[b.time];
  g.strokeStyle = CONTORNO; g.lineJoin = 'round';
  if (b.caida) {
    g.fillStyle = 'rgba(0,0,0,0.25)'; elip(g, px, py, 16, 8); g.fill();
    g.lineWidth = 3; g.beginPath(); g.moveTo(px - 18, py - 2); g.lineTo(px + 18, py - 10); g.stroke();
    poly(g, [px + 18, py - 10, px + 2, py - 22, px - 2, py - 10]); g.lineWidth = 2.5; pinta(g, tm.cor);
    // anel de tempo
    g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(px, py - 34, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (b.tCaida / 12)); g.stroke();
    return;
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; elip(g, px, py, 12, 6); g.fill();
  g.lineWidth = 3;
  rr(g, px - 2.5, py - 92, 5, 92, 2); pinta(g, '#d9d4c7');
  circ(g, px, py - 94, 5); pinta(g, '#ffd23f');
  g.lineWidth = 2.6;
  const pts = [];
  const L = 44, A = 28;
  for (let k = 0; k <= 8; k++) { const f = k / 8; pts.push(px + 2 + f * L, py - 90 + Math.sin(t * 6 - f * 4) * 4 * f); }
  for (let k = 8; k >= 0; k--) { const f = k / 8; pts.push(px + 2 + f * L, py - 90 + A + Math.sin(t * 6 - f * 4) * 4 * f); }
  poly(g, pts); pinta(g, tm.cor);
  emblema(g, b.time, px + 24, py - 76 + Math.sin(t * 6 - 2) * 2, 8, b.time === AZUL ? '#ffd23f' : '#ffffff');
}

// retrato para menu/HUD
function desenharRetrato(cv, cls, time) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const u = { c: CLASSES[cls], time, vx: 0, vy: 0, walk: 0, face: 1, atkAnim: 0, flash: 0, atordoado: 0, invuln: 0, id: 1, carregando: null };
  g.save();
  const s = cv.width / 64;
  g.scale(s, s);
  desenharUnidade(g, u, 30, 62 + (CLASSES[cls].esc > 1.1 ? 6 : 0), 0, true);
  g.restore();
}
function desenharIconeTorre(cv, tipo) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  g.save(); const s = cv.width / 64; g.scale(s, s);
  desenharTorre(g, { tipo, time: AZUL, id: 3, ang: -0.5, flash: 0 }, 32, tipo === 'muralha' ? 46 : 52, 0.6, true);
  g.restore();
}
