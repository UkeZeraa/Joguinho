// Mundo 3D de cada fase: terreno com chão pintado, caminhos, lagos, vegetação,
// castelo, portal, céu e luz. Os personagens (2D) ficam por cima disso.
import * as THREE from 'three';
import { rng } from './dados.js';

export const TERRA_W = 96, TERRA_H = 64;
export const AREA = { x: 24, z: 13.5 };     // área jogável (meia largura / meia altura)
export const LARG_CAMINHO = 2.5;

export const BIOMAS = {
  floresta: {
    ceu: ['#3d8fe0', '#bfe3f7'], neblina: '#b9d8e8', nevDens: 0.009, sol: ['#fff0d0', 3.0], hemi: ['#cfe8ff', '#4f6a30', 1.25],
    chao: ['#5d9a3c', '#6eae45', '#4d8833', '#80bd55'], caminho: '#c7a06a', borda: '#7d5f3c', pedra: '#b8aa94', margem: '#c9b27c',
    agua: { tipo: 'agua', cor: '#2f8fc0' }, tint: '#ffffff', particula: 'polen',
    decor: [['arvore', 60], ['pinheiro', 22], ['pedra', 22], ['arbusto', 40], ['cogumelo', 14], ['grama', 1400]],
  },
  deserto: {
    ceu: ['#4b9ee0', '#f7e3bd'], neblina: '#f0dcb4', nevDens: 0.008, sol: ['#fff1c8', 3.3], hemi: ['#ffe9c4', '#b08a52', 1.2],
    chao: ['#e6c487', '#d9b273', '#efd39b', '#cba263'], caminho: '#a97f55', borda: '#7a5634', pedra: '#c9a877', margem: '#7fae5a',
    agua: { tipo: 'agua', cor: '#1fb0b0' }, tint: '#fff8ee', particula: 'poeira',
    decor: [['cacto', 40], ['pedraAreia', 36], ['arvoreMorta', 12], ['palmeira', 16], ['grama', 0]],
  },
  pantano: {
    ceu: ['#3a5058', '#a4b8a0'], neblina: '#8a9e88', nevDens: 0.009, sol: ['#e8f6d8', 2.6], hemi: ['#b8d8c0', '#34442c', 1.3],
    chao: ['#4f6e3e', '#5e7f44', '#435f36', '#6d8a4a'], caminho: '#86704f', borda: '#3d3022', pedra: '#857a6a', margem: '#3d4a2a',
    agua: { tipo: 'agua', cor: '#3c5a34', turva: true }, tint: '#eef8ec', particula: 'vagalume',
    decor: [['arvoreMorta', 36], ['salgueiro', 24], ['pedra', 20], ['cogumeloBrilho', 36], ['junco', 50], ['grama', 900]],
  },
  neve: {
    ceu: ['#5a8fd0', '#dbe8f6'], neblina: '#cfdeee', nevDens: 0.007, sol: ['#fff6ea', 2.1], hemi: ['#cfe4ff', '#6f86a3', 0.85],
    chao: ['#dfe8f3', '#cddaea', '#eaf1f9', '#b6c8de'], caminho: '#7d736c', borda: '#5a524e', pedra: '#a9a6a8', margem: '#b8cde0',
    agua: { tipo: 'gelo', cor: '#a8daf2' }, tint: '#f4f8ff', particula: 'neve',
    decor: [['pinheiroNeve', 80], ['pedraNeve', 28], ['cristalGelo', 22], ['grama', 0]],
  },
  vulcao: {
    ceu: ['#1d0b0b', '#a3412a'], neblina: '#4a2219', nevDens: 0.016, sol: ['#ffb27a', 2.6], hemi: ['#ff9a6a', '#2a1410', 1.0],
    chao: ['#3b3130', '#2f2727', '#47393a', '#54403a'], caminho: '#6e5e52', borda: '#2a201c', pedra: '#5a4c48', margem: '#ff6a1a',
    agua: { tipo: 'lava', cor: '#ff5a10' }, tint: '#fff0e4', particula: 'brasa',
    decor: [['pedraVulcao', 50], ['cristalFogo', 28], ['arvoreQueimada', 26], ['grama', 0]],
  },
};

// ------------------------------------------------------------------ ruído
function criarRuido(seed) {
  const r = rng(seed), P = new Float32Array(512);
  for (let i = 0; i < 512; i++) P[i] = r();
  const h = (x, y) => P[((x * 73856093) ^ (y * 19349663)) & 511];
  const sm = t => t * t * (3 - 2 * t);
  const v = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x, y, o = 4) => { let s = 0, f = 1, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += v(x * f, y * f) * a; n += a; f *= 2.03; a *= 0.5; } return s / n; };
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ geometria
function juntar(partes) {
  // partes: [{ g: BufferGeometry, cor: '#hex' | fn(pos,normal)->[r,g,b], m: Matrix4 }]
  let nv = 0, ni = 0;
  const prep = partes.map(p => {
    const g = p.g.index ? p.g : p.g;
    if (p.m) g.applyMatrix4(p.m);
    g.computeVertexNormals();
    nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count;
    return { g, cor: p.cor };
  });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  const cc = new THREE.Color();
  for (const { g, cor } of prep) {
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      pos.set([P.getX(i), P.getY(i), P.getZ(i)], (ov + i) * 3);
      nor.set([N.getX(i), N.getY(i), N.getZ(i)], (ov + i) * 3);
      if (typeof cor === 'function') { const k = cor(P.getX(i), P.getY(i), P.getZ(i), N.getY(i)); col.set(k, (ov + i) * 3); }
      else { cc.set(cor).convertSRGBToLinear(); col.set([cc.r, cc.g, cc.b], (ov + i) * 3); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov;
    else for (let i = 0; i < P.count; i++) idx[oi + i] = i + ov;
    ov += P.count; oi += g.index ? g.index.count : P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
function deformar(g, ruido, amp, freq = 1.3) {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const n = ruido(x * freq + 10, z * freq + y * freq * 0.7 + 3, 3) - 0.5;
    const l = Math.hypot(x, y, z) || 1;
    P.setXYZ(i, x + x / l * n * amp, y + y / l * n * amp, z + z / l * n * amp);
  }
  return g;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, sy, sz));
const lin = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function geoDecor(tipo, ruido, B) {
  const tronco = '#6b4a2e';
  switch (tipo) {
    case 'arvore': {
      const f = [lin('#3f8a2e'), lin('#6cbf3e')];
      const folha = (x, y, z, ny) => mixc(f[0], f[1], Math.min(1, Math.max(0, ny * 0.6 + 0.35 + (ruido(x * 3, z * 3 + y) - 0.5))));
      return juntar([
        { g: new THREE.CylinderGeometry(0.16, 0.26, 1.6, 8), m: M(0, 0.8, 0), cor: tronco },
        { g: deformar(new THREE.SphereGeometry(1.05, 16, 12), ruido, 0.5), m: M(0, 2.2, 0), cor: folha },
        { g: deformar(new THREE.SphereGeometry(0.75, 14, 10), ruido, 0.4), m: M(0.6, 1.8, 0.3), cor: folha },
        { g: deformar(new THREE.SphereGeometry(0.7, 14, 10), ruido, 0.4), m: M(-0.55, 1.9, -0.25), cor: folha },
        { g: deformar(new THREE.SphereGeometry(0.62, 12, 10), ruido, 0.3), m: M(0.1, 2.9, 0.1), cor: folha },
      ]);
    }
    case 'arbusto': {
      const f = [lin('#3a7a2a'), lin('#7cc44a')];
      const folha = (x, y, z, ny) => mixc(f[0], f[1], Math.min(1, Math.max(0, ny * 0.5 + 0.4)));
      return juntar([
        { g: deformar(new THREE.SphereGeometry(0.55, 12, 8), ruido, 0.3), m: M(0, 0.35, 0, 0, 0, 0, 1, 0.75), cor: folha },
        { g: deformar(new THREE.SphereGeometry(0.4, 10, 8), ruido, 0.25), m: M(0.45, 0.28, 0.1, 0, 0, 0, 1, 0.8), cor: folha },
        // flores
        { g: new THREE.SphereGeometry(0.08, 6, 4), m: M(0.2, 0.72, 0.3), cor: '#ff6fae' },
        { g: new THREE.SphereGeometry(0.08, 6, 4), m: M(-0.25, 0.65, 0.25), cor: '#ffe14a' },
        { g: new THREE.SphereGeometry(0.08, 6, 4), m: M(0.5, 0.58, 0.32), cor: '#ff6fae' },
      ]);
    }
    case 'pinheiro': case 'pinheiroNeve': {
      const neve = tipo === 'pinheiroNeve';
      const v1 = lin(neve ? '#2a5a40' : '#2a6a3a'), v2 = lin(neve ? '#3f7a54' : '#4f9a4a'), br = lin('#f6faff');
      const cor = (x, y, z, ny) => { const b = mixc(v1, v2, Math.min(1, y / 4)); return neve && ny > 0.72 && ruido(x * 4, z * 4 + y * 3) > 0.52 ? br : b; };
      const partes = [{ g: new THREE.CylinderGeometry(0.14, 0.22, 1.2, 7), m: M(0, 0.6, 0), cor: tronco }];
      for (let i = 0; i < 4; i++) partes.push({ g: deformar(new THREE.ConeGeometry(1.25 - i * 0.26, 1.4, 12, 2), ruido, 0.12, 2), m: M(0, 1.3 + i * 0.75, 0), cor });
      return juntar(partes);
    }
    case 'pedra': case 'pedraAreia': case 'pedraNeve': case 'pedraVulcao': {
      const base = { pedra: '#8f8a82', pedraAreia: '#c49a62', pedraNeve: '#8d8c94', pedraVulcao: '#3a3030' }[tipo];
      const b = lin(base), cl = lin(tipo === 'pedraNeve' ? '#f4f8ff' : tipo === 'pedra' ? '#6a9a4a' : base);
      const cor = (x, y, z, ny) => (ny > 0.6 && (tipo === 'pedraNeve' || tipo === 'pedra') && ruido(x * 3, z * 3) > 0.45) ? cl : mixc(b, mixc(b, [1, 1, 1], 0.2), ruido(x * 4, y * 4 + z));
      return juntar([
        { g: deformar(new THREE.SphereGeometry(0.7, 9, 7), ruido, 0.7, 1.6), m: M(0, 0.25, 0, 0, 0, 0, 1.2, 0.75, 1), cor },
        { g: deformar(new THREE.SphereGeometry(0.4, 8, 6), ruido, 0.4, 2), m: M(0.75, 0.12, 0.3, 0, 0, 0, 1, 0.7, 1), cor },
      ]);
    }
    case 'cacto': {
      const v = lin('#4f8f3a'), v2 = lin('#7ab85a');
      const cor = (x, y, z, ny) => mixc(v, v2, (Math.sin(Math.atan2(z, x) * 8) * 0.5 + 0.5) * 0.6);
      return juntar([
        { g: new THREE.CapsuleGeometry(0.28, 2.0, 6, 14), m: M(0, 1.2, 0), cor },
        { g: new THREE.CapsuleGeometry(0.18, 0.6, 5, 12), m: M(0.42, 1.3, 0, 0, 0, -0.0), cor },
        { g: new THREE.CapsuleGeometry(0.17, 0.5, 5, 12), m: M(0.3, 1.1, 0, 0, 0, PI2(0.5)), cor },
        { g: new THREE.CapsuleGeometry(0.16, 0.5, 5, 12), m: M(-0.4, 1.7, 0), cor },
        { g: new THREE.CapsuleGeometry(0.15, 0.4, 5, 12), m: M(-0.27, 1.5, 0, 0, 0, -PI2(0.5)), cor },
        { g: new THREE.SphereGeometry(0.1, 6, 5), m: M(0, 2.42, 0), cor: '#ff5a8a' },
      ]);
    }
    case 'palmeira': {
      const partes = [];
      for (let i = 0; i < 7; i++) partes.push({ g: new THREE.CylinderGeometry(0.2 - i * 0.012, 0.23 - i * 0.012, 0.55, 8), m: M(Math.sin(i * 0.25) * 0.5, 0.3 + i * 0.5, 0, 0, 0, -0.08 * i), cor: i % 2 ? '#8a6440' : '#a07a50' });
      const topo = new THREE.Vector3(Math.sin(1.5) * 0.5 + 0.15, 3.7, 0);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        const g = new THREE.PlaneGeometry(2.2, 0.55, 8, 1);
        const P = g.attributes.position;
        for (let k = 0; k < P.count; k++) { const x = P.getX(k) + 1.1; P.setXYZ(k, x, -0.18 * x * x + 0.25 * x, P.getY(k) * (1 - x / 2.4)); }
        partes.push({ g, m: M(topo.x, topo.y, topo.z, 0, a, 0), cor: (x, y, z, ny) => lin(y > 3.3 ? '#5aa83a' : '#3d7f2a') });
      }
      return juntar(partes);
    }
    case 'arvoreMorta': case 'arvoreQueimada': case 'salgueiro': {
      const c = tipo === 'arvoreQueimada' ? '#2a2020' : tipo === 'salgueiro' ? '#4a3a2a' : '#5a4636';
      const partes = [{ g: new THREE.CylinderGeometry(0.14, 0.3, 2.6, 8), m: M(0, 1.3, 0, 0, 0, 0.05), cor: c }];
      const ramos = [[0.5, 2.2, 0, 0.9, 1.1], [-0.45, 1.9, 0.1, -0.9, 0.9], [0.1, 2.6, -0.3, 0.3, 0.8], [-0.2, 1.4, 0.3, -0.5, 0.7]];
      for (const [x, y, z, rz, l] of ramos) partes.push({ g: new THREE.CylinderGeometry(0.05, 0.1, l, 6), m: M(x, y, z, z, 0, -rz), cor: c });
      if (tipo === 'salgueiro') {
        const f = lin('#4f6a2a'), f2 = lin('#7a9a3a');
        for (const [x, y, z] of [[0, 2.8, 0], [0.7, 2.4, 0.2], [-0.7, 2.3, -0.1]]) partes.push({ g: deformar(new THREE.SphereGeometry(0.85, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), ruido, 0.35), m: M(x, y - 0.3, z, 0, 0, 0, 1, 1.4, 1), cor: (px, py, pz, ny) => mixc(f, f2, Math.max(0, ny)) });
      }
      return juntar(partes);
    }
    case 'cogumelo': return juntar([
      { g: new THREE.CylinderGeometry(0.08, 0.11, 0.35, 8), m: M(0, 0.17, 0), cor: '#f2ead6' },
      { g: new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m: M(0, 0.32, 0, 0, 0, 0, 1, 0.7, 1), cor: (x, y, z) => ruido(x * 30, z * 30) > 0.62 ? lin('#ffffff') : lin('#d83a2a') },
      { g: new THREE.CylinderGeometry(0.05, 0.07, 0.22, 7), m: M(0.3, 0.11, 0.15), cor: '#f2ead6' },
      { g: new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: M(0.3, 0.21, 0.15, 0, 0, 0, 1, 0.7, 1), cor: '#d83a2a' },
    ]);
    case 'junco': {
      const partes = [];
      for (let i = 0; i < 6; i++) { const a = i * 1.1, r = 0.15 + (i % 3) * 0.08; partes.push({ g: new THREE.CylinderGeometry(0.015, 0.03, 1.1 + (i % 3) * 0.3, 4), m: M(Math.cos(a) * r, 0.55, Math.sin(a) * r, Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15), cor: '#6a7a3a' }); }
      partes.push({ g: new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), m: M(0.15, 1.2, 0), cor: '#5a3a22' });
      partes.push({ g: new THREE.CapsuleGeometry(0.05, 0.22, 3, 6), m: M(-0.12, 1.35, 0.1), cor: '#5a3a22' });
      return juntar(partes);
    }
    case 'grama': {
      const partes = [];
      const c0 = lin(B.chao[2]), c1 = lin(L2(B.chao[3]));
      for (let i = 0; i < 5; i++) {
        const g = new THREE.BufferGeometry();
        const h = 0.35 + (i % 3) * 0.12, w = 0.06;
        g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, 0.04, h, 0], 3));
        partes.push({ g, m: M(Math.cos(i * 1.3) * 0.1, 0, Math.sin(i * 1.3) * 0.1, Math.sin(i) * 0.3, i * 1.26, Math.cos(i) * 0.3), cor: (x, y) => mixc(c0, c1, Math.min(1, y / 0.4)) });
      }
      return juntar(partes);
    }
  }
  return null;
}
const PI2 = t => Math.PI * t;
const L2 = h => { const c = new THREE.Color(h); c.offsetHSL(0, 0.05, 0.1); return '#' + c.getHexString(); };

function geoCristal(ruido) {
  const partes = [];
  const r = rng(5);
  for (let i = 0; i < 5; i++) {
    const a = r() * 6.28, d = i ? 0.35 + r() * 0.25 : 0, h = i ? 0.6 + r() * 0.6 : 1.4;
    const g = new THREE.OctahedronGeometry(0.25, 0); g.scale(1, h / 0.25 * 0.5, 1);
    partes.push({ g, m: M(Math.cos(a) * d, h * 0.45, Math.sin(a) * d, (r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6), cor: '#ffffff' });
  }
  return juntar(partes);
}

// ------------------------------------------------------------------ texturas pintadas
function texturaChao(B, alturaGrid, distCaminho, lagos, vagas, caminhosPts, ruido, r) {
  const W = 2048, H = Math.round(2048 * TERRA_H / TERRA_W);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const px = x => (x / TERRA_W + 0.5) * W, pz = z => (z / TERRA_H + 0.5) * H, esc = W / TERRA_W;
  // base em baixa resolução com ruído e altura
  const bw = 384, bh = Math.round(bw * H / W);
  const base = document.createElement('canvas'); base.width = bw; base.height = bh;
  const bc = base.getContext('2d'), img = bc.createImageData(bw, bh);
  const cs = B.chao.map(h => new THREE.Color(h)), mg = new THREE.Color(B.margem), tmp = new THREE.Color();
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const x = (i / bw - 0.5) * TERRA_W, z = (j / bh - 0.5) * TERRA_H;
    const n = ruido(x * 0.12, z * 0.12, 4), n2 = ruido(x * 0.5 + 50, z * 0.5, 2);
    tmp.copy(cs[0]).lerp(cs[1], ss(0.35, 0.65, n)).lerp(cs[2], ss(0.55, 0.8, n2) * 0.6).lerp(cs[3], ss(0.6, 0.9, ruido(x * 0.2 + 9, z * 0.2, 3)) * 0.7);
    const h = alturaGrid(x, z);
    tmp.multiplyScalar(0.86 + Math.min(0.25, h * 0.05));
    for (const L of lagos) { const d = Math.hypot(x - L.x, z - L.z); tmp.lerp(mg, ss(L.r + 1.4, L.r - 0.2, d) * 0.85); }
    const d = distCaminho(x, z);
    tmp.multiplyScalar(1 - ss(LARG_CAMINHO * 0.5 + 1.6, LARG_CAMINHO * 0.5, d) * 0.18);
    const k = (j * bw + i) * 4;
    img.data[k] = tmp.r * 255; img.data[k + 1] = tmp.g * 255; img.data[k + 2] = tmp.b * 255; img.data[k + 3] = 255;
  }
  bc.putImageData(img, 0, 0);
  c.imageSmoothingQuality = 'high';
  c.drawImage(base, 0, 0, W, H);
  // manchas pintadas
  for (let i = 0; i < 2600; i++) {
    const x = r() * W, y = r() * H, rad = 4 + r() * 22;
    c.globalAlpha = 0.08 + r() * 0.1; c.fillStyle = B.chao[Math.floor(r() * 4)];
    c.beginPath(); c.ellipse(x, y, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, 6.29); c.fill();
  }
  // traços de grama / grãos
  c.lineCap = 'round';
  for (let i = 0; i < 16000; i++) {
    const x = r() * W, y = r() * H;
    c.globalAlpha = 0.25 + r() * 0.3; c.strokeStyle = r() < 0.5 ? new THREE.Color(B.chao[3]).offsetHSL(0, 0, 0.08).getStyle() : new THREE.Color(B.chao[2]).offsetHSL(0, 0, -0.06).getStyle();
    c.lineWidth = 1 + r() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 5); c.stroke();
  }
  // flores
  if (B.particula === 'polen' || B.particula === 'vagalume') {
    const cores = B.particula === 'polen' ? ['#ffffff', '#ffe14a', '#ff7ab8', '#b88aff'] : ['#c8ff7a', '#e0e0a0'];
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H; c.globalAlpha = 0.85; c.fillStyle = cores[Math.floor(r() * cores.length)]; c.beginPath(); c.arc(x, y, 1.5 + r() * 2, 0, 6.29); c.fill(); }
  }
  // fendas de lava no vulcão
  if (B.particula === 'brasa') {
    c.globalAlpha = 0.9;
    for (let i = 0; i < 40; i++) {
      let x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; c.lineTo(x, y); }
      c.strokeStyle = '#ff6a1a'; c.lineWidth = 2 + r() * 2; c.shadowColor = '#ff3a00'; c.shadowBlur = 10; c.stroke();
    }
    c.shadowBlur = 0;
  }
  // caminhos
  c.globalAlpha = 1; c.lineJoin = 'round'; c.lineCap = 'round';
  const tracar = (pts, w, cor, a = 1) => { c.globalAlpha = a; c.strokeStyle = cor; c.lineWidth = w * esc; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(px(p.x), pz(p.z)) : c.moveTo(px(p.x), pz(p.z))); c.stroke(); };
  for (const pts of caminhosPts) tracar(pts, LARG_CAMINHO + 1.0, B.borda, 0.35);
  for (const pts of caminhosPts) tracar(pts, LARG_CAMINHO + 0.35, B.borda, 0.9);
  for (const pts of caminhosPts) tracar(pts, LARG_CAMINHO, B.caminho, 1);
  for (const pts of caminhosPts) tracar(pts, LARG_CAMINHO * 0.45, new THREE.Color(B.caminho).offsetHSL(0, 0, 0.05).getStyle(), 0.5);
  // pedras do calçamento
  const pc = new THREE.Color(B.pedra);
  for (const pts of caminhosPts) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      for (let k = 0; k < 3; k++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * LARG_CAMINHO * 0.46;
        const x = px(p.x + Math.cos(a) * d), y = pz(p.z + Math.sin(a) * d), rr = (0.12 + r() * 0.14) * esc;
        const t = pc.clone().offsetHSL(0, 0, (r() - 0.5) * 0.15);
        c.globalAlpha = 0.85; c.fillStyle = t.getStyle(); c.strokeStyle = 'rgba(30,20,15,0.45)'; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(x, y, rr, rr * (0.6 + r() * 0.3), r() * 3, 0, 6.29); c.fill(); c.stroke();
        c.globalAlpha = 0.35; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x - rr * 0.25, y - rr * 0.25, rr * 0.4, rr * 0.25, 0, 0, 6.29); c.fill();
      }
    }
  }
  // terra sob as vagas
  for (const v of vagas) {
    const g = c.createRadialGradient(px(v.x), pz(v.z), 0, px(v.x), pz(v.z), 1.9 * esc);
    g.addColorStop(0, B.borda); g.addColorStop(0.6, B.borda + '88'); g.addColorStop(1, B.borda + '00');
    c.globalAlpha = 0.7; c.fillStyle = g; c.beginPath(); c.arc(px(v.x), pz(v.z), 1.9 * esc, 0, 6.29); c.fill();
  }
  c.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function texturaRunas(cor) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, '#9a948a'); g.addColorStop(0.8, '#7d776e'); g.addColorStop(1, '#5a554e');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  // lajes
  c.strokeStyle = 'rgba(30,25,20,0.55)'; c.lineWidth = 3;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.moveTo(128 + Math.cos(a) * 52, 128 + Math.sin(a) * 52); c.lineTo(128 + Math.cos(a) * 128, 128 + Math.sin(a) * 128); c.stroke(); }
  c.beginPath(); c.arc(128, 128, 52, 0, 6.29); c.stroke();
  c.beginPath(); c.arc(128, 128, 100, 0, 6.29); c.stroke();
  const r = rng(3);
  for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + r() * 0.08})`; c.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2 + r() * 5); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texturaAnelRunas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  c.translate(128, 128);
  c.strokeStyle = '#fff'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, 0, 118, 0, 6.29); c.stroke();
  c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 96, 0, 6.29); c.stroke();
  c.font = 'bold 18px serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const runas = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  for (let i = 0; i < 20; i++) { c.save(); c.rotate(i / 20 * Math.PI * 2); c.fillText(runas[i % runas.length], 0, -107); c.restore(); }
  const t = new THREE.CanvasTexture(cv); return t;
}
function texturaRuidoNormal(seed) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d'), img = c.createImageData(256, 256), rd = criarRuido(seed);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const f = 8 / 256;
    const h = (a, b) => rd((a % 256) * f, (b % 256) * f, 3);
    const dx = h(i + 1, j) - h(i - 1 + 256, j), dy = h(i, j + 1) - h(i, j - 1 + 256);
    const k = (j * 256 + i) * 4;
    img.data[k] = 128 + dx * 600; img.data[k + 1] = 128 + dy * 600; img.data[k + 2] = 255; img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function texturaLava() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d'), img = c.createImageData(256, 256), rd = criarRuido(91);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const n = rd(i / 32, j / 32, 4), v = Math.pow(Math.abs(n - 0.5) * 2, 0.6);
    const k = (j * 256 + i) * 4;
    img.data[k] = 255; img.data[k + 1] = 60 + (1 - v) * 180; img.data[k + 2] = (1 - v) * 60; img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------ construção da fase
export function criarMundo(renderer, F, fi, qual) {
  const B = BIOMAS[F.bioma];
  const cena = new THREE.Scene();
  const r = rng(4242 + fi * 131), ruido = criarRuido(77 + fi * 13);
  const anim = [];

  // caminhos suaves
  const curvas = F.caminhos.map(pts => {
    const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
    cv.arcLengthDivisions = 600;
    const comp = cv.getLength();
    return { cv, comp, pts: cv.getSpacedPoints(Math.ceil(comp * 2.5)) };
  });
  const todos = curvas.flatMap(c => c.pts);
  // grade espacial para distância ao caminho
  const CEL = 2, gw = Math.ceil(TERRA_W / CEL), gh = Math.ceil(TERRA_H / CEL);
  const grade = Array.from({ length: gw * gh }, () => []);
  for (const p of todos) { const i = Math.floor((p.x + TERRA_W / 2) / CEL), j = Math.floor((p.z + TERRA_H / 2) / CEL); if (i >= 0 && j >= 0 && i < gw && j < gh) grade[j * gw + i].push(p); }
  const distCaminho = (x, z) => {
    const i0 = Math.floor((x + TERRA_W / 2) / CEL), j0 = Math.floor((z + TERRA_H / 2) / CEL);
    let m = 1e9;
    for (let rr = 0; rr < 6; rr++) {
      for (let j = j0 - rr; j <= j0 + rr; j++) for (let i = i0 - rr; i <= i0 + rr; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== rr || i < 0 || j < 0 || i >= gw || j >= gh) continue;
        for (const p of grade[j * gw + i]) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; }
      }
      if (m < ((rr) * CEL) ** 2) break;
    }
    return Math.sqrt(m);
  };

  // vagas para heróis
  const vagas = [];
  for (const cvv of curvas) {
    let lado = 1;
    for (let s = 3; s < cvv.comp; s += 3.6) {
      const u = s / cvv.comp, p = cvv.cv.getPointAt(u), t = cvv.cv.getTangentAt(u);
      for (const ld of [lado, -lado]) {
        const x = p.x - t.z * 2.85 * ld, z = p.z + t.x * 2.85 * ld;
        if (Math.abs(x) > AREA.x - 1.2 || Math.abs(z) > AREA.z - 1.4) continue;
        if (distCaminho(x, z) < 2.6) continue;
        if (vagas.some(v => Math.hypot(v.x - x, v.z - z) < 5.0)) continue;
        vagas.push({ x, z }); lado = -ld; break;
      }
    }
  }

  // lagos
  const lagos = [];
  for (let k = 0; k < 200 && lagos.length < 3; k++) {
    const x = (r() - 0.5) * 2 * (AREA.x + 4), z = (r() - 0.5) * 2 * (AREA.z + 3), rad = 2.2 + r() * 2.6;
    if (distCaminho(x, z) < rad + 2.4) continue;
    if (vagas.some(v => Math.hypot(v.x - x, v.z - z) < rad + 1.8)) continue;
    if (lagos.some(l => Math.hypot(l.x - x, l.z - z) < l.r + rad + 3)) continue;
    lagos.push({ x, z, r: rad });
  }

  // altura
  const altura = (x, z) => {
    const d = distCaminho(x, z);
    let h = (ruido(x * 0.07, z * 0.07, 4) - 0.45) * 2.4 * ss(1.6, 7, d);
    const bx = ss(AREA.x - 1, AREA.x + 9, Math.abs(x)), bz = ss(AREA.z - 1, AREA.z + 8, Math.abs(z));
    h += Math.max(bx, bz) * (3 + ruido(x * 0.1 + 20, z * 0.1, 3) * 7) * ss(2, 9, d);
    h = Math.max(h, -0.15);
    for (const L of lagos) { const dd = Math.hypot(x - L.x, z - L.z); h -= ss(L.r + 1.5, L.r * 0.3, dd) * (1.4 + Math.max(0, h)); }
    for (const v of vagas) { const dv = Math.hypot(x - v.x, z - v.z); h += (0.2 - h) * ss(2.0, 1.3, dv); }
    if (d < LARG_CAMINHO) h = h * ss(LARG_CAMINHO * 0.5, LARG_CAMINHO, d) + 0.02 * (1 - ss(LARG_CAMINHO * 0.5, LARG_CAMINHO, d));
    return h;
  };
  // grade de alturas
  const SX = 240, SZ = 160;
  const hg = new Float32Array((SX + 1) * (SZ + 1));
  for (let j = 0; j <= SZ; j++) for (let i = 0; i <= SX; i++) hg[j * (SX + 1) + i] = altura((i / SX - 0.5) * TERRA_W, (j / SZ - 0.5) * TERRA_H);
  const alturaEm = (x, z) => {
    const fx = Math.min(SX - 0.001, Math.max(0, (x / TERRA_W + 0.5) * SX)), fz = Math.min(SZ - 0.001, Math.max(0, (z / TERRA_H + 0.5) * SZ));
    const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, w = SX + 1;
    return (hg[j * w + i] * (1 - a) + hg[j * w + i + 1] * a) * (1 - b) + (hg[(j + 1) * w + i] * (1 - a) + hg[(j + 1) * w + i + 1] * a) * b;
  };
  for (const v of vagas) v.y = alturaEm(v.x, v.z);

  // terreno
  const geo = new THREE.PlaneGeometry(TERRA_W, TERRA_H, SX, SZ);
  geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, UV = geo.attributes.uv;
  for (let k = 0; k < P.count; k++) {
    const x = P.getX(k), z = P.getZ(k);
    P.setY(k, alturaEm(x, z));
    UV.setXY(k, x / TERRA_W + 0.5, 1 - (z / TERRA_H + 0.5));
  }
  geo.computeVertexNormals();
  const texChao = texturaChao(B, alturaEm, distCaminho, lagos, vagas, curvas.map(c => c.pts), ruido, r);
  texChao.flipY = true;
  const terreno = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texChao, roughness: 0.92, metalness: 0 }));
  terreno.receiveShadow = true;
  cena.add(terreno);
  // chão distante
  const longe = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: new THREE.Color(B.chao[2]).multiplyScalar(0.8), roughness: 1 }));
  longe.rotation.x = -Math.PI / 2; longe.position.y = -0.6; cena.add(longe);

  // água / gelo / lava
  if (lagos.length) {
    const A = B.agua;
    let mat;
    if (A.tipo === 'lava') {
      const t = texturaLava(); t.repeat.set(10, 7);
      mat = new THREE.MeshStandardMaterial({ color: '#3a0a00', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.15, roughness: 0.6 });
      anim.push(dt => { t.offset.x += dt * 0.012; t.offset.y += dt * 0.006; });
    } else if (A.tipo === 'gelo') {
      mat = new THREE.MeshStandardMaterial({ color: A.cor, roughness: 0.08, metalness: 0.1 });
    } else {
      const n = texturaRuidoNormal(8); n.repeat.set(14, 9);
      mat = new THREE.MeshStandardMaterial({ color: A.cor, roughness: A.turva ? 0.35 : 0.06, metalness: 0.15, transparent: true, opacity: A.turva ? 0.92 : 0.82, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35) });
      anim.push(dt => { n.offset.x += dt * 0.02; n.offset.y += dt * 0.011; });
    }
    const agua = new THREE.Mesh(new THREE.PlaneGeometry(TERRA_W, TERRA_H), mat);
    agua.rotation.x = -Math.PI / 2; agua.position.y = -0.38; agua.receiveShadow = A.tipo !== 'lava';
    cena.add(agua);
  }

  // céu
  const ceuMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { cTopo: { value: new THREE.Color(B.ceu[0]) }, cHor: { value: new THREE.Color(B.ceu[1]) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 cTopo, cHor; varying vec3 vP; void main(){ float t = pow(clamp(vP.y,0.0,1.0),0.55); gl_FragColor = vec4(mix(cHor,cTopo,t),1.0); }',
  });
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), ceuMat);
  cena.add(ceu);
  cena.fog = new THREE.FogExp2(B.neblina, B.nevDens);
  cena.background = new THREE.Color(B.ceu[1]);

  // ambiente (reflexos)
  const pm = new THREE.PMREMGenerator(renderer);
  const ceuCena = new THREE.Scene(); ceuCena.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), ceuMat.clone()));
  const chaoRef = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: B.chao[2] })); chaoRef.rotation.x = -Math.PI / 2; chaoRef.position.y = -1; ceuCena.add(chaoRef);
  cena.environment = pm.fromScene(ceuCena, 0.02).texture;
  cena.environmentIntensity = 0.6;
  pm.dispose();

  // luzes
  const hemi = new THREE.HemisphereLight(B.hemi[0], B.hemi[1], B.hemi[2]);
  cena.add(hemi);
  const sol = new THREE.DirectionalLight(B.sol[0], B.sol[1]);
  sol.position.set(-22, 34, 18);
  sol.target.position.set(0, 0, 0);
  if (qual !== 'baixo') {
    sol.castShadow = true;
    sol.shadow.mapSize.set(qual === 'alto' ? 4096 : 2048, qual === 'alto' ? 4096 : 2048);
    const sc = sol.shadow.camera; sc.left = -38; sc.right = 38; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 110;
    sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04; sol.shadow.radius = 3;
  }
  cena.add(sol, sol.target);

  // decoração
  const ocupado = (x, z, rad) => distCaminho(x, z) < LARG_CAMINHO * 0.5 + rad + 0.5 || vagas.some(v => Math.hypot(v.x - x, v.z - z) < 1.6 + rad) || lagos.some(l => Math.hypot(l.x - x, l.z - z) < l.r + rad * 0.5);
  const matDecor = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const matGrama = matDecor.clone();
  matGrama.onBeforeCompile = sh => {
    sh.uniforms.uTempo = { value: 0 };
    anim.push((dt, t) => { sh.uniforms.uTempo.value = t; });
    sh.vertexShader = 'uniform float uTempo;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
      transformed.x += sin(uTempo*2.0 + wp.x*0.7 + wp.z*0.4) * position.y * 0.25;`);
  };
  for (const [tipo, qtd0] of B.decor) {
    const qtd = qual === 'baixo' ? Math.floor(qtd0 * 0.5) : qtd0;
    if (!qtd) continue;
    const brilha = tipo === 'cogumeloBrilho' || tipo === 'cristalGelo' || tipo === 'cristalFogo';
    let g, mat = tipo === 'grama' ? matGrama : matDecor;
    if (brilha) {
      g = tipo === 'cogumeloBrilho' ? geoDecor('cogumelo', ruido, B) : geoCristal(ruido);
      const cor = { cogumeloBrilho: '#5affd0', cristalGelo: '#4fb8e6', cristalFogo: '#ff5a2a' }[tipo];
      mat = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: tipo === 'cristalFogo' ? 1.6 : tipo === 'cristalGelo' ? 0.7 : 1.4, roughness: 0.25, metalness: 0.1, transparent: tipo !== 'cogumeloBrilho', opacity: 0.92 });
    } else g = geoDecor(tipo, ruido, B);
    if (!g) continue;
    const im = new THREE.InstancedMesh(g, mat, qtd);
    const dummy = new THREE.Object3D();
    let n = 0;
    const grande = !['grama', 'cogumelo', 'cogumeloBrilho', 'junco', 'arbusto'].includes(tipo);
    for (let k = 0; k < qtd * 30 && n < qtd; k++) {
      let x, z;
      if (tipo === 'junco' || (tipo === 'palmeira' && lagos.length && r() < 0.7)) {
        const L = lagos[Math.floor(r() * lagos.length)]; if (!L) continue;
        const a = r() * 6.28; x = L.x + Math.cos(a) * (L.r + 0.3 + r() * 1.2); z = L.z + Math.sin(a) * (L.r + 0.3 + r() * 1.2);
      } else {
        // mais denso nas bordas para emoldurar a área
        x = (r() - 0.5) * (TERRA_W - 6); z = (r() - 0.5) * (TERRA_H - 6);
        const dentro = Math.abs(x) < AREA.x && Math.abs(z) < AREA.z;
        if (grande && dentro && r() < 0.2) continue;
      }
      const s = (tipo === 'grama' ? 0.8 : 0.75) + r() * 0.6;
      if (ocupado(x, z, grande ? 1.0 * s : 0.3)) continue;
      if (tipo === 'grama' && distCaminho(x, z) > 14) continue;
      dummy.position.set(x, alturaEm(x, z) - 0.05, z);
      dummy.rotation.set(0, r() * 6.28, 0);
      dummy.scale.setScalar(s * (tipo === 'grama' ? 1.7 : 1.1));
      dummy.updateMatrix(); im.setMatrixAt(n++, dummy.matrix);
    }
    im.count = n;
    im.castShadow = tipo !== 'grama'; im.receiveShadow = true;
    cena.add(im);
  }

  // castelo (fim do caminho)
  const fim = curvas[0].cv.getPointAt(1);
  const castelo = criarCastelo(B);
  const pFim = curvas[0].cv.getPointAt(0.985);
  castelo.position.set(Math.min(fim.x, AREA.x + 4.2), alturaEm(pFim.x, pFim.z), pFim.z);
  castelo.rotation.y = -Math.PI / 2;
  cena.add(castelo);
  anim.push((dt, t) => castelo.userData.bandeiras.forEach((b, i) => { const P = b.geometry.attributes.position; for (let k = 0; k < P.count; k++) { const x = b.userData.x0[k]; P.setZ(k, Math.sin(t * 5 + x * 4 + i) * 0.12 * x); } P.needsUpdate = true; }));

  // portais de entrada
  const portais = [];
  for (const cvv of curvas) {
    let u = 0; for (; u < 0.3; u += 0.005) { const p = cvv.cv.getPointAt(u); if (Math.abs(p.x) < AREA.x + 1.5 && Math.abs(p.z) < AREA.z + 1) break; }
    const p = cvv.cv.getPointAt(u), t = cvv.cv.getTangentAt(u);
    const portal = criarPortal(F.bioma);
    portal.position.set(p.x, alturaEm(p.x, p.z), p.z);
    portal.rotation.y = Math.atan2(t.x, t.z);
    cena.add(portal); portais.push(portal);
    anim.push((dt, tt) => { portal.userData.anel.rotation.z = tt * 0.8; portal.userData.vortice.material.uniforms.uT.value = tt; });
  }

  // plataformas das vagas
  const texTopo = texturaRunas(), texAnel = texturaAnelRunas();
  const geoBase = new THREE.CylinderGeometry(1.15, 1.3, 0.45, 32, 1);
  const matBase = [new THREE.MeshStandardMaterial({ color: '#77716a', roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: texTopo, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#5a554e' })];
  const geoAnel = new THREE.PlaneGeometry(2.3, 2.3);
  for (const v of vagas) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(geoBase, matBase); b.position.y = 0.12; b.castShadow = true; b.receiveShadow = true;
    const anel = new THREE.Mesh(geoAnel, new THREE.MeshBasicMaterial({ map: texAnel, color: new THREE.Color(1.6, 1.3, 0.6), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    anel.rotation.x = -Math.PI / 2; anel.position.y = 0.36;
    g.add(b, anel);
    g.position.set(v.x, v.y, v.z);
    cena.add(g);
    v.grupo = g; v.anel = anel; v.heroi = null;
  }
  anim.push((dt, t) => vagas.forEach((v, i) => { v.anel.rotation.z = t * 0.3 + i; v.anel.material.opacity = v.heroi ? 0 : 0.45 + Math.sin(t * 2.5 + i) * 0.25; }));

  return {
    cena, curvas, vagas, alturaEm, distCaminho, sol, hemi, B, castelo, portais, lagos,
    atualizar(dt, t) { for (const f of anim) f(dt, t); },
  };
}

function criarCastelo(B) {
  const g = new THREE.Group();
  const neve = B.particula === 'neve', escuro = B.particula === 'brasa';
  const pedra = new THREE.MeshStandardMaterial({ color: escuro ? '#5a5056' : '#cfc6b8', roughness: 0.85 });
  const pedra2 = new THREE.MeshStandardMaterial({ color: escuro ? '#463e44' : '#b3a998', roughness: 0.9 });
  const teto = new THREE.MeshStandardMaterial({ color: neve ? '#f2f6fb' : '#2f5fb8', roughness: 0.6 });
  const madeira = new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.9 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // muralha
  add(new THREE.BoxGeometry(9, 3.2, 1.6), pedra, 0, 1.6, 0.8);
  for (let i = -4; i <= 4; i += 1) add(new THREE.BoxGeometry(0.55, 0.6, 1.7), pedra2, i, 3.5, 0.8);
  // portão
  const arco = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.75, 24, 1, false, 0, Math.PI), madeira); arco.rotation.z = Math.PI / 2; arco.rotation.y = Math.PI / 2; arco.position.set(0, 1.7, 0.8); g.add(arco);
  add(new THREE.BoxGeometry(2.5, 1.7, 1.75), madeira, 0, 0.85, 0.8);
  // torres
  for (const x of [-4.6, 4.6]) {
    add(new THREE.CylinderGeometry(1.35, 1.5, 5.2, 20), pedra, x, 2.6, 0.8);
    add(new THREE.CylinderGeometry(1.55, 1.55, 0.5, 20), pedra2, x, 5.4, 0.8);
    add(new THREE.ConeGeometry(1.75, 2.8, 20), teto, x, 7.05, 0.8);
  }
  // torre central
  add(new THREE.CylinderGeometry(1.6, 1.8, 7, 20), pedra, 0, 3.5, 3.2);
  add(new THREE.ConeGeometry(2.1, 3.4, 20), teto, 0, 8.7, 3.2);
  for (const [x, z] of [[-1, 4.6], [1.1, 4.4]]) add(new THREE.BoxGeometry(0.35, 0.8, 0.2), new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffb347', emissiveIntensity: 1.4 }), x * 0.6, 5, 1.6 + z * 0);
  // bandeiras
  const band = [];
  for (const [x, y, z] of [[-4.6, 8.4, 0.8], [4.6, 8.4, 0.8], [0, 10.4, 3.2]]) {
    add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), madeira, x, y + 0.6, z);
    const geo = new THREE.PlaneGeometry(1.3, 0.75, 10, 2); geo.translate(0.65, 0, 0);
    const b = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#d8323a', side: THREE.DoubleSide, roughness: 0.7 }));
    b.position.set(x, y + 1.05, z); b.rotation.y = Math.PI / 2; b.castShadow = true;
    b.userData.x0 = Array.from({ length: geo.attributes.position.count }, (_, k) => geo.attributes.position.getX(k));
    g.add(b); band.push(b);
  }
  g.userData.bandeiras = band;
  g.scale.setScalar(0.85);
  return g;
}

function criarPortal(bioma) {
  const g = new THREE.Group();
  const cor = bioma === 'vulcao' ? new THREE.Color('#ff6a2a') : new THREE.Color('#a65aff');
  const pedra = new THREE.MeshStandardMaterial({ color: '#4a4450', roughness: 0.85 });
  for (const x of [-1.6, 1.6]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.4, 0.6), pedra); m.position.set(x, 1.7, 0); m.castShadow = true; g.add(m); }
  const topo = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 0.7), pedra); topo.position.y = 3.6; topo.castShadow = true; g.add(topo);
  const anel = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 48), new THREE.MeshBasicMaterial({ color: cor.clone().multiplyScalar(3), toneMapped: false }));
  anel.position.y = 1.75; g.add(anel);
  const vortice = new THREE.Mesh(new THREE.CircleGeometry(1.22, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uT: { value: 0 }, uC: { value: cor } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec2 vUv;
      void main(){ vec2 p = vUv-0.5; float r = length(p)*2.0; float a = atan(p.y,p.x);
        float s = sin(a*5.0 + r*10.0 - uT*4.0)*0.5+0.5;
        vec3 c = mix(vec3(0.05,0.0,0.1), uC*2.2, s*(1.0-r)*1.2 + smoothstep(0.7,1.0,r)*0.8);
        gl_FragColor = vec4(c, smoothstep(1.0,0.92,r)); }`,
  }));
  vortice.position.y = 1.75; g.add(vortice);
  g.userData = { anel, vortice };
  return g;
}
