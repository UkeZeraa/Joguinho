// DESENHOS — tudo é pintado por código e guardado em cache (rápido mesmo com centenas de inimigos).
// Para um visual novo de inimigo, crie uma função em LOOKS e os olhos em EYES.
import { TAU } from '../core/util.js';

const FRAMES = 6;
const BODY = '#120d1c';

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

// Cada look desenha a criatura de frente, centrada em (0,0), com raio r e fase p (0..1)
export const LOOKS = {
  moth(g, r, p, rim) {
    const f = 0.45 + 0.55 * Math.abs(Math.sin(p * TAU));
    for (const s of [-1, 1]) {
      g.save(); g.scale(s * f, 1);
      g.beginPath(); g.ellipse(r * 0.75, -r * 0.25, r * 0.8, r * 0.55, -0.4, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(r * 0.55, r * 0.45, r * 0.5, r * 0.38, 0.5, 0, TAU); g.fill(); g.stroke();
      g.restore();
      g.beginPath(); g.moveTo(s * r * 0.12, -r * 0.5); g.quadraticCurveTo(s * r * 0.3, -r * 1.1, s * r * 0.55, -r * 1.05); g.stroke();
    }
    g.beginPath(); g.ellipse(0, 0, r * 0.28, r * 0.75, 0, 0, TAU); g.fill(); g.stroke();
  },
  bat(g, r, p) {
    const f = Math.sin(p * TAU);
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * r * 0.3, -r * 0.2);
      g.lineTo(s * r * 1.3, -r * (0.5 + f * 0.5));
      g.lineTo(s * r * 1.15, r * 0.25); g.quadraticCurveTo(s * r * 0.95, r * 0.05, s * r * 0.8, r * 0.35);
      g.quadraticCurveTo(s * r * 0.6, r * 0.1, s * r * 0.45, r * 0.4); g.lineTo(s * r * 0.3, r * 0.3); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(s * r * 0.15, -r * 0.45); g.lineTo(s * r * 0.4, -r * 0.95); g.lineTo(s * r * 0.45, -r * 0.35); g.fill();
    }
    g.beginPath(); g.ellipse(0, 0, r * 0.45, r * 0.55, 0, 0, TAU); g.fill(); g.stroke();
  },
  beetle(g, r, p) {
    const w = Math.sin(p * TAU) * 0.25;
    g.lineWidth = r * 0.12;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const y = (i - 1) * r * 0.45, k = (i % 2 ? w : -w) * s;
      g.beginPath(); g.moveTo(s * r * 0.5, y); g.lineTo(s * r * 1.05, y + r * (k - 0.1)); g.lineTo(s * r * 1.2, y + r * (k + 0.25)); g.stroke();
    }
    g.lineWidth = Math.max(1, r * 0.08);
    g.beginPath(); g.ellipse(0, r * 0.1, r * 0.75, r * 0.9, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -r * 0.8, r * 0.42, r * 0.3, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -r * 0.55); g.lineTo(0, r * 0.95); g.stroke();
  },
  spider(g, r, p) {
    g.lineWidth = r * 0.1;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.55, k = Math.sin(p * TAU + i * 1.7) * 0.15;
      const kx = Math.cos(a) * r * 0.9 * s, ky = Math.sin(a) * r * 0.9 - r * 0.5;
      g.beginPath(); g.moveTo(s * r * 0.3, 0); g.lineTo(kx, ky + k * r); g.lineTo(kx * 1.45, ky + r * (0.9 + k)); g.stroke();
    }
    g.lineWidth = Math.max(1, r * 0.08);
    g.beginPath(); g.arc(0, r * 0.45, r * 0.6, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(0, -r * 0.2, r * 0.42, 0, TAU); g.fill(); g.stroke();
  },
  frog(g, r, p) {
    const sq = 1 + Math.sin(p * TAU) * 0.05;
    for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(s * r * 0.85, r * 0.6, r * 0.45, r * 0.25, s * 0.3, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.arc(s * r * 0.42, -r * 0.55, r * 0.3, 0, TAU); g.fill(); g.stroke();
    }
    g.beginPath(); g.ellipse(0, r * 0.1, r * 0.95 * sq, r * 0.72 / sq, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.45, r * 0.2); g.quadraticCurveTo(0, r * 0.4, r * 0.45, r * 0.2); g.stroke();
  },
  mushroom(g, r, p, rim) {
    const b = Math.sin(p * TAU) * 0.04;
    g.beginPath(); g.moveTo(-r * 0.3, 0); g.lineTo(-r * 0.36, r * 0.95); g.lineTo(r * 0.36, r * 0.95); g.lineTo(r * 0.3, 0); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -r * 0.05, r * (1 + b), r * (0.75 - b), 0, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = rim; g.globalAlpha = 0.35;
    for (const [x, y, s] of [[-0.5, -0.35, 0.15], [0.1, -0.55, 0.12], [0.55, -0.3, 0.14]]) { g.beginPath(); g.arc(x * r, y * r, s * r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  },
  wisp(g, r, p) {
    const w = Math.sin(p * TAU);
    g.beginPath(); g.arc(0, -r * 0.2, r * 0.7, Math.PI, 0);
    g.quadraticCurveTo(r * 0.75, r * 0.6, r * (0.3 + w * 0.15), r * 1.1);
    g.quadraticCurveTo(0, r * 0.7, -r * (0.3 - w * 0.15), r * 1.2);
    g.quadraticCurveTo(-r * 0.75, r * 0.6, -r * 0.7, -r * 0.2); g.fill(); g.stroke();
  },
  slime(g, r, p, rim) {
    const s = 1 + Math.sin(p * TAU) * 0.08;
    g.beginPath(); g.moveTo(-r * s, r * 0.7);
    g.bezierCurveTo(-r * s, -r * 0.9 / s, r * s, -r * 0.9 / s, r * s, r * 0.7); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = rim; g.globalAlpha = 0.25; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.1, r * 0.15, r * 0.25, -0.4, 0, TAU); g.fill(); g.globalAlpha = 1;
  },
  owl(g, r, p, rim) {
    const f = Math.sin(p * TAU) * 0.15;
    for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(s * r * 0.85, r * 0.1, r * 0.35, r * 0.75, s * (0.35 + f), 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(s * r * 0.25, -r * 0.6); g.lineTo(s * r * 0.75, -r * 1.15); g.lineTo(s * r * 0.7, -r * 0.45); g.fill(); g.stroke();
    }
    g.beginPath(); g.ellipse(0, 0, r * 0.8, r * 0.95, 0, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = rim; g.globalAlpha = 0.3;
    for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) {
      g.beginPath(); g.arc(j * r * 0.25, r * (0.2 + i * 0.22), r * 0.09, 0, Math.PI); g.stroke();
    }
    g.globalAlpha = 1; g.strokeStyle = rim;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.3, -r * 0.3, r * 0.26, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(-r * 0.08, -r * 0.1); g.lineTo(0, r * 0.08); g.lineTo(r * 0.08, -r * 0.1); g.fill();
  },
  shadow(g, r, p) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + Math.sin(p * TAU + i) * 0.2, l = r * (1.15 + Math.sin(p * TAU * 2 + i * 2) * 0.12);
      g.beginPath(); g.moveTo(Math.cos(a - 0.25) * r * 0.6, Math.sin(a - 0.25) * r * 0.6);
      g.quadraticCurveTo(Math.cos(a + 0.3) * l, Math.sin(a + 0.3) * l, Math.cos(a) * l * 1.1, Math.sin(a) * l * 1.1);
      g.quadraticCurveTo(Math.cos(a - 0.1) * r * 0.8, Math.sin(a - 0.1) * r * 0.8, Math.cos(a + 0.25) * r * 0.6, Math.sin(a + 0.25) * r * 0.6);
      g.fill(); g.stroke();
    }
    g.beginPath(); g.arc(0, 0, r * 0.78, 0, TAU); g.fill(); g.stroke();
  },
};

// Posição dos olhos (em unidades de r) — desenhados por cima da escuridão, brilhando
export const EYES = {
  moth: [[-0.1, -0.5], [0.1, -0.5]], bat: [[-0.17, -0.1], [0.17, -0.1]], beetle: [[-0.18, -0.85], [0.18, -0.85]],
  spider: [[-0.15, -0.3], [0.15, -0.3], [-0.28, -0.15], [0.28, -0.15]], frog: [[-0.42, -0.58], [0.42, -0.58]],
  mushroom: [[-0.15, 0.35], [0.15, 0.35]], wisp: [[-0.25, -0.25], [0.25, -0.25]], slime: [[-0.3, 0.05], [0.3, 0.05]],
  owl: [[-0.3, -0.3], [0.3, -0.3]], shadow: [[-0.3, -0.15], [0.3, -0.15], [0, -0.42]],
};

const cache = new Map();
// Quadro pronto de um inimigo: {img, s} onde s é a metade do tamanho da imagem
export function enemyFrame(look, r, rim, phase, white, elite) {
  const fr = Math.floor(((phase % 1) + 1) % 1 * FRAMES);
  const key = look + '|' + r + '|' + rim + '|' + fr + '|' + (white ? 1 : 0) + '|' + (elite ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const s = Math.ceil(r * 1.8 + 6);
  const cv = mk(s * 2, s * 2), g = cv.getContext('2d');
  g.translate(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const edge = elite ? '#ffd84d' : rim;
  g.fillStyle = white ? '#ffffff' : BODY;
  g.strokeStyle = white ? '#ffffff' : edge;
  g.lineWidth = Math.max(1.2, r * 0.08);
  g.globalAlpha = 1;
  if (!white) { g.shadowColor = edge; g.shadowBlur = elite ? 10 : 4; }
  const draw = LOOKS[look] || LOOKS.slime;
  g.save(); draw(g, r, fr / FRAMES, white ? '#fff' : edge); g.restore();
  c = { img: cv, s };
  if (cache.size > 1500) cache.clear();
  cache.set(key, c);
  return c;
}

// Luz branca suave (usada para "furar" a escuridão)
export const LIGHT = (() => {
  const c = mk(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return c;
})();

// Brilho colorido (somado na tela) — um por cor
const glowCache = new Map();
export function glow(color) {
  let c = glowCache.get(color);
  if (c) return c;
  c = mk(64, 64);
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, color); gr.addColorStop(0.5, color + '55'); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowCache.set(color, c);
  return c;
}

// O vagalume do jogador (desenhado direto, é um só)
export function drawFirefly(g, x, y, t, color, face, hurt) {
  const flap = Math.sin(t * 38) * 0.5 + 0.5;
  g.save(); g.translate(x, y); g.scale(face < 0 ? -1 : 1, 1);
  g.globalAlpha = 0.55; g.fillStyle = '#dfe9ff';
  g.beginPath(); g.ellipse(-2, -9, 9, 4 + flap * 3, -0.7 - flap * 0.4, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(2, -9, 8, 3 + flap * 3, 0.7 + flap * 0.4, 0, TAU); g.fill();
  g.globalAlpha = 1;
  g.fillStyle = hurt ? '#ff6b6b' : '#2a2238';
  g.beginPath(); g.ellipse(0, 0, 9, 6, 0, 0, TAU); g.fill();
  g.fillStyle = color;
  g.beginPath(); g.ellipse(-7, 1, 7, 6, 0, 0, TAU); g.fill();
  g.fillStyle = '#1a1424'; g.beginPath(); g.arc(8, -1, 5, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(10, -2, 1.8, 0, TAU); g.fill();
  g.strokeStyle = '#1a1424'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(10, -5); g.quadraticCurveTo(14, -12, 17, -11); g.stroke();
  g.beginPath(); g.moveTo(8, -5); g.quadraticCurveTo(9, -13, 12, -14); g.stroke();
  g.restore();
}

// Decoração do chão — sprites pequenos pintados uma vez por mapa
const decoCache = new Map();
export function decor(type, tint, v) {
  const key = type + tint + v;
  let c = decoCache.get(key);
  if (c) return c;
  const S = type === 'arvore' ? 150 : type === 'tronco' || type === 'poca' ? 70 : 34;
  c = mk(S, S); c.s = S / 2;
  const g = c.getContext('2d'); g.translate(S / 2, S / 2);
  g.lineCap = 'round';
  const shade = (a) => { g.globalAlpha = a; };
  switch (type) {
    case 'grama': g.strokeStyle = tint; g.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 3; g.beginPath(); g.moveTo(x, 8); g.quadraticCurveTo(x + (i - 2), 0, x + (i - 2) * 2.2, -6 - (i % 2) * 4); g.stroke(); } break;
    case 'junco': g.strokeStyle = tint; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 4; g.beginPath(); g.moveTo(x, 14); g.lineTo(x + (i - 1.5), -12); g.stroke(); }
      g.fillStyle = '#3a2d22'; g.fillRect(-7, -14, 3, 7); g.fillRect(3, -12, 3, 7); break;
    case 'flor': g.fillStyle = ['#ff9bd2', '#ffe27a', '#9ef0ff', '#c9b6ff'][v % 4]; shade(0.8);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.arc(Math.cos(a) * 4, Math.sin(a) * 4, 3, 0, TAU); g.fill(); }
      shade(1); g.fillStyle = '#fff6c0'; g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.fill(); break;
    case 'cogu': g.fillStyle = '#d8d0c0'; g.fillRect(-2, 0, 4, 8);
      g.fillStyle = ['#7fe3ff', '#b8ffb0', '#ff9bd2'][v % 3]; g.beginPath(); g.ellipse(0, 0, 7, 5, 0, Math.PI, TAU); g.fill(); break;
    case 'pedra': g.fillStyle = '#2b3138'; g.beginPath(); g.ellipse(0, 2, 11, 7, 0, 0, TAU); g.fill();
      g.fillStyle = '#3b444d'; g.beginPath(); g.ellipse(-2, 0, 7, 4, 0, 0, TAU); g.fill(); break;
    case 'tronco': g.fillStyle = '#2a1e16'; g.save(); g.rotate((v % 7) * 0.4); g.fillRect(-26, -7, 52, 14);
      g.fillStyle = '#4a3626'; g.beginPath(); g.ellipse(26, 0, 4, 7, 0, 0, TAU); g.fill();
      g.fillStyle = tint; shade(0.6); g.fillRect(-14, -7, 10, 4); g.restore(); break;
    case 'poca': g.fillStyle = '#0a1a22'; g.beginPath(); g.ellipse(0, 0, 30, 15, 0, 0, TAU); g.fill();
      g.strokeStyle = '#3d6f7a'; shade(0.5); g.lineWidth = 1.5; g.beginPath(); g.ellipse(-5, -3, 16, 6, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); break;
    case 'vitoria': g.fillStyle = '#1f5a3a'; g.beginPath(); g.arc(0, 0, 12, 0.3, TAU - 0.1); g.lineTo(0, 0); g.fill();
      if (v % 3 === 0) { g.fillStyle = '#ffc6f0'; g.beginPath(); g.arc(3, -2, 3.5, 0, TAU); g.fill(); } break;
    case 'arvore':
      shade(0.95);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU + v, d = i ? 32 : 0;
        g.fillStyle = i % 2 ? '#071009' : '#0a160d';
        g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, i ? 34 : 44, 0, TAU); g.fill();
      }
      shade(0.25); g.fillStyle = tint; g.beginPath(); g.arc(-14, -16, 26, 0, TAU); g.fill(); break;
  }
  decoCache.set(key, c);
  return c;
}
