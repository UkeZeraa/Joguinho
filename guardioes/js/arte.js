// Arte 2D dos personagens: pintura vetorial com contorno, sombreamento e brilho,
// animada quadro a quadro. Cada personagem vira uma folha de sprites (8 quadros).
// Espaço de desenho: 256 x 256, pés em (128, 246), olhando para a direita.

export const QUADRO = 192;          // pixels por quadro na textura
const D = 256;
const PI = Math.PI, TAU = PI * 2;

// ------------------------------------------------------------------ cores
function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hex(r, g, b) { return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); }
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return hex(...A.map((v, i) => Math.round(v + (B[i] - v) * t))); }
const L = (h, t) => mix(h, '#fff6dc', t);   // luz quente
const S = (h, t) => mix(h, '#1d1033', t);   // sombra arroxeada
const OL = '#1a1024';

// ------------------------------------------------------------------ primitivas
function contorno(c, fill, lw = 5) {
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.lineWidth = lw; c.strokeStyle = OL; c.stroke();
  c.fillStyle = fill; c.fill();
}
function gl(c, x0, y0, x1, y1, cols) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k));
  return g;
}
function gr(c, x, y, r, base, ox = -0.35, oy = -0.4, forca = 0.38) {
  const g = c.createRadialGradient(x + ox * r, y + oy * r, r * 0.08, x, y, r * 1.08);
  g.addColorStop(0, L(base, forca)); g.addColorStop(0.55, base); g.addColorStop(1, S(base, forca));
  return g;
}
const sombreado = (c, x0, y0, x1, y1, base, f = 0.3) => gl(c, x0, y0, x1, y1, [L(base, f), base, S(base, f + 0.05)]);
function el(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(rx, 0.1), Math.max(ry, 0.1), rot, 0, TAU); }
function cap(c, x0, y0, x1, y1, r0, r1 = r0) {
  const a = Math.atan2(y1 - y0, x1 - x0), n = a + PI / 2;
  c.beginPath(); c.arc(x0, y0, r0, n, n + PI); c.arc(x1, y1, r1, n + PI, n + TAU); c.closePath();
}
function poli(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
function brilho(c, x, y, r, cor, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, cor); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
}
function reflexo(c, x, y, rx, ry, a = 0.55, rot = -0.5) {
  c.save(); c.globalAlpha = a; el(c, x, y, rx, ry, rot); c.fillStyle = '#ffffff'; c.fill(); c.restore();
}
function linha(c, cor, lw, f) { c.beginPath(); f(); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = cor; c.stroke(); }

// ------------------------------------------------------------------ poses
const andar = t => { const s = Math.sin(t * TAU), k = Math.cos(t * TAU); return { bob: Math.abs(k) * 4, lA: s * 0.55, lB: -s * 0.55, aA: -s * 0.45, aB: s * 0.45, t }; };
const parado = t => { const s = Math.sin(t * TAU); return { bob: 1.5 + s * 1.5, lA: 0.1, lB: -0.1, aA: 0.12 + s * 0.04, aB: -0.12 - s * 0.04, t }; };

// ------------------------------------------------------------------ humanoide
function humano(c, o, p) {
  const bob = p.bob || 0;
  c.save(); c.translate(128 + (o.offX || 0), 246);
  if (p.escala) c.scale(p.escala, p.escala);
  const perna = o.perna ?? 44, tronco = o.tronco ?? 56, larg = o.larg ?? 1, R = o.cabR ?? 38;
  const hipY = -perna - bob, topo = hipY - tronco;
  const hx = (o.cabX ?? 6) + (p.cabX || 0), hy = topo - R * (o.cabAlt ?? 0.95) + (p.cabY || 0);
  const omb = 22 * larg;
  const g = { topo, hipY, omb, larg, perna, hx, hy, R };
  if (o.capa) capa(c, o, p, g);
  if (o.costas) o.costas(c, o, p, g);
  braco(c, o, -omb * 0.55, topo + 12, p.aB ?? -0.1, true, o.armaTras, p);
  if (o.manto) botasManto(c, o, p, g);
  else {
    perna_(c, o, -7 * larg, hipY, p.lB ?? 0, true, perna);
    perna_(c, o, 7 * larg, hipY, p.lA ?? 0, false, perna);
  }
  (o.torsoFn || (o.manto ? manto : torso))(c, o, p, g);
  if (o.torsoExtra) o.torsoExtra(c, o, p, g);
  cabeca(c, o, p, g);
  braco(c, o, omb * 0.72, topo + 12, p.aA ?? 0.1, false, o.arma, p);
  if (o.frente) o.frente(c, o, p, g);
  c.restore();
}

function perna_(c, o, x, y, ang, tras, len) {
  c.save(); c.translate(x, y); c.rotate(ang);
  const w = o.pernaW ?? 9;
  if (o.osso) {
    const col = tras ? '#b9b19a' : '#ece6d2';
    cap(c, 0, 0, 0, len - 10, 4, 3.5); contorno(c, col, 4);
    el(c, 0, len * 0.5, 6, 5); contorno(c, col, 4);
    c.beginPath(); c.moveTo(-6, len - 10); c.lineTo(8, len - 10); c.lineTo(16, len); c.lineTo(-6, len); c.closePath(); contorno(c, col, 4);
    c.restore(); return;
  }
  const col = tras ? S(o.calca, 0.22) : o.calca;
  cap(c, 0, 0, 0, len - 14, w, w * 0.85); contorno(c, gl(c, -w, 0, w, 0, [L(col, 0.25), col, S(col, 0.3)]));
  const b = tras ? S(o.bota, 0.22) : o.bota;
  c.beginPath();
  c.moveTo(-w - 1, len - 24); c.lineTo(w + 1, len - 24);
  c.quadraticCurveTo(w + 2, len - 9, w + 12, len - 7);
  c.quadraticCurveTo(w + 18, len + 1, w + 9, len + 2);
  c.lineTo(-w - 1, len + 2); c.closePath();
  contorno(c, gl(c, 0, len - 24, 0, len + 2, [L(b, 0.3), b, S(b, 0.35)]));
  linha(c, S(b, 0.4), 3, () => { c.moveTo(-w, len - 17); c.lineTo(w + 1, len - 17); });
  c.restore();
}

function braco(c, o, x, y, ang, tras, arma, p) {
  c.save(); c.translate(x, y); c.rotate(ang);
  const len = o.braco ?? 38, w = o.bracoW ?? 8;
  if (o.osso) {
    const col = tras ? '#b9b19a' : '#ece6d2';
    cap(c, 0, 0, 0, len - 6, 3.5, 3); contorno(c, col, 4);
    el(c, 0, len * 0.48, 5, 4.5); contorno(c, col, 4);
  } else {
    const m = tras ? S(o.manga ?? o.roupa, 0.25) : (o.manga ?? o.roupa);
    cap(c, 0, 0, 0, len - 8, w + 1.5, w - 0.5); contorno(c, gl(c, -w, 0, w, 0, [L(m, 0.25), m, S(m, 0.3)]));
    if (o.punho) { cap(c, 0, len - 16, 0, len - 8, w + 1.5, w + 1); contorno(c, tras ? S(o.punho, 0.25) : o.punho, 4); }
  }
  if (arma) { c.save(); c.translate(0, len); arma(c, ang, p, o, tras); c.restore(); }
  const mao = o.osso ? (tras ? '#b9b19a' : '#ece6d2') : (o.luva ?? o.pele);
  el(c, 0, len, w * 0.95, w * 0.95); contorno(c, gr(c, 0, len, w, tras ? S(mao, 0.2) : mao), 4);
  if (o.maoFrente && !tras) { c.save(); c.translate(0, len); o.maoFrente(c, ang, p, o); c.restore(); }
  c.restore();
}

function torso(c, o, p, g) {
  const { topo, hipY, omb, larg } = g;
  const w0 = omb + 4, w1 = (o.cintura ?? 17) * larg, saia = o.saia ?? 10;
  c.beginPath();
  c.moveTo(-w0, topo + 8);
  c.quadraticCurveTo(-w0 - 1, topo - 4, -w0 + 11, topo - 5);
  c.lineTo(w0 - 11, topo - 5);
  c.quadraticCurveTo(w0 + 1, topo - 4, w0, topo + 8);
  c.quadraticCurveTo(w1 + 6, hipY - 10, w1 + 6, hipY + saia);
  if (o.saiaRasgada) {
    const n = 5, x0 = w1 + 6, x1 = -w1 - 6;
    for (let i = 1; i <= n; i++) { const xm = x0 + (x1 - x0) * (i - 0.5) / n, xe = x0 + (x1 - x0) * i / n; c.lineTo(xm, hipY + saia - 9); c.lineTo(xe, hipY + saia + (i % 2) * 3); }
  } else c.quadraticCurveTo(0, hipY + saia + 4, -w1 - 6, hipY + saia);
  c.quadraticCurveTo(-w1 - 6, hipY - 10, -w0, topo + 8);
  c.closePath();
  contorno(c, gl(c, -w0, topo, w0 * 0.8, hipY + 8, [L(o.roupa, 0.28), o.roupa, S(o.roupa, 0.35)]));
  if (o.cinto) {
    c.beginPath(); c.rect(-w1 - 5, hipY - 7, (w1 + 5) * 2, 9); contorno(c, sombreado(c, 0, hipY - 7, 0, hipY + 2, o.cinto), 4);
    c.beginPath(); c.rect(2, hipY - 8, 10, 11); contorno(c, o.fivela ?? '#e8c25a', 3);
  }
}

function manto(c, o, p, g) {
  const { topo, omb } = g;
  const sw = (p.lA || 0) * 9, hem = -4, ab = o.mantoAbre ?? 16;
  c.beginPath();
  c.moveTo(-omb - 2, topo + 6);
  c.quadraticCurveTo(-omb - 3, topo - 5, -omb + 10, topo - 5);
  c.lineTo(omb - 8, topo - 5);
  c.quadraticCurveTo(omb + 4, topo - 5, omb + 2, topo + 6);
  c.quadraticCurveTo(omb + ab, hem - 34, omb + ab + 3 + sw, hem);
  c.quadraticCurveTo(omb * 0.5 + sw, hem + 7, sw * 0.5, hem + 1);
  c.quadraticCurveTo(-omb * 0.5 + sw * 0.3, hem + 7, -omb - ab + sw * 0.3, hem);
  c.quadraticCurveTo(-omb - ab + 2, hem - 34, -omb - 2, topo + 6);
  c.closePath();
  contorno(c, gl(c, -omb - 10, topo, omb, hem, [L(o.roupa, 0.3), o.roupa, S(o.roupa, 0.4)]));
  c.save(); c.clip();
  // barra decorada
  c.beginPath(); c.rect(-80, hem - 10, 160, 20); c.fillStyle = o.roupa2; c.fill();
  linha(c, S(o.roupa2, 0.4), 2, () => { c.moveTo(-80, hem - 10); c.lineTo(80, hem - 10); });
  // abertura frontal
  c.beginPath(); c.moveTo(omb * 0.35, topo); c.quadraticCurveTo(omb * 0.55 + sw * 0.3, -50, omb * 0.75 + sw, hem + 4);
  c.lineTo(omb * 0.75 + sw + 9, hem + 4); c.quadraticCurveTo(omb * 0.55 + sw * 0.3 + 9, -50, omb * 0.35 + 9, topo); c.closePath();
  c.fillStyle = o.roupa2; c.fill();
  // dobras
  c.globalAlpha = 0.25;
  linha(c, S(o.roupa, 0.6), 3, () => { c.moveTo(-omb * 0.3, topo + 30); c.quadraticCurveTo(-omb * 0.6, -40, -omb * 0.7 + sw * 0.5, hem); });
  c.restore();
  if (o.cinto) {
    const y = topo + 36;
    c.beginPath(); c.rect(-omb - 2, y, omb * 2 + 6, 8); contorno(c, sombreado(c, 0, y, 0, y + 8, o.cinto), 4);
    el(c, 6, y + 4, 6, 6); contorno(c, o.fivela ?? '#e8c25a', 3);
  }
}

function botasManto(c, o, p) {
  const s = p.lA || 0;
  for (const [x, tras] of [[-8 - s * 12, true], [10 + s * 12, false]]) {
    const b = tras ? S(o.bota, 0.25) : o.bota;
    c.beginPath(); c.moveTo(x - 9, 0); c.quadraticCurveTo(x - 10, -12, x, -12); c.quadraticCurveTo(x + 16, -10, x + 18, 0); c.closePath();
    contorno(c, sombreado(c, x, -12, x, 0, b), 4);
  }
}

function capa(c, o, p, g) {
  const { topo, omb } = g;
  const s = Math.sin((p.t || 0) * TAU), vento = (o.capaVento ?? 1) * (6 + s * 5);
  const base = o.capaComp ?? -14;
  c.beginPath();
  c.moveTo(omb * 0.4, topo - 2);
  c.quadraticCurveTo(-omb - 10, topo + 10, -omb - 18 - vento, base);
  c.quadraticCurveTo(-omb - 4 - vento * 0.5, base - 8, -omb + 6, base + 2);
  c.quadraticCurveTo(-omb * 0.2, base - 6, omb * 0.2, base - 10);
  c.lineTo(omb * 0.6, topo + 20);
  c.closePath();
  contorno(c, gl(c, 0, topo, -omb - 20, base, [S(o.capa, 0.05), S(o.capa, 0.35), S(o.capa, 0.55)]));
  if (o.capaForro) {
    c.save(); c.clip(); c.globalAlpha = 0.9;
    linha(c, o.capaForro, 5, () => { c.moveTo(-omb - 18 - vento, base); c.quadraticCurveTo(-omb - 4 - vento * 0.5, base - 8, -omb + 6, base + 2); c.quadraticCurveTo(-omb * 0.2, base - 6, omb * 0.2, base - 10); });
    c.restore();
  }
}

// ------------------------------------------------------------------ cabeça e rosto
function cabeca(c, o, p, g) {
  const { hx, hy, R } = g;
  if (o.cabeloTras) o.cabeloTras(c, o, p, g);
  if (o.cranio) { o.cranio(c, o, p, g); return; }
  // pescoço
  cap(c, hx - 4, hy + R * 0.6, hx - 4, hy + R * 1.1, 9); contorno(c, S(o.pele, 0.2), 4);
  // orelha visível (lado de trás da cabeça, à esquerda)
  orelha(c, o, hx - R * 0.62, hy + R * 0.12, R);
  // cabeça
  c.beginPath();
  c.moveTo(hx - R, hy);
  c.bezierCurveTo(hx - R, hy - R * 1.3, hx + R * 1.05, hy - R * 1.25, hx + R * 0.98, hy + R * 0.05);
  c.bezierCurveTo(hx + R * 0.98, hy + R * 0.7, hx + R * 0.55, hy + R * 0.98, hx + R * 0.1, hy + R * 0.98);
  c.bezierCurveTo(hx - R * 0.55, hy + R * 0.98, hx - R, hy + R * 0.6, hx - R, hy);
  c.closePath();
  contorno(c, gr(c, hx, hy, R, o.pele, -0.2, -0.45, 0.3));
  // bochechas
  c.save(); c.globalAlpha = 0.32;
  el(c, hx + R * 0.02, hy + R * 0.45, R * 0.2, R * 0.12); c.fillStyle = o.blush ?? '#ff7a7a'; c.fill();
  el(c, hx + R * 0.78, hy + R * 0.42, R * 0.13, R * 0.1); c.fill();
  c.restore();
  rosto(c, o, p, g);
  if (o.barba) o.barba(c, o, p, g);
  if (o.cabelo) o.cabelo(c, o, p, g);
}

function orelha(c, o, x, y, R) {
  if (!o.orelha) return;
  const pele = S(o.pele, 0.05);
  c.beginPath();
  if (o.orelha === 'elfo') { c.moveTo(x + 4, y - 9); c.quadraticCurveTo(x - R * 0.55, y - R * 0.55, x - R * 0.7, y - R * 0.75); c.quadraticCurveTo(x - R * 0.35, y + 4, x + 4, y + 9); }
  else if (o.orelha === 'goblin') { c.moveTo(x + 4, y - 10); c.quadraticCurveTo(x - R * 0.6, y - R * 0.5, x - R * 1.15, y - R * 0.38); c.quadraticCurveTo(x - R * 0.6, y + R * 0.15, x + 4, y + 11); }
  else { el(c, x, y, R * 0.2, R * 0.26); }
  c.closePath(); contorno(c, gr(c, x, y, R * 0.5, pele), 4);
  c.save(); c.globalAlpha = 0.35; el(c, x - 3, y, R * 0.08, R * 0.12); c.fillStyle = S(pele, 0.5); c.fill(); c.restore();
}

function olho(c, x, y, rx, ry, iris, mau) {
  c.save();
  el(c, x, y, rx, ry); c.fillStyle = mau ? (o_esclera(mau)) : '#fffdf6'; c.fill();
  c.clip();
  el(c, x + rx * 0.28, y + ry * 0.08, rx * 0.72, ry * 0.78); c.fillStyle = gl(c, 0, y - ry, 0, y + ry, [S(iris, 0.3), iris, L(iris, 0.45)]); c.fill();
  el(c, x + rx * 0.34, y + ry * 0.12, rx * (mau ? 0.18 : 0.38), ry * 0.44); c.fillStyle = OL; c.fill();
  c.globalAlpha = 0.25; c.fillStyle = OL; c.fillRect(x - rx, y - ry, rx * 2, ry * 0.45);
  c.restore();
  el(c, x, y, rx, ry); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
  // pálpebra superior mais grossa
  linha(c, OL, 4.5, () => { c.ellipse(x, y, rx, ry, 0, PI * 1.1, PI * 1.9); });
  el(c, x + rx * 0.05, y - ry * 0.32, rx * 0.3, ry * 0.24); c.fillStyle = '#fff'; c.fill();
  el(c, x + rx * 0.55, y + ry * 0.35, rx * 0.12, ry * 0.1); c.fill();
}
const o_esclera = m => (typeof m === 'string' ? m : '#f4e27a');

function rosto(c, o, p, g) {
  const { hx, hy, R } = g;
  const ey = hy + R * 0.08 + (o.olhoY ?? 0);
  const mau = o.mau;
  const fech = p.piscar;
  if (fech) {
    linha(c, OL, 4, () => { c.moveTo(hx - R * 0.1, ey + 2); c.quadraticCurveTo(hx + R * 0.05, ey + 7, hx + R * 0.22, ey + 2); c.moveTo(hx + R * 0.45, ey + 2); c.quadraticCurveTo(hx + R * 0.58, ey + 6, hx + R * 0.7, ey + 2); });
  } else {
    olho(c, hx + R * 0.06, ey, R * (mau ? 0.17 : 0.18), R * (mau ? 0.16 : 0.24), o.olhos, mau);
    olho(c, hx + R * 0.58, ey, R * (mau ? 0.13 : 0.14), R * (mau ? 0.15 : 0.22), o.olhos, mau);
  }
  // sobrancelhas
  const sb = o.sobrancelha ?? S(o.cabeloCor ?? o.pele, 0.5);
  const bw = o.sobrancelhaW ?? 4;
  if (mau) linha(c, sb, bw + 1, () => { c.moveTo(hx - R * 0.14, ey - R * 0.34); c.lineTo(hx + R * 0.26, ey - R * 0.2); c.moveTo(hx + R * 0.45, ey - R * 0.2); c.lineTo(hx + R * 0.78, ey - R * 0.36); });
  else linha(c, sb, bw, () => { c.moveTo(hx - R * 0.1, ey - R * 0.33); c.quadraticCurveTo(hx + R * 0.06, ey - R * 0.42, hx + R * 0.24, ey - R * 0.33); c.moveTo(hx + R * 0.46, ey - R * 0.32); c.quadraticCurveTo(hx + R * 0.6, ey - R * 0.4, hx + R * 0.74, ey - R * 0.3); });
  // nariz
  linha(c, S(o.pele, 0.45), 3, () => { c.moveTo(hx + R * 0.4, ey + R * 0.18); c.quadraticCurveTo(hx + R * 0.47, ey + R * 0.34, hx + R * 0.36, ey + R * 0.36); });
  // boca
  const mx = hx + R * 0.36, my = hy + R * 0.62;
  const boca = o.boca ?? 'sorriso';
  if (boca === 'sorriso') linha(c, S(o.pele, 0.6), 3.5, () => { c.moveTo(mx - R * 0.16, my - 2); c.quadraticCurveTo(mx, my + R * 0.1, mx + R * 0.16, my - 3); });
  else if (boca === 'serio') linha(c, S(o.pele, 0.6), 3.5, () => { c.moveTo(mx - R * 0.12, my); c.lineTo(mx + R * 0.12, my - 1); });
  else if (boca === 'aberta') { el(c, mx, my, R * 0.13, R * 0.09 + (p.grito || 0) * R * 0.08); contorno(c, '#6b1a26', 3); }
  else if (boca === 'dentes' || boca === 'presas') {
    c.beginPath(); c.moveTo(mx - R * 0.28, my - 4); c.quadraticCurveTo(mx, my + R * 0.2, mx + R * 0.26, my - 6); c.quadraticCurveTo(mx, my + 2, mx - R * 0.28, my - 4); contorno(c, '#4a1520', 3);
    c.fillStyle = '#fbf3d0';
    if (boca === 'dentes') for (let i = 0; i < 4; i++) { const x = mx - R * 0.2 + i * R * 0.13; poli(c, [x, my - 2, x + 5, my - 2, x + 2.5, my + 5]); c.fill(); }
    else for (const x of [mx - R * 0.2, mx + R * 0.16]) { c.beginPath(); c.moveTo(x - 4, my + 1); c.quadraticCurveTo(x - 2, my - R * 0.32, x + 2, my - R * 0.38); c.quadraticCurveTo(x + 4, my - R * 0.1, x + 5, my + 1); c.closePath(); contorno(c, '#fbf3d0', 3); }
  }
}

// ------------------------------------------------------------------ cabelos, chapéus e acessórios
function franja(cor) {
  return (c, o, p, { hx, hy, R }) => {
    c.beginPath();
    c.moveTo(hx - R * 1.02, hy + R * 0.25);
    c.bezierCurveTo(hx - R * 1.1, hy - R * 1.2, hx + R * 1.0, hy - R * 1.35, hx + R * 1.02, hy - R * 0.05);
    c.lineTo(hx + R * 0.82, hy - R * 0.32); c.lineTo(hx + R * 0.7, hy - R * 0.08); c.lineTo(hx + R * 0.5, hy - R * 0.38);
    c.lineTo(hx + R * 0.32, hy - R * 0.12); c.lineTo(hx + R * 0.1, hy - R * 0.42); c.lineTo(hx - R * 0.12, hy - R * 0.2);
    c.quadraticCurveTo(hx - R * 0.45, hy - R * 0.2, hx - R * 0.55, hy + R * 0.05);
    c.quadraticCurveTo(hx - R * 0.7, hy + R * 0.3, hx - R * 1.02, hy + R * 0.25);
    c.closePath();
    contorno(c, gr(c, hx, hy - R * 0.4, R, cor, -0.3, -0.6, 0.35));
    c.save(); c.globalAlpha = 0.45;
    linha(c, L(cor, 0.6), 4, () => { c.moveTo(hx - R * 0.6, hy - R * 0.6); c.quadraticCurveTo(hx - R * 0.1, hy - R * 0.95, hx + R * 0.4, hy - R * 0.8); });
    c.restore();
  };
}
function cabeloLongo(cor, comp = 70, ondas = 3) {
  return (c, o, p, { hx, hy, R }) => {
    const s = Math.sin((p.t || 0) * TAU) * 4;
    c.beginPath();
    c.moveTo(hx + R * 0.5, hy - R * 0.9);
    c.bezierCurveTo(hx - R * 1.4, hy - R * 1.2, hx - R * 1.3 - s, hy + comp * 0.5, hx - R * 0.9 - s, hy + comp);
    for (let i = 0; i < ondas; i++) { const x = hx - R * 0.9 - s + (i + 1) * (R * 1.1 / ondas); c.quadraticCurveTo(x - R * 0.2, hy + comp - 12, x, hy + comp - (i % 2 ? 0 : 6)); }
    c.quadraticCurveTo(hx + R * 0.3, hy + R * 0.4, hx + R * 0.5, hy - R * 0.9);
    c.closePath();
    contorno(c, gl(c, hx - R, hy - R, hx, hy + comp, [L(cor, 0.2), cor, S(cor, 0.35)]));
    c.save(); c.globalAlpha = 0.35;
    linha(c, L(cor, 0.6), 3, () => { c.moveTo(hx - R * 0.9, hy - R * 0.3); c.quadraticCurveTo(hx - R * 1.1 - s, hy + comp * 0.5, hx - R * 0.8 - s, hy + comp - 10); });
    c.restore();
  };
}

// ------------------------------------------------------------------ armas
function arco(cor, nv) {
  return (c, ang, p, o) => {
    c.rotate(-ang);
    const puxa = p.puxa ?? 0, h = 56;
    const corda = -6 - puxa * 34;
    // corda
    linha(c, '#f4ecd8', 2, () => { c.moveTo(-8, -h); c.lineTo(corda, 0); c.lineTo(-8, h); });
    // madeira
    c.beginPath(); c.moveTo(-10, -h - 2); c.quadraticCurveTo(26, -h * 0.5, 6, 0); c.quadraticCurveTo(26, h * 0.5, -10, h + 2);
    c.quadraticCurveTo(18, h * 0.5, 0, 0); c.quadraticCurveTo(18, -h * 0.5, -10, -h - 2); c.closePath();
    contorno(c, gl(c, -10, -h, 20, h, [L(cor, 0.35), cor, S(cor, 0.35)]), 4);
    if (nv >= 1) { for (const y of [-h * 0.62, h * 0.62]) { el(c, 11, y, 4, 6); contorno(c, nv >= 2 ? '#ffd257' : '#cfd6e2', 3); } }
    if (nv >= 2) { el(c, 7, 0, 5, 7); contorno(c, '#3dff9a', 3); brilho(c, 7, 0, 18, 'rgba(90,255,160,0.9)', 0.7); }
    if (puxa > 0.05) {
      // flecha armada
      linha(c, '#8a5a32', 3, () => { c.moveTo(corda, 0); c.lineTo(38, 0); });
      poli(c, [38, -5, 50, 0, 38, 5]); contorno(c, '#d9dee8', 2.5);
      poli(c, [corda - 2, 0, corda + 8, -6, corda + 12, -6, corda + 6, 0, corda + 12, 6, corda + 8, 6]); contorno(c, '#e9573f', 2);
    }
  };
}
function cajado(orbe, cor = '#7b4f2c', tam = 1, ponta = 'garra') {
  return (c, ang, p, o) => {
    c.rotate(-ang + (o.cajadoInc ?? 0.12) + (p.cajadoInc || 0));
    const h0 = 70 * tam, h1 = -78 * tam;
    cap(c, 0, h1 + 10, 0, h0, 5, 4.5); contorno(c, gl(c, -5, 0, 5, 0, [L(cor, 0.3), cor, S(cor, 0.4)]), 4);
    linha(c, S(cor, 0.4), 2, () => { c.moveTo(-3, -10); c.lineTo(3, -4); c.moveTo(-3, 20); c.lineTo(3, 26); });
    const oy = h1 - 6, r = 13 * tam * (1 + (p.carga || 0) * 0.35);
    if (ponta === 'cristal') {
      brilho(c, 0, oy - 6, r * 4, orbe.brilho, 0.55 + (p.carga || 0) * 0.45);
      poli(c, [0, oy - r * 2.3, r * 0.8, oy - 4, 0, oy + r * 0.9, -r * 0.8, oy - 4]); contorno(c, gl(c, -r, oy - r * 2, r, oy, ['#ffffff', orbe.cor, S(orbe.cor, 0.3)]), 4);
      poli(c, [-r * 0.9, oy - 2, -r * 1.6, oy - r * 1.2, -r * 0.5, oy - r * 0.4]); contorno(c, L(orbe.cor, 0.3), 3);
      poli(c, [r * 0.9, oy - 2, r * 1.6, oy - r * 1.2, r * 0.5, oy - r * 0.4]); contorno(c, L(orbe.cor, 0.3), 3);
      reflexo(c, -r * 0.2, oy - r * 1.1, r * 0.18, r * 0.55, 0.8, 0.2);
    } else {
      // garras
      for (const s of [-1, 1]) linha(c, OL, 8, () => { c.moveTo(0, h1 + 14); c.quadraticCurveTo(s * r * 1.5, oy + 4, s * r * 0.6, oy - r * 0.9); });
      for (const s of [-1, 1]) linha(c, L(cor, 0.1), 4.5, () => { c.moveTo(0, h1 + 14); c.quadraticCurveTo(s * r * 1.5, oy + 4, s * r * 0.6, oy - r * 0.9); });
      brilho(c, 0, oy, r * 4, orbe.brilho, 0.6 + (p.carga || 0) * 0.4);
      el(c, 0, oy, r, r); contorno(c, gr(c, 0, oy, r, orbe.cor, -0.3, -0.35, 0.6), 4);
      el(c, 0, oy, r * 0.45, r * 0.45); c.fillStyle = '#fffbe0'; c.fill();
      reflexo(c, -r * 0.35, oy - r * 0.4, r * 0.25, r * 0.15, 0.9);
    }
  };
}
function espada(nv, brilhoCor) {
  return (c, ang, p, o) => {
    c.rotate(-PI / 2 + (p.espadaInc ?? 0));  // lâmina segue o braço para fora
    const comp = 74;
    // lâmina ao longo de -y local (gira junto com o braço)
    c.save(); c.rotate(PI);
    if (nv >= 2) brilho(c, 0, -comp * 0.55, 46, brilhoCor, 0.6);
    c.beginPath(); c.moveTo(-6, -8); c.lineTo(-6, -comp + 10); c.lineTo(0, -comp); c.lineTo(6, -comp + 10); c.lineTo(6, -8); c.closePath();
    contorno(c, gl(c, -6, 0, 6, 0, ['#ffffff', nv >= 2 ? '#fff2b8' : '#d7deea', '#8c97ab']), 4);
    linha(c, 'rgba(255,255,255,0.7)', 2, () => { c.moveTo(-1.5, -12); c.lineTo(-1.5, -comp + 12); });
    // guarda e cabo
    c.beginPath(); c.rect(-17, -10, 34, 8); contorno(c, sombreado(c, 0, -10, 0, -2, nv >= 1 ? '#e8b947' : '#9aa3b4'), 4);
    cap(c, 0, -2, 0, 16, 4); contorno(c, '#5a3220', 4);
    el(c, 0, 20, 6, 6); contorno(c, nv >= 1 ? '#e8b947' : '#9aa3b4', 3);
    c.restore();
  };
}
function escudo(cor, borda, emblema) {
  return (c, ang, p, o, tras) => {
    c.rotate(-ang);
    el(c, 8, -4, 30, 34); contorno(c, gr(c, 8, -4, 34, borda, -0.3, -0.4, 0.4), 5);
    el(c, 8, -4, 23, 27); contorno(c, gr(c, 8, -4, 26, cor, -0.3, -0.4, 0.35), 3);
    if (emblema) emblema(c, 8, -4);
    reflexo(c, -2, -18, 8, 4, 0.45);
  };
}
function machado(c, ang, p) {
  c.rotate(-ang + 1.05 + (p.machadoInc || 0));
  cap(c, 0, -60, 0, 30, 5); contorno(c, gl(c, -5, 0, 5, 0, ['#9b6a3e', '#6d4424', '#4a2c16']), 4);
  c.beginPath(); c.moveTo(2, -62); c.quadraticCurveTo(46, -76, 50, -40); c.quadraticCurveTo(46, -10, 2, -28); c.closePath();
  contorno(c, gl(c, 0, -70, 50, -20, ['#e4e8ef', '#9aa3b3', '#5d6577']), 5);
  linha(c, '#ffffff', 2.5, () => { c.moveTo(44, -64); c.quadraticCurveTo(52, -42, 44, -18); });
  c.beginPath(); c.moveTo(-2, -58); c.lineTo(-20, -50); c.lineTo(-2, -38); c.closePath(); contorno(c, '#7d8596', 4);
}
function adaga(c, ang, p) {
  c.rotate(-ang + 0.9);
  c.beginPath(); c.moveTo(-4, -4); c.lineTo(0, -40); c.lineTo(5, -4); c.closePath(); contorno(c, gl(c, -4, 0, 5, 0, ['#d7d0c0', '#a39882', '#6e6250']), 3.5);
  c.beginPath(); c.rect(-9, -6, 19, 6); contorno(c, '#6b4a2a', 3);
  cap(c, 0, 0, 0, 10, 3.5); contorno(c, '#4b2f1c', 3);
}
function porrete(c, ang, p) {
  c.rotate(-ang + (p.porreteInc ?? -0.3));
  c.beginPath(); c.moveTo(-6, 20); c.quadraticCurveTo(-24, -40, -18, -96); c.quadraticCurveTo(2, -112, 20, -96); c.quadraticCurveTo(22, -40, 6, 20); c.closePath();
  contorno(c, gl(c, -20, 0, 20, 0, ['#a07142', '#7a5030', '#4c2f1a']), 5);
  for (const [x, y] of [[-18, -82], [16, -70], [-14, -54], [18, -96], [0, -104]]) { poli(c, [x - 4, y + 3, x + (x < 0 ? -12 : 12), y - 4, x + 4, y - 3]); contorno(c, '#d9d6cc', 3); }
  linha(c, '#4c2f1a', 3, () => { c.moveTo(-8, -30); c.lineTo(6, -36); c.moveTo(-6, -10); c.lineTo(5, -14); });
}
function bacamarte(nv) {
  return (c, ang, p) => {
    c.rotate(-ang - (p.coice || 0) * 0.25);
    const met = nv >= 2 ? '#ffcf5a' : '#d29a3c';
    // coronha
    c.beginPath(); c.moveTo(-40, -2); c.quadraticCurveTo(-46, 16, -30, 18); c.lineTo(-4, 8); c.lineTo(-4, -6); c.closePath(); contorno(c, gl(c, 0, -6, 0, 18, ['#9b6a3e', '#6d4424', '#3f2412']), 4);
    // cano
    c.beginPath(); c.moveTo(-8, -9); c.lineTo(46, -12); c.quadraticCurveTo(58, -18, 62, -20); c.lineTo(64, 10); c.quadraticCurveTo(58, 6, 46, 4); c.lineTo(-8, 4); c.closePath();
    contorno(c, gl(c, 0, -20, 0, 10, [L(met, 0.5), met, S(met, 0.45)]), 4);
    for (const x of [8, 30]) { c.beginPath(); c.rect(x, -11, 6, 16); contorno(c, S(met, 0.3), 3); }
    reflexo(c, 26, -7, 18, 2.5, 0.6, -0.04);
    if (nv >= 1) { el(c, 22, -14, 5, 5); contorno(c, '#ff4d4d', 3); }
    if (p.fogo) {
      brilho(c, 72, -5, 50, 'rgba(255,190,80,1)', 1);
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 14 : 30; c.lineTo(76 + Math.cos(a) * r * 1.2, -5 + Math.sin(a) * r); } c.closePath();
      c.fillStyle = '#ffe9a8'; c.fill();
    }
  };
}

// ------------------------------------------------------------------ HERÓIS (torres)
function defArqueira(nv) {
  const capaCor = ['#2d6b3a', '#245a6e', '#6e2d4f'][nv];
  return {
    pele: '#f7d3b4', olhos: '#2fa35d', cabeloCor: '#f2c95c', roupa: ['#3f9149', '#3a8a8f', '#9b3a6a'][nv], manga: ['#2f7a3a', '#2c6f74', '#7d2c55'][nv],
    calca: '#5b3a24', bota: '#7a4a28', capa: capaCor, capaForro: nv >= 2 ? '#ffd257' : null, cabR: 36, perna: 46, tronco: 50, cintura: 15,
    orelha: 'elfo', saia: 13, cinto: '#6b3f22', luva: '#a4683a', capaComp: -20,
    cabeloTras: (c, o, p, g) => {
      const { hx, hy, R } = g; const s = Math.sin((p.t || 0) * TAU) * 5;
      c.beginPath(); c.moveTo(hx - R * 0.5, hy - R * 0.4);
      c.bezierCurveTo(hx - R * 1.8, hy - R * 0.2 + s, hx - R * 1.6, hy + R * 1.4, hx - R * 2.0 - s, hy + R * 2.1);
      c.quadraticCurveTo(hx - R * 1.0, hy + R * 1.2, hx - R * 0.6, hy + R * 0.2); c.closePath();
      contorno(c, gl(c, hx - R * 2, hy, hx, hy, [S('#f2c95c', 0.2), '#f2c95c', L('#f2c95c', 0.3)]));
    },
    cabelo: (c, o, p, g) => {
      franja('#f2c95c')(c, o, p, g);
      const { hx, hy, R } = g;
      // capuz caído sobre os ombros (gola)
      c.beginPath(); c.moveTo(hx - R * 1.1, hy + R * 0.7); c.quadraticCurveTo(hx - R * 0.2, hy + R * 1.35, hx + R * 0.8, hy + R * 0.95);
      c.lineTo(hx + R * 0.55, hy + R * 1.3); c.quadraticCurveTo(hx - R * 0.4, hy + R * 1.55, hx - R * 1.3, hy + R * 1.05); c.closePath();
      contorno(c, gl(c, 0, hy + R * 0.7, 0, hy + R * 1.5, [L(capaCor, 0.2), capaCor, S(capaCor, 0.3)]), 4);
      // tiara de folhas
      c.save();
      for (let i = 0; i < 4; i++) { const a = -2.6 + i * 0.42, x = hx + Math.cos(a) * R * 0.98, y = hy - R * 0.08 + Math.sin(a) * R * 0.98; el(c, x, y, 6, 3.5, a + 0.8); contorno(c, nv >= 2 ? '#ffd257' : '#5fc36a', 2.5); }
      c.restore();
    },
    costas: (c, o, p, g) => {
      const { topo } = g;
      c.save(); c.translate(-16, topo + 30); c.rotate(-0.45);
      for (let i = 0; i < 3; i++) { linha(c, '#8a5a32', 3, () => { c.moveTo(-6 + i * 6, -30); c.lineTo(-6 + i * 6, -52); }); poli(c, [-10 + i * 6, -50, -6 + i * 6, -60, -2 + i * 6, -50]); contorno(c, '#e9573f', 2); }
      c.beginPath(); c.rect(-12, -34, 24, 58); contorno(c, sombreado(c, -12, 0, 12, 0, '#8b5a2b'), 4);
      linha(c, '#c99a52', 3, () => { c.moveTo(-12, -26); c.lineTo(12, -26); c.moveTo(-12, 14); c.lineTo(12, 14); });
      c.restore();
    },
    torsoExtra: (c, o, p, g) => {
      const { topo, hipY, omb } = g;
      linha(c, OL, 8, () => { c.moveTo(omb - 2, topo); c.lineTo(-omb + 8, hipY - 8); });
      linha(c, '#7a4a28', 5, () => { c.moveTo(omb - 2, topo); c.lineTo(-omb + 8, hipY - 8); });
      if (nv >= 1) { el(c, omb * 0.55, topo + 4, 15, 10, -0.2); contorno(c, gr(c, omb * 0.55, topo + 4, 15, nv >= 2 ? '#ffd257' : '#c9d2de'), 4); }
    },
    arma: arco(nv >= 2 ? '#e6c15a' : '#9a5f2f', nv),
  };
}
function animArqueira(o, modo, t) {
  if (modo === 'idle') { const p = parado(t); p.aA = -0.25; p.aB = 0.1; p.piscar = t > 0.7 && t < 0.8; return p; }
  const p = parado(0.25); p.t = t;
  const puxa = t < 0.6 ? t / 0.6 : 0;
  p.aA = -1.55; p.aB = -1.25 + puxa * 0.2; p.puxa = puxa; p.cabX = 2; p.lA = 0.25; p.lB = -0.25;
  return p;
}

function defMago(nv) {
  const roupa = ['#b0283a', '#7c2bb0', '#1d1d2b'][nv];
  const ouro = nv >= 2 ? '#ff9c38' : '#e8b84a';
  return {
    pele: '#f0c7a3', olhos: '#4a6fd8', cabeloCor: '#f0f0f6', sobrancelha: '#e8e8f0', sobrancelhaW: 6,
    roupa, roupa2: ouro, manga: roupa, bota: '#4a2a1a', manto: true, cabR: 34, tronco: 60, cinto: '#4a2a1a', fivela: ouro,
    capa: nv >= 1 ? S(roupa, 0.2) : null, capaForro: nv >= 1 ? ouro : null, capaComp: -6, capaVento: 0.6,
    barba: (c, o, p, { hx, hy, R }) => {
      const s = Math.sin((p.t || 0) * TAU) * 3;
      c.beginPath(); c.moveTo(hx - R * 0.45, hy + R * 0.3);
      c.quadraticCurveTo(hx - R * 0.5, hy + R * 1.6, hx + R * 0.1 + s, hy + R * 2.3);
      c.quadraticCurveTo(hx + R * 0.5, hy + R * 1.6, hx + R * 0.95, hy + R * 0.3);
      c.quadraticCurveTo(hx + R * 0.7, hy + R * 0.75, hx + R * 0.35, hy + R * 0.72);
      c.quadraticCurveTo(hx, hy + R * 0.75, hx - R * 0.45, hy + R * 0.3); c.closePath();
      contorno(c, gl(c, hx, hy, hx + R, hy + R * 2, ['#ffffff', '#e8e8f2', '#a9a9c0']), 4);
      linha(c, '#b8b8cc', 2.5, () => { c.moveTo(hx, hy + R); c.quadraticCurveTo(hx + R * 0.1, hy + R * 1.6, hx + R * 0.1 + s, hy + R * 2.1); c.moveTo(hx + R * 0.45, hy + R); c.quadraticCurveTo(hx + R * 0.45, hy + R * 1.4, hx + R * 0.3, hy + R * 1.8); });
      // bigode
      c.beginPath(); c.moveTo(hx + R * 0.35, hy + R * 0.45); c.quadraticCurveTo(hx - R * 0.1, hy + R * 0.5, hx - R * 0.15, hy + R * 0.85); c.quadraticCurveTo(hx + R * 0.15, hy + R * 0.6, hx + R * 0.38, hy + R * 0.62);
      c.quadraticCurveTo(hx + R * 0.6, hy + R * 0.6, hx + R * 0.95, hy + R * 0.8); c.quadraticCurveTo(hx + R * 0.85, hy + R * 0.48, hx + R * 0.35, hy + R * 0.45); contorno(c, '#f4f4fa', 3.5);
    },
    cabelo: (c, o, p, { hx, hy, R }) => {
      const s = Math.sin((p.t || 0) * TAU) * 3;
      // aba do chapéu
      el(c, hx + 2, hy - R * 0.55, R * 1.55, R * 0.38, -0.08); contorno(c, gl(c, 0, hy - R, 0, hy - R * 0.2, [L(roupa, 0.25), roupa, S(roupa, 0.45)]));
      // cone
      c.beginPath(); c.moveTo(hx - R * 0.9, hy - R * 0.62);
      c.quadraticCurveTo(hx - R * 0.5, hy - R * 1.6, hx - R * 0.2 - s, hy - R * 2.7);
      c.quadraticCurveTo(hx - R * 1.0 - s, hy - R * 2.9, hx - R * 1.3 - s * 1.5, hy - R * 2.6);
      c.quadraticCurveTo(hx - R * 0.6, hy - R * 2.5, hx + R * 0.1, hy - R * 2.1);
      c.quadraticCurveTo(hx + R * 0.6, hy - R * 1.4, hx + R * 0.95, hy - R * 0.62); c.closePath();
      contorno(c, gl(c, hx - R, hy - R * 2, hx + R, hy - R * 0.5, [L(roupa, 0.35), roupa, S(roupa, 0.35)]));
      // faixa
      c.beginPath(); c.moveTo(hx - R * 0.9, hy - R * 0.62); c.lineTo(hx + R * 0.95, hy - R * 0.62); c.lineTo(hx + R * 0.82, hy - R * 0.95); c.lineTo(hx - R * 0.78, hy - R * 0.98); c.closePath(); contorno(c, sombreado(c, 0, hy - R, 0, hy - R * 0.6, ouro), 4);
      // estrela
      const sx = hx + R * 0.05, sy = hy - R * 1.45;
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 4 : 9; c.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } c.closePath(); contorno(c, ouro, 3);
      // cabelo lateral
      c.beginPath(); c.moveTo(hx - R * 0.95, hy - R * 0.5); c.quadraticCurveTo(hx - R * 1.25, hy + R * 0.2, hx - R * 0.95, hy + R * 0.75); c.quadraticCurveTo(hx - R * 0.6, hy + R * 0.2, hx - R * 0.55, hy - R * 0.5); c.closePath(); contorno(c, '#ececf4', 3.5);
    },
    arma: cajado({ cor: nv >= 2 ? '#ff6a1a' : '#ff8a2a', brilho: 'rgba(255,150,40,1)' }, '#6b4426', 1),
    armaTras: null,
  };
}
function animMago(o, modo, t) {
  if (modo === 'idle') { const p = parado(t); p.aA = -0.55; p.aB = 0.2; p.piscar = t > 0.45 && t < 0.55; return p; }
  const p = parado(0.2); p.t = t;
  const k = Math.sin(Math.min(t / 0.5, 1) * PI / 2);
  p.aA = -0.55 - k * 1.5 + (t > 0.5 ? (t - 0.5) * 1.6 : 0); p.aB = -0.4 - k * 0.6; p.carga = t < 0.55 ? k : 1 - (t - 0.55) * 2; p.cabY = -2;
  return p;
}

function defGelo(nv) {
  const roupa = ['#2f63c9', '#3b4fc4', '#e9f2ff'][nv];
  const trim = nv >= 2 ? '#8fe9ff' : '#f2f7ff';
  return {
    pele: '#f6dccd', olhos: '#38b9ff', cabeloCor: '#dfe9ff', sobrancelha: '#9fb6dd', blush: '#ff9fc0',
    roupa, roupa2: trim, manga: roupa, bota: '#2a3a6a', manto: true, cabR: 36, tronco: 56, mantoAbre: 12, cinto: '#d8e6ff', fivela: '#7fe1ff',
    capa: '#8fb6f2', capaForro: '#ffffff', capaComp: -8, capaVento: 0.8, punho: '#ffffff',
    cabeloTras: cabeloLongo('#e6eeff', 86, 4),
    cabelo: (c, o, p, g) => {
      franja('#e8f0ff')(c, o, p, g);
      const { hx, hy, R } = g;
      // coroa de cristais
      const pts = [[-0.6, 0.9], [-0.25, 1.25], [0.1, 1.45], [0.45, 1.2], [0.75, 0.85]];
      for (const [dx, h] of pts) { const x = hx + dx * R, y = hy - R * 0.78; poli(c, [x - 6, y, x, y - h * R * 0.45, x + 6, y]); contorno(c, gl(c, x, y - 20, x, y, ['#ffffff', '#9fe8ff', '#3aa9e8']), 3); }
      if (nv >= 1) brilho(c, hx + R * 0.1, hy - R * 1.2, 34, 'rgba(140,230,255,1)', 0.45);
      // mechas laterais
      c.beginPath(); c.moveTo(hx + R * 0.75, hy - R * 0.3); c.quadraticCurveTo(hx + R * 1.1, hy + R * 0.6, hx + R * 0.85, hy + R * 1.2); c.quadraticCurveTo(hx + R * 0.7, hy + R * 0.5, hx + R * 0.55, hy - R * 0.1); c.closePath(); contorno(c, '#e6eeff', 3.5);
    },
    arma: cajado({ cor: '#7fe6ff', brilho: 'rgba(120,230,255,1)' }, '#c8d4ea', 1, 'cristal'),
  };
}
function animGelo(o, modo, t) {
  if (modo === 'idle') { const p = parado(t); p.aA = -0.6; p.aB = 0.25; p.piscar = t > 0.2 && t < 0.3; return p; }
  const p = parado(0.2); p.t = t;
  const k = Math.sin(Math.min(t / 0.45, 1) * PI / 2);
  p.aA = -0.6 - k * 0.9; p.aB = -0.3 - k * 1.0; p.carga = t < 0.5 ? k : Math.max(0, 1 - (t - 0.5) * 2.5); p.cajadoInc = k * 0.25;
  return p;
}

function defAnao(nv) {
  const aco = nv >= 2 ? '#ffd257' : '#b6c0cf';
  return {
    pele: '#eab28c', olhos: '#5a3a1a', cabeloCor: '#c4532a', sobrancelha: '#a8401c', sobrancelhaW: 7,
    roupa: '#7c5030', manga: '#7c5030', calca: '#465673', bota: '#3b2a20', luva: '#5a3a24', punho: aco,
    offX: -22, cabR: 37, perna: 30, tronco: 50, larg: 1.38, cintura: 21, saia: 8, pernaW: 11, bracoW: 10, braco: 34, cinto: '#3a2415', fivela: aco, cabX: 12,
    olhoY: 2,
    barba: (c, o, p, { hx, hy, R }) => {
      const cor = '#c4532a';
      c.beginPath(); c.moveTo(hx - R * 0.6, hy + R * 0.05);
      c.quadraticCurveTo(hx - R * 0.9, hy + R * 1.3, hx - R * 0.2, hy + R * 1.9);
      c.quadraticCurveTo(hx + R * 0.3, hy + R * 2.25, hx + R * 0.55, hy + R * 1.8);
      c.quadraticCurveTo(hx + R * 1.2, hy + R * 1.3, hx + R * 1.0, hy + R * 0.2);
      c.quadraticCurveTo(hx + R * 0.7, hy + R * 0.7, hx + R * 0.35, hy + R * 0.68);
      c.quadraticCurveTo(hx - R * 0.1, hy + R * 0.7, hx - R * 0.6, hy + R * 0.05); c.closePath();
      contorno(c, gl(c, hx, hy, hx + R * 0.5, hy + R * 2, [L(cor, 0.25), cor, S(cor, 0.35)]));
      // tranças com anéis
      for (const dx of [-0.15, 0.45]) {
        const x = hx + dx * R;
        cap(c, x, hy + R * 1.5, x + 2, hy + R * 2.5, 6, 4); contorno(c, S(cor, 0.1), 3.5);
        el(c, x + 1, hy + R * 2.0, 8, 4); contorno(c, aco, 3);
      }
      c.beginPath(); c.moveTo(hx + R * 0.2, hy + R * 0.45); c.quadraticCurveTo(hx - R * 0.3, hy + R * 0.4, hx - R * 0.4, hy + R * 0.85); c.quadraticCurveTo(hx, hy + R * 0.65, hx + R * 0.38, hy + R * 0.66);
      c.quadraticCurveTo(hx + R * 0.8, hy + R * 0.62, hx + R * 1.1, hy + R * 0.9); c.quadraticCurveTo(hx + R, hy + R * 0.4, hx + R * 0.2, hy + R * 0.45); contorno(c, L(cor, 0.15), 3.5);
    },
    cabelo: (c, o, p, { hx, hy, R }) => {
      // elmo com chifres
      for (const s of [-1, 1]) {
        const bx = hx + s * R * 0.85 + (s > 0 ? 4 : 0), by = hy - R * 0.55;
        c.beginPath(); c.moveTo(bx - 6, by + 4); c.quadraticCurveTo(bx + s * R * 0.9, by - 2, bx + s * R * 0.75, by - R * 0.95);
        c.quadraticCurveTo(bx + s * R * 0.45, by - R * 0.35, bx + 6 * s, by - 8); c.closePath();
        contorno(c, gl(c, bx, by, bx + s * R, by - R, ['#fff7e0', '#e8dcc0', '#a8987a']), 4);
      }
      c.beginPath(); c.moveTo(hx - R * 1.05, hy - R * 0.1); c.bezierCurveTo(hx - R * 1.1, hy - R * 1.35, hx + R * 1.1, hy - R * 1.35, hx + R * 1.05, hy - R * 0.1); c.closePath();
      contorno(c, gr(c, hx, hy - R * 0.6, R * 1.1, aco, -0.3, -0.5, 0.45));
      c.beginPath(); c.rect(hx - R * 1.1, hy - R * 0.28, R * 2.2, R * 0.28); contorno(c, sombreado(c, 0, hy - R * 0.3, 0, hy, S(aco, 0.15)), 4);
      for (let i = 0; i < 5; i++) { el(c, hx - R * 0.85 + i * R * 0.42, hy - R * 0.14, 3, 3); c.fillStyle = L(aco, 0.5); c.fill(); }
      // protetor do nariz
      c.beginPath(); c.rect(hx + R * 0.32, hy - R * 0.25, 8, R * 0.55); contorno(c, aco, 3.5);
      reflexo(c, hx - R * 0.3, hy - R * 0.85, R * 0.3, R * 0.12, 0.6, -0.3);
    },
    arma: bacamarte(nv),
    torsoExtra: (c, o, p, g) => {
      const { topo, omb } = g;
      for (const s of [-1, 1]) { el(c, s * omb * 0.7, topo + 4, 16, 11, s * 0.2); contorno(c, gr(c, s * omb * 0.7, topo + 4, 16, aco), 4); }
      if (nv >= 1) for (let i = 0; i < 4; i++) { cap(c, -12 + i * 8, topo + 14, -14 + i * 8, topo + 30, 3); contorno(c, '#d8b064', 2.5); }
    },
  };
}
function animAnao(o, modo, t) {
  if (modo === 'idle') { const p = parado(t); p.aA = -1.15; p.aB = -0.95; p.piscar = t > 0.6 && t < 0.7; return p; }
  const p = parado(0.1); p.t = t;
  const coice = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) * 1.8);
  p.aA = -1.3 + coice * 0.3; p.aB = -1.05 + coice * 0.3; p.coice = coice; p.fogo = t < 0.2; p.cabX = -coice * 5; p.bob -= coice * 2;
  return p;
}

function defPaladino(nv) {
  const tab = ['#2a4fa8', '#a8322a', '#f4f0e6'][nv];
  const ouro = '#e8b947';
  return {
    pele: '#f1c6a0', olhos: '#3b7fd1', cabeloCor: '#6b3e22', roupa: '#cfd7e3', manga: '#c3ccda', calca: '#9aa6ba', bota: '#7c889e', luva: '#aab4c6', punho: ouro,
    capa: ['#a8322a', '#2a4fa8', '#2a4fa8'][nv], capaForro: ouro, cabR: 35, perna: 46, tronco: 56, larg: 1.15, cintura: 17, saia: 14, cinto: '#5a3a22', fivela: ouro, capaComp: -12,
    cabelo: (c, o, p, g) => {
      franja('#7a4524')(c, o, p, g);
      const { hx, hy, R } = g;
      // diadema alado
      c.beginPath(); c.moveTo(hx - R * 0.95, hy - R * 0.45); c.quadraticCurveTo(hx, hy - R * 0.75, hx + R * 0.98, hy - R * 0.4); c.lineTo(hx + R * 0.98, hy - R * 0.28); c.quadraticCurveTo(hx, hy - R * 0.62, hx - R * 0.95, hy - R * 0.32); c.closePath(); contorno(c, ouro, 3.5);
      c.beginPath(); c.moveTo(hx - R * 0.85, hy - R * 0.45); c.quadraticCurveTo(hx - R * 1.6, hy - R * 1.0, hx - R * 1.5, hy - R * 1.45); c.quadraticCurveTo(hx - R * 1.2, hy - R * 0.9, hx - R * 0.75, hy - R * 0.7); c.closePath(); contorno(c, gl(c, hx - R * 1.5, hy - R * 1.4, hx - R * 0.8, hy - R * 0.5, ['#ffffff', '#e9eef6', '#aab4c6']), 3.5);
      el(c, hx + R * 0.05, hy - R * 0.6, 5, 5); contorno(c, nv >= 2 ? '#ff4d6d' : '#4dc3ff', 3);
    },
    torsoExtra: (c, o, p, g) => {
      const { topo, hipY, omb } = g;
      // tabardo
      c.beginPath(); c.moveTo(-omb * 0.55, topo + 2); c.lineTo(omb * 0.65, topo + 2); c.lineTo(omb * 0.55, hipY + 20); c.lineTo(0, hipY + 28); c.lineTo(-omb * 0.5, hipY + 20); c.closePath();
      contorno(c, gl(c, 0, topo, 0, hipY + 20, [L(tab, 0.2), tab, S(tab, 0.35)]), 4);
      // emblema sol
      const ex = 3, ey = topo + 26;
      c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * PI / 8, r = i % 2 ? 6 : 12; c.lineTo(ex + Math.cos(a) * r, ey + Math.sin(a) * r); } c.closePath(); contorno(c, ouro, 3);
      // ombreiras
      el(c, omb * 0.7, topo + 4, 17, 12, 0.15); contorno(c, gr(c, omb * 0.7, topo + 4, 17, nv >= 1 ? ouro : '#dfe5ee'), 4);
      reflexo(c, omb * 0.6, topo, 7, 3, 0.7);
    },
    armaTras: escudo(tab, ouro, (c, x, y) => {
      c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * PI / 8, r = i % 2 ? 7 : 14; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); contorno(c, ouro, 3);
    }),
    arma: espada(nv, 'rgba(255,230,140,1)'),
  };
}
function animPaladino(o, modo, t) {
  if (modo === 'idle') { const p = parado(t); p.aA = -0.35; p.aB = -0.75; p.espadaInc = -0.9; p.piscar = t > 0.35 && t < 0.45; return p; }
  const p = parado(0.2); p.t = t;
  let a;
  if (t < 0.35) a = -0.35 - (t / 0.35) * 2.4;           // levanta
  else if (t < 0.55) a = -2.75 + ((t - 0.35) / 0.2) * 2.3; // golpe
  else a = -0.45 + (t - 0.55) * 0.2;
  p.aA = a; p.aB = -0.9; p.espadaInc = -0.6; p.lA = 0.35; p.lB = -0.3; p.cabX = t > 0.35 && t < 0.6 ? 4 : 0;
  p.golpe = t > 0.38 && t < 0.62;
  return p;
}

// ------------------------------------------------------------------ INIMIGOS
const defGoblin = () => ({
  pele: '#86b84c', olhos: '#ff3b2a', mau: '#ffe35a', roupa: '#7a5230', manga: '#86b84c', calca: '#86b84c', bota: '#5d8a32', luva: null,
  cabR: 36, perna: 32, tronco: 38, larg: 0.85, cintura: 15, saia: 14, saiaRasgada: true, orelha: 'goblin', boca: 'dentes', cabX: 14, pernaW: 7, bracoW: 6.5, braco: 32,
  cinto: '#4a2f1a', fivela: '#8a8a8a',
  cabelo: (c, o, p, { hx, hy, R }) => {
    linha(c, OL, 4, () => { c.moveTo(hx - R * 0.2, hy - R * 0.9); c.quadraticCurveTo(hx - R * 0.4, hy - R * 1.4, hx - R * 0.1, hy - R * 1.5); c.moveTo(hx + R * 0.1, hy - R * 0.95); c.quadraticCurveTo(hx + R * 0.1, hy - R * 1.35, hx + R * 0.4, hy - R * 1.4); });
    // nariz grande
    c.beginPath(); c.moveTo(hx + R * 0.38, hy + R * 0.1); c.quadraticCurveTo(hx + R * 1.25, hy + R * 0.35, hx + R * 0.5, hy + R * 0.48); c.closePath(); contorno(c, gr(c, hx + R * 0.7, hy + R * 0.3, R * 0.4, '#79ab42'), 3.5);
  },
  arma: adaga,
});
const defOrc = () => ({
  pele: '#5f8f3c', olhos: '#ff2a1a', mau: '#ffd23a', cabeloCor: '#1c1a22', roupa: '#5a4636', manga: '#5f8f3c', calca: '#3d3a44', bota: '#2b2320', punho: '#7d8596',
  cabR: 32, perna: 46, tronco: 62, larg: 1.5, cintura: 24, saia: 14, pernaW: 12, bracoW: 12, braco: 42, boca: 'presas', cabX: 14, cinto: '#2e1f14', fivela: '#9aa3b4', olhoY: 3,
  cabelo: (c, o, p, { hx, hy, R }) => {
    c.beginPath(); c.moveTo(hx - R * 0.3, hy - R * 0.88); c.quadraticCurveTo(hx - R * 0.7, hy - R * 1.9, hx - R * 1.3, hy - R * 1.5); c.quadraticCurveTo(hx - R * 0.6, hy - R * 1.3, hx + R * 0.3, hy - R * 0.9); c.closePath(); contorno(c, '#24212c', 4);
    el(c, hx - R * 0.2, hy - R * 0.95, 7, 5); contorno(c, '#9aa3b4', 3);
    // cicatriz
    linha(c, '#3d5f22', 3, () => { c.moveTo(hx + R * 0.5, hy - R * 0.5); c.lineTo(hx + R * 0.75, hy + R * 0.2); });
  },
  torsoExtra: (c, o, p, g) => {
    const { topo, omb } = g;
    c.beginPath(); c.moveTo(-omb * 0.2, topo - 4); c.quadraticCurveTo(omb * 0.9, topo - 16, omb * 1.1, topo + 14); c.lineTo(omb * 0.4, topo + 20); c.closePath(); contorno(c, gr(c, omb * 0.6, topo, 22, '#7d8596'), 4);
    for (const x of [omb * 0.3, omb * 0.7]) { poli(c, [x - 5, topo - 6, x, topo - 20, x + 5, topo - 6]); contorno(c, '#d8dde6', 3); }
    linha(c, OL, 7, () => { c.moveTo(-omb, topo + 6); c.lineTo(omb * 0.6, g.hipY - 6); });
    linha(c, '#6b4a2a', 4, () => { c.moveTo(-omb, topo + 6); c.lineTo(omb * 0.6, g.hipY - 6); });
  },
  arma: machado,
});
const defEsqueleto = () => ({
  osso: true, pele: '#ece6d2', olhos: '#c86bff', roupa: '#5a4f45', calca: '#555', bota: '#555', cabR: 33, perna: 44, tronco: 52, larg: 0.95, cabX: 8,
  torsoFn: (c, o, p, g) => {
    const { topo, hipY } = g;
    // coluna + costelas
    cap(c, 0, topo, 0, hipY, 4); contorno(c, '#d8d1bb', 4);
    for (let i = 0; i < 4; i++) { const y = topo + 8 + i * 9, w = 20 - i * 2; c.beginPath(); c.ellipse(0, y, w, 6, 0, PI * 0.05, PI * 0.95); c.lineWidth = 9; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#ece6d2'; c.stroke(); }
    el(c, 0, hipY, 15, 7); contorno(c, '#ece6d2', 4);
    // trapos
    c.beginPath(); c.moveTo(-16, hipY - 2); c.lineTo(16, hipY - 2); c.lineTo(12, hipY + 16); c.lineTo(4, hipY + 10); c.lineTo(-2, hipY + 18); c.lineTo(-10, hipY + 9); c.lineTo(-16, hipY + 14); c.closePath(); contorno(c, '#5d4a6e', 3.5);
  },
  cranio: (c, o, p, { hx, hy, R }) => {
    cap(c, hx - 4, hy + R * 0.6, hx - 4, hy + R * 1.1, 5); contorno(c, '#d8d1bb', 4);
    c.beginPath(); c.moveTo(hx - R, hy); c.bezierCurveTo(hx - R, hy - R * 1.3, hx + R * 1.05, hy - R * 1.25, hx + R, hy + R * 0.05);
    c.quadraticCurveTo(hx + R, hy + R * 0.45, hx + R * 0.75, hy + R * 0.5); c.lineTo(hx + R * 0.7, hy + R * 0.9); c.lineTo(hx - R * 0.1, hy + R * 0.9); c.lineTo(hx - R * 0.15, hy + R * 0.55);
    c.quadraticCurveTo(hx - R, hy + R * 0.5, hx - R, hy); c.closePath();
    contorno(c, gr(c, hx, hy, R, '#efe9d6', -0.2, -0.5, 0.3));
    for (const [x, r] of [[hx + R * 0.05, R * 0.26], [hx + R * 0.6, R * 0.2]]) { el(c, x, hy + R * 0.05, r, r * 1.1); c.fillStyle = '#1b1222'; c.fill(); brilho(c, x + 2, hy + R * 0.08, r * 1.4, 'rgba(200,110,255,1)', 0.9); el(c, x + 2, hy + R * 0.08, r * 0.3, r * 0.3); c.fillStyle = '#f6dcff'; c.fill(); }
    poli(c, [hx + R * 0.38, hy + R * 0.32, hx + R * 0.45, hy + R * 0.48, hx + R * 0.3, hy + R * 0.48]); c.fillStyle = '#1b1222'; c.fill();
    for (let i = 0; i < 4; i++) linha(c, OL, 2.5, () => { const x = hx + R * 0.05 + i * R * 0.17; c.moveTo(x, hy + R * 0.62); c.lineTo(x, hy + R * 0.88); });
    linha(c, '#b8ae92', 2.5, () => { c.moveTo(hx - R * 0.3, hy - R * 0.7); c.lineTo(hx - R * 0.1, hy - R * 0.45); c.lineTo(hx - R * 0.25, hy - R * 0.3); });
    // elmo enferrujado
    c.beginPath(); c.moveTo(hx - R * 1.1, hy - R * 0.25); c.bezierCurveTo(hx - R * 1.1, hy - R * 1.4, hx + R * 1.1, hy - R * 1.4, hx + R * 1.1, hy - R * 0.25); c.closePath(); contorno(c, gr(c, hx, hy - R * 0.6, R, '#8a6a4a', -0.3, -0.5, 0.35));
    c.beginPath(); c.moveTo(hx - R * 0.1, hy - R * 1.15); c.lineTo(hx + R * 0.1, hy - R * 1.75); c.lineTo(hx + R * 0.3, hy - R * 1.1); c.closePath(); contorno(c, '#a8323a', 3);
  },
  arma: (c, ang, p) => { c.rotate(-ang + 0.6); c.beginPath(); c.moveTo(-4, -4); c.lineTo(-3, -52); c.lineTo(3, -58); c.lineTo(4, -4); c.closePath(); contorno(c, gl(c, -4, 0, 4, 0, ['#c7b9a0', '#9b8a70', '#6a5a44']), 3.5); c.beginPath(); c.rect(-11, -6, 22, 6); contorno(c, '#6b5a44', 3); },
  armaTras: escudo('#7a5a3a', '#5a5a62', (c, x, y) => { linha(c, '#4a3524', 3, () => { c.moveTo(x - 18, y - 6); c.lineTo(x + 18, y - 6); c.moveTo(x - 18, y + 8); c.lineTo(x + 18, y + 8); }); }),
});
const defTroll = () => ({
  pele: '#7d93b8', olhos: '#ffcf2a', mau: '#fff1a8', roupa: '#7d93b8', manga: '#7d93b8', calca: '#7d93b8', bota: '#5f7396', luva: null,
  cabR: 30, perna: 52, tronco: 74, larg: 1.95, cintura: 30, saia: 22, pernaW: 15, bracoW: 15, braco: 54, boca: 'presas', cabX: 16, olhoY: 4,
  torsoFn: (c, o, p, g) => {
    torso(c, o, p, g);
    const { topo, hipY, omb } = g;
    // barriga
    el(c, 10, hipY - 22, omb * 0.75, 28); contorno(c, gr(c, 10, hipY - 22, 40, '#97abcc', -0.2, -0.4, 0.3), 4);
    // tanga de pele
    c.beginPath(); c.moveTo(-omb * 0.95, hipY - 4); c.lineTo(omb * 0.9, hipY - 4); c.lineTo(omb * 0.7, hipY + 26); c.lineTo(omb * 0.3, hipY + 18); c.lineTo(0, hipY + 30); c.lineTo(-omb * 0.4, hipY + 18); c.lineTo(-omb * 0.9, hipY + 24); c.closePath();
    contorno(c, gl(c, 0, hipY, 0, hipY + 30, ['#a07a54', '#7a5a3c', '#4f3826']), 4);
    // pele nos ombros
    c.beginPath(); c.moveTo(-omb - 4, topo + 10); c.quadraticCurveTo(-omb, topo - 14, 0, topo - 12); c.quadraticCurveTo(omb, topo - 14, omb + 6, topo + 10); c.lineTo(omb * 0.5, topo + 16); c.lineTo(0, topo + 6); c.lineTo(-omb * 0.5, topo + 18); c.closePath();
    contorno(c, gl(c, 0, topo - 14, 0, topo + 16, ['#c9a47a', '#8f6c48', '#5a4028']), 4);
  },
  cabelo: (c, o, p, { hx, hy, R }) => {
    // coroa
    const y = hy - R * 0.75;
    c.beginPath(); c.moveTo(hx - R * 0.8, y + 6); c.lineTo(hx - R * 0.9, y - 16); c.lineTo(hx - R * 0.45, y - 4); c.lineTo(hx, y - 22); c.lineTo(hx + R * 0.45, y - 4); c.lineTo(hx + R * 0.9, y - 16); c.lineTo(hx + R * 0.85, y + 6); c.closePath();
    contorno(c, gl(c, 0, y - 22, 0, y + 6, ['#fff1a0', '#f2c03a', '#a8761a']), 4);
    for (const dx of [-0.45, 0, 0.45]) { el(c, hx + dx * R, y, 3.5, 3.5); c.fillStyle = dx ? '#ff3b5c' : '#3bc8ff'; c.fill(); }
    // nariz
    el(c, hx + R * 0.72, hy + R * 0.3, R * 0.3, R * 0.22); contorno(c, gr(c, hx + R * 0.72, hy + R * 0.3, R * 0.3, '#6f86ad'), 3.5);
  },
  armaTras: porrete,
});

function lobo(c, p) {
  const t = p.t, s = Math.sin(t * TAU), k = Math.cos(t * TAU);
  const pel = '#7c8796', esc = '#525b6b', cla = '#c9cfd8';
  c.save(); c.translate(128, 240);
  const by = -Math.abs(k) * 5;
  const perna = (x, y, a, tras) => {
    c.save(); c.translate(x, y + by); c.rotate(a);
    const col = tras ? S(pel, 0.3) : pel;
    cap(c, 0, 0, 0, 34, 9, 6); contorno(c, gl(c, -9, 0, 9, 0, [L(col, 0.2), col, S(col, 0.3)]), 4);
    el(c, 4, 38, 9, 6); contorno(c, S(col, 0.15), 4);
    c.restore();
  };
  // cauda
  c.beginPath(); c.moveTo(-58, -92 + by); c.quadraticCurveTo(-100, -100 + s * 8, -112, -70 + s * 10); c.quadraticCurveTo(-92, -78, -60, -72 + by); c.closePath();
  contorno(c, gl(c, -110, -90, -60, -70, [cla, pel, esc]));
  perna(36, -70, -s * 0.6, true); perna(-48, -72, s * 0.6, true);
  // corpo
  c.beginPath(); c.moveTo(-66, -84 + by); c.bezierCurveTo(-60, -122 + by, 30, -124 + by, 58, -104 + by); c.bezierCurveTo(72, -88 + by, 58, -64 + by, 36, -62 + by);
  c.bezierCurveTo(0, -56 + by, -40, -58 + by, -60, -64 + by); c.closePath();
  contorno(c, gl(c, 0, -124, 0, -58, [L(pel, 0.2), pel, S(pel, 0.4)]));
  c.save(); c.clip(); el(c, 0, -60 + by, 60, 14); c.fillStyle = cla; c.globalAlpha = 0.7; c.fill(); c.restore();
  // pelagem das costas
  linha(c, esc, 3, () => { for (let i = 0; i < 6; i++) { const x = -50 + i * 16; c.moveTo(x, -112 + by + Math.abs(x) * 0.05); c.lineTo(x + 8, -104 + by); } });
  perna(40, -72, s * 0.6, false); perna(-44, -74, -s * 0.6, false);
  // cabeça
  c.save(); c.translate(62, -110 + by - k * 2); c.rotate(0.12 + s * 0.04);
  c.beginPath(); c.moveTo(-26, 10); c.quadraticCurveTo(-30, -24, -2, -28); c.quadraticCurveTo(22, -28, 34, -10); c.lineTo(56, -4); c.quadraticCurveTo(62, 4, 52, 10); c.lineTo(20, 18); c.quadraticCurveTo(-10, 30, -26, 10); c.closePath();
  contorno(c, gr(c, 4, -6, 34, pel, -0.2, -0.5, 0.3));
  for (const [x, cor] of [[-18, S(pel, 0.3)], [-4, pel]]) { poli(c, [x - 8, -22, x - 2, -52, x + 10, -24]); contorno(c, cor, 4); poli(c, [x - 3, -26, x - 1, -42, x + 5, -26]); c.fillStyle = '#c98b9b'; c.fill(); }
  el(c, 58, 0, 6, 5); c.fillStyle = OL; c.fill();
  c.beginPath(); c.moveTo(20, 10); c.lineTo(54, 8); c.lineTo(48, 14); c.lineTo(18, 18); c.closePath(); c.fillStyle = '#6b1a26'; c.fill();
  c.fillStyle = '#fff'; for (const x of [26, 36, 46]) { poli(c, [x, 9, x + 4, 9, x + 2, 15]); c.fill(); }
  el(c, 16, -12, 6, 5, -0.3); c.fillStyle = '#ffd23a'; c.fill(); brilho(c, 16, -12, 14, 'rgba(255,80,40,1)', 0.8); el(c, 17, -12, 2, 3.5); c.fillStyle = OL; c.fill();
  linha(c, OL, 3.5, () => { c.moveTo(6, -20); c.lineTo(24, -16); });
  c.restore();
  // juba
  c.beginPath(); c.moveTo(30, -118 + by); for (let i = 0; i < 5; i++) c.lineTo(34 + i * 4 + (i % 2) * 10, -96 + by + i * 7); c.lineTo(30, -70 + by); c.quadraticCurveTo(18, -95 + by, 30, -118 + by); c.closePath();
  contorno(c, cla, 3.5);
  c.restore();
}

function morcego(c, p) {
  const t = p.t, f = Math.sin(t * TAU);
  c.save(); c.translate(128, 120 + Math.cos(t * TAU) * 6);
  const asa = (lado, tras) => {
    c.save(); c.scale(lado, 1); c.rotate(-0.15 + f * 0.55);
    const col = tras ? '#3c1f55' : '#5e2f86';
    c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(50, -60, 108, -40);
    c.quadraticCurveTo(96, -20, 100, 4); c.quadraticCurveTo(82, -6, 70, 12); c.quadraticCurveTo(54, 0, 40, 18); c.quadraticCurveTo(26, 6, 6, 14); c.closePath();
    contorno(c, gl(c, 0, -50, 0, 20, [L(col, 0.25), col, S(col, 0.4)]));
    linha(c, S(col, 0.5), 3, () => { c.moveTo(4, -6); c.lineTo(100, 2); c.moveTo(4, -6); c.lineTo(70, 10); c.moveTo(4, -6); c.lineTo(40, 16); });
    c.restore();
  };
  asa(-1, true);
  // orelhas
  for (const x of [-14, 10]) { poli(c, [x - 8, -24, x, -58, x + 10, -26]); contorno(c, '#4a2468', 4); }
  el(c, 0, -4, 30, 34); contorno(c, gr(c, 0, -4, 34, '#6a3592', -0.2, -0.5, 0.35));
  el(c, 0, 12, 18, 18); c.fillStyle = '#8a5ab0'; c.fill();
  for (const x of [-11, 11]) { el(c, x, -14, 9, 8); c.fillStyle = '#ffe04a'; c.fill(); brilho(c, x, -14, 18, 'rgba(255,60,60,1)', 0.9); el(c, x + 2, -14, 3, 6); c.fillStyle = OL; c.fill(); }
  c.beginPath(); c.moveTo(-10, 6); c.quadraticCurveTo(0, 14, 10, 6); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
  c.fillStyle = '#fff'; poli(c, [-7, 7, -3, 8, -5, 16]); c.fill(); poli(c, [3, 8, 7, 7, 5, 16]); c.fill();
  asa(1, false);
  c.restore();
}

function golem(c, p) {
  const t = p.t, s = Math.sin(t * TAU), k = Math.cos(t * TAU);
  const pedra = '#8c8578', musgo = '#5f9a3e', runa = '#5ff0ff';
  c.save(); c.translate(128, 246);
  const by = -Math.abs(k) * 4;
  const bloco = (cx, cy, w, h, col, rot = 0) => {
    c.save(); c.translate(cx, cy); c.rotate(rot);
    poli(c, [-w * 0.5, -h * 0.35, -w * 0.3, -h * 0.5, w * 0.35, -h * 0.48, w * 0.5, -h * 0.2, w * 0.45, h * 0.4, w * 0.1, h * 0.5, -w * 0.45, h * 0.42]);
    contorno(c, gl(c, -w * 0.5, -h * 0.5, w * 0.5, h * 0.5, [L(col, 0.3), col, S(col, 0.4)]), 5);
    c.restore();
  };
  const perna = (x, a, tras) => { c.save(); c.translate(x, -62 + by); c.rotate(a); const col = tras ? S(pedra, 0.25) : pedra; bloco(0, 18, 34, 38, col); bloco(2, 48, 40, 26, col); c.restore(); };
  const braco = (x, a, tras) => {
    c.save(); c.translate(x, -150 + by); c.rotate(a); const col = tras ? S(pedra, 0.25) : pedra;
    bloco(0, 20, 38, 42, col); bloco(0, 60, 44, 40, col);
    if (!tras) { linha(c, runa, 3, () => { c.moveTo(-8, 52); c.lineTo(2, 62); c.lineTo(-4, 72); }); brilho(c, -2, 62, 22, 'rgba(90,240,255,1)', 0.6); }
    c.restore();
  };
  braco(-50, s * 0.35, true); perna(-20, -s * 0.4, true); perna(22, s * 0.4, false);
  // tronco
  bloco(0, -122 + by, 120, 96, pedra);
  c.save(); c.translate(0, -122 + by);
  // musgo no topo
  c.beginPath(); c.moveTo(-58, -30); c.quadraticCurveTo(-30, -56, 10, -48); c.quadraticCurveTo(44, -50, 58, -24); c.quadraticCurveTo(40, -30, 30, -20); c.quadraticCurveTo(10, -32, -10, -22); c.quadraticCurveTo(-34, -34, -58, -30); c.closePath();
  contorno(c, gl(c, 0, -56, 0, -20, [L(musgo, 0.3), musgo, S(musgo, 0.3)]), 4);
  // runa central
  brilho(c, 6, 10, 46, 'rgba(90,240,255,1)', 0.75);
  linha(c, OL, 8, () => { c.moveTo(-14, -10); c.lineTo(6, 4); c.lineTo(-8, 18); c.lineTo(16, 32); c.moveTo(6, 4); c.lineTo(26, -6); });
  linha(c, runa, 4.5, () => { c.moveTo(-14, -10); c.lineTo(6, 4); c.lineTo(-8, 18); c.lineTo(16, 32); c.moveTo(6, 4); c.lineTo(26, -6); });
  c.restore();
  // cabeça
  bloco(20, -186 + by + k * 2, 50, 38, L(pedra, 0.08));
  for (const x of [22, 36]) { brilho(c, x, -188 + by + k * 2, 14, 'rgba(90,240,255,1)', 1); el(c, x, -188 + by + k * 2, 4, 3); c.fillStyle = '#eaffff'; c.fill(); }
  braco(56, -s * 0.35, false);
  c.restore();
}

function dragao(c, p) {
  const t = p.t, f = Math.sin(t * TAU), s = Math.sin(t * TAU), k = Math.cos(t * TAU);
  const esc = '#c2302a', bar = '#f2b25a', asa = '#7a1f2e';
  c.save(); c.translate(128, 196 + k * 5);
  c.scale(0.92, 0.92);
  const asaF = (tras) => {
    c.save(); c.translate(-6, -50); c.rotate(tras ? 0.25 + f * 0.5 : -0.05 + f * 0.6); if (tras) c.scale(0.85, 0.85);
    const col = tras ? S(asa, 0.35) : asa;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(30, -84); c.quadraticCurveTo(70, -96, 120, -70);
    c.quadraticCurveTo(100, -50, 108, -22); c.quadraticCurveTo(84, -30, 76, -6); c.quadraticCurveTo(58, -18, 46, 6); c.quadraticCurveTo(30, -4, 14, 14); c.closePath();
    contorno(c, gl(c, 0, -90, 60, 10, [L(col, 0.25), col, S(col, 0.4)]));
    linha(c, OL, 6, () => { c.moveTo(0, 0); c.lineTo(30, -84); c.lineTo(120, -70); c.moveTo(30, -84); c.lineTo(108, -22); c.moveTo(30, -84); c.lineTo(76, -6); c.moveTo(30, -84); c.lineTo(46, 6); });
    linha(c, tras ? '#6b2a1e' : '#a8433a', 3, () => { c.moveTo(0, 0); c.lineTo(30, -84); c.lineTo(120, -70); c.moveTo(30, -84); c.lineTo(108, -22); c.moveTo(30, -84); c.lineTo(76, -6); c.moveTo(30, -84); c.lineTo(46, 6); });
    c.restore();
  };
  asaF(true);
  // cauda
  c.beginPath(); c.moveTo(-40, -20); c.quadraticCurveTo(-90, -10 + s * 6, -112, 20 + s * 10); c.lineTo(-124, 30 + s * 10); c.lineTo(-108, 12 + s * 10); c.quadraticCurveTo(-80, 2, -36, 4); c.closePath();
  contorno(c, gl(c, -110, -20, -40, 10, [S(esc, 0.2), esc, S(esc, 0.4)]));
  poli(c, [-118, 20 + s * 10, -134, 18 + s * 10, -124, 38 + s * 10]); contorno(c, bar, 3);
  // pernas de trás
  for (const [x, a, tr] of [[-26, -s * 0.5, true], [-14, s * 0.5, false]]) {
    c.save(); c.translate(x, -4); c.rotate(a); const col = tr ? S(esc, 0.3) : esc;
    cap(c, 0, 0, 2, 34, 13, 8); contorno(c, gl(c, -12, 0, 12, 0, [L(col, 0.2), col, S(col, 0.3)]), 4);
    poli(c, [-4, 34, 14, 36, 18, 44, -8, 44]); contorno(c, S(col, 0.2), 4); c.restore();
  }
  // corpo
  el(c, 0, -14, 52, 34, -0.12); contorno(c, gr(c, 0, -14, 52, esc, -0.2, -0.5, 0.35));
  c.save(); el(c, 0, -14, 52, 34, -0.12); c.clip(); el(c, 8, 10, 46, 18, -0.12); c.fillStyle = bar; c.fill();
  linha(c, S(bar, 0.3), 2.5, () => { for (let i = -3; i < 4; i++) { c.moveTo(i * 12 - 4, -2); c.lineTo(i * 12, 20); } }); c.restore();
  // pescoço e cabeça
  c.beginPath(); c.moveTo(24, -40); c.quadraticCurveTo(44, -80, 66, -96 + k * 3); c.lineTo(84, -86 + k * 3); c.quadraticCurveTo(64, -60, 48, -6); c.closePath();
  contorno(c, gl(c, 30, -90, 60, -10, [L(esc, 0.2), esc, S(esc, 0.3)]));
  linha(c, bar, 7, () => { c.moveTo(48, -10); c.quadraticCurveTo(60, -56, 80, -84 + k * 3); });
  // espinhos nas costas
  for (let i = 0; i < 6; i++) { const x = -38 + i * 14, y = -46 + Math.abs(i - 2) * 2 - (i > 3 ? (i - 3) * 14 : 0); poli(c, [x - 6, y + 6, x + 2, y - 10, x + 8, y + 6]); contorno(c, bar, 3); }
  c.save(); c.translate(76, -100 + k * 3); c.rotate(0.15);
  // chifres
  for (const [x, col] of [[-12, '#cbb79a'], [-2, '#efe2c8']]) { c.beginPath(); c.moveTo(x, -12); c.quadraticCurveTo(x - 20, -30, x - 30, -26); c.quadraticCurveTo(x - 14, -18, x + 6, -6); c.closePath(); contorno(c, col, 3.5); }
  c.beginPath(); c.moveTo(-16, -6); c.quadraticCurveTo(-12, -22, 10, -20); c.lineTo(40, -10); c.quadraticCurveTo(48, -4, 42, 4); c.lineTo(20, 8); c.lineTo(42, 12); c.quadraticCurveTo(40, 20, 14, 18); c.quadraticCurveTo(-14, 18, -16, -6); c.closePath();
  contorno(c, gr(c, 10, -2, 34, esc, -0.2, -0.5, 0.3));
  brilho(c, 46, 10, 26, 'rgba(255,170,40,1)', 0.8);
  c.fillStyle = '#fff'; for (const x of [24, 32]) { poli(c, [x, 7, x + 4, 7, x + 2, 13]); c.fill(); }
  el(c, 8, -8, 6, 4.5, -0.2); c.fillStyle = '#ffe14a'; c.fill(); brilho(c, 8, -8, 14, 'rgba(255,220,60,1)', 0.9); el(c, 9, -8, 1.8, 4); c.fillStyle = OL; c.fill();
  linha(c, OL, 3, () => { c.moveTo(-2, -16); c.lineTo(16, -12); });
  el(c, 38, -6, 2, 2); c.fillStyle = OL; c.fill();
  c.restore();
  // pernas da frente
  for (const [x, a, tr] of [[22, s * 0.5, true], [34, -s * 0.5, false]]) {
    c.save(); c.translate(x, 0); c.rotate(a); const col = tr ? S(esc, 0.3) : esc;
    cap(c, 0, 0, 0, 30, 10, 7); contorno(c, gl(c, -10, 0, 10, 0, [L(col, 0.2), col, S(col, 0.3)]), 4);
    poli(c, [-4, 30, 14, 32, 16, 40, -8, 40]); contorno(c, S(col, 0.2), 4); c.restore();
  }
  asaF(false);
  c.restore();
}

// ------------------------------------------------------------------ catálogo
const HEROIS = {
  arqueira: { def: defArqueira, anim: animArqueira },
  mago: { def: defMago, anim: animMago },
  gelo: { def: defGelo, anim: animGelo },
  anao: { def: defAnao, anim: animAnao },
  paladino: { def: defPaladino, anim: animPaladino },
};
const INIMIGOS = {
  goblin: { def: defGoblin },
  orc: { def: defOrc },
  esqueleto: { def: defEsqueleto },
  troll: { def: defTroll },
  lobo: { fn: lobo },
  morcego: { fn: morcego },
  golem: { fn: golem },
  dragao: { fn: dragao },
};

function pintar(c, tipo, nv, modo, t) {
  if (HEROIS[tipo]) {
    const h = HEROIS[tipo]; const o = h.def(nv);
    humano(c, o, h.anim(o, modo, t));
  } else {
    const e = INIMIGOS[tipo];
    if (e.fn) e.fn(c, { t });
    else { const o = e.def(); const p = andar(t); if (tipo === 'goblin' || tipo === 'orc' || tipo === 'troll') { p.cabX = 2; } if (tipo === 'troll') { p.porreteInc = -0.15 + p.aB * 0.3; p.aB = -0.5 + p.aB * 0.4; } humano(c, o, p); }
  }
}

// Folha 4x2: inimigos = 8 quadros de andar; heróis = 4 parado + 4 ataque
const cacheFolhas = new Map();
export function folha(tipo, nv = 0) {
  const chave = tipo + nv;
  if (cacheFolhas.has(chave)) return cacheFolhas.get(chave);
  const cv = document.createElement('canvas');
  cv.width = QUADRO * 4; cv.height = QUADRO * 2;
  const c = cv.getContext('2d');
  const heroi = !!HEROIS[tipo];
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate((i % 4) * QUADRO, Math.floor(i / 4) * QUADRO);
    c.beginPath(); c.rect(0, 0, QUADRO, QUADRO); c.clip();
    c.scale(QUADRO / D, QUADRO / D);
    if (heroi) pintar(c, tipo, nv, i < 4 ? 'idle' : 'atk', (i % 4) / 4);
    else pintar(c, tipo, nv, 'walk', i / 8);
    c.restore();
  }
  cacheFolhas.set(chave, cv);
  return cv;
}

// Retrato em alta resolução para menus
export function retrato(tipo, nv = 0, tam = 160, modo = 'idle') {
  const cv = document.createElement('canvas');
  cv.width = tam; cv.height = tam;
  const c = cv.getContext('2d');
  c.scale(tam / D, tam / D);
  pintar(c, tipo, nv, HEROIS[tipo] ? modo : 'walk', 0.12);
  return cv;
}
export const ehHeroi = tipo => !!HEROIS[tipo];
