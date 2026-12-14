'use strict';
// =====================================================================
//  Rouba-Bandeira — dados: times, personagens, torres, mapa e caminhos
// =====================================================================
const N = 36, TW = 64, TH = 32, HW = TW / 2, HH = TH / 2;
const AZUL = 0, CAOS = 1;
const VISAO = 7;
const PONTOS_VITORIA = 3;

const TIMES = [
  { nome: 'Esquadrão Trovão', curto: 'Trovão', cor: '#2f7de1', claro: '#8cc0ff', escuro: '#1a4c94', acento: '#ffd23f' },
  { nome: 'Gangue do Caos', curto: 'Caos', cor: '#e0413a', claro: '#ff9a8a', escuro: '#8f1f1a', acento: '#2b2236' },
];

// ataque: melee | tiro | bomba.  v = visual
const CLASSES = {
  brutao: { nome: 'Brutão', papel: 'Tanque', desc: 'Escudão na frente e investida que derruba quem estiver no caminho.',
    hp: 290, vel: 2.7, ataque: 'melee', dano: 26, alcance: 1.4, cd: 0.8, estrut: 1.8,
    hab: 'investida', habNome: 'Investida', habCd: 7, raio: 0.42, esc: 1.2,
    v: { cabeca: 'humano', pele: '#e2a27a', corpo: '#2f7de1', detalhe: '#ffd23f', calca: '#22335a', bota: '#3a2a22', chapeu: 'capacete', arma: 'escudo', cabelo: '#3b2618' } },
  faisca: { nome: 'Faísca', papel: 'Velocista', desc: 'A mais rápida do mapa. Pega a bandeira e some na poeira.',
    hp: 135, vel: 4.3, ataque: 'melee', dano: 15, alcance: 1.15, cd: 0.33, estrut: 0.8,
    hab: 'turbo', habNome: 'Turbo', habCd: 8, raio: 0.33, esc: 0.95,
    v: { cabeca: 'humano', pele: '#b97a52', corpo: '#ffd23f', detalhe: '#2f7de1', calca: '#262a3a', bota: '#d8402f', chapeu: 'oculos', arma: 'adagas', cabelo: '#1e1a1a' } },
  mira: { nome: 'Mira', papel: 'Atiradora', desc: 'Besta de longo alcance. O tiro carregado atravessa a fila inteira.',
    hp: 145, vel: 3.3, ataque: 'tiro', dano: 19, alcance: 7, cd: 0.7, estrut: 0.8, proj: 'flecha', projVel: 15,
    hab: 'tiroCarregado', habNome: 'Tiro Carregado', habCd: 6, raio: 0.34, esc: 1,
    v: { cabeca: 'humano', pele: '#f0c39a', corpo: '#2f7de1', detalhe: '#1fb58f', calca: '#2b3550', bota: '#4a3226', chapeu: 'capuz', arma: 'besta', cabelo: '#c2541f' } },
  gambiarra: { nome: 'Gambiarra', papel: 'Engenheiro', desc: 'Arremessa chave inglesa e monta uma torreta na hora.',
    hp: 175, vel: 3.2, ataque: 'tiro', dano: 13, alcance: 5.5, cd: 0.6, estrut: 1.4, proj: 'chave', projVel: 11,
    hab: 'torreta', habNome: 'Torreta', habCd: 12, raio: 0.36, esc: 1.05,
    v: { cabeca: 'humano', pele: '#7e4f33', corpo: '#f28c28', detalhe: '#2f7de1', calca: '#33405e', bota: '#2b2b2b', chapeu: 'soldador', arma: 'chave', cabelo: '#111111' } },

  ratao: { nome: 'Ratão', papel: 'Ladrão', desc: 'Rápido e safado: só pensa em roubar a sua bandeira.',
    hp: 125, vel: 4.2, ataque: 'melee', dano: 13, alcance: 1.1, cd: 0.35, estrut: 0.8,
    hab: 'turbo', habNome: 'Turbo', habCd: 9, raio: 0.33, esc: 0.95,
    v: { cabeca: 'rato', pele: '#8e959c', corpo: '#3a2f4a', detalhe: '#e0413a', calca: '#2a2433', bota: '#1b1b1b', arma: 'adagas' } },
  marreta: { nome: 'Marreta', papel: 'Brutamonte', desc: 'Javali parrudo. Quebra muralha e chama a atenção.',
    hp: 300, vel: 2.55, ataque: 'melee', dano: 30, alcance: 1.45, cd: 0.95, estrut: 2.2,
    hab: 'investida', habNome: 'Investida', habCd: 8, raio: 0.44, esc: 1.25,
    v: { cabeca: 'javali', pele: '#6b4a35', corpo: '#e0413a', detalhe: '#2b2236', calca: '#3b2e2a', bota: '#1b1b1b', arma: 'marreta' } },
  estilingue: { nome: 'Estilingue', papel: 'Atirador', desc: 'Macaco de pontaria boa, fica de longe cobrindo o bando.',
    hp: 130, vel: 3.3, ataque: 'tiro', dano: 16, alcance: 6.5, cd: 0.75, estrut: 0.8, proj: 'pedra', projVel: 13,
    hab: 'tiroCarregado', habNome: 'Pedrada', habCd: 7, raio: 0.34, esc: 0.95,
    v: { cabeca: 'macaco', pele: '#7a5034', rosto: '#e3c29b', corpo: '#e0413a', detalhe: '#ffd23f', calca: '#2f2a3d', bota: '#1b1b1b', arma: 'estilingue' } },
  pavio: { nome: 'Pavio', papel: 'Sabotador', desc: 'Toupeira da dinamite. Especialista em derrubar torres.',
    hp: 155, vel: 3.0, ataque: 'bomba', dano: 22, splash: 1.3, alcance: 5, cd: 1.3, estrut: 2.6, proj: 'bomba', projVel: 8,
    hab: 'bombao', habNome: 'Bombão', habCd: 9, raio: 0.36, esc: 1,
    v: { cabeca: 'toupeira', pele: '#4b3f3a', corpo: '#3a2f4a', detalhe: '#e0413a', calca: '#2a2433', bota: '#1b1b1b', arma: 'dinamite' } },
  remendo: { nome: 'Dr. Remendo', papel: 'Médico', desc: 'Sapo doutor: cura o bando e deixa a gangue mais teimosa.',
    hp: 165, vel: 3.15, ataque: 'tiro', dano: 10, alcance: 5, cd: 0.8, estrut: 0.8, proj: 'seringa', projVel: 13,
    hab: 'curaArea', habNome: 'Cura em Área', habCd: 8, raio: 0.36, esc: 1,
    v: { cabeca: 'sapo', pele: '#5aa83a', corpo: '#eef0f2', detalhe: '#e0413a', calca: '#2f3a2a', bota: '#1b1b1b', arma: 'maleta' } },
};
const HEROIS = ['brutao', 'faisca', 'mira', 'gambiarra'];
const GANGUE_POR_DIF = {
  facil: ['ratao', 'marreta', 'estilingue', 'pavio'],
  normal: ['ratao', 'marreta', 'estilingue', 'pavio', 'remendo'],
  dificil: ['ratao', 'marreta', 'estilingue', 'pavio', 'remendo', 'ratao'],
};

// papéis da IA: correr escoltar distrair sabotar defender cacar
const PAPEIS = ['correr', 'escoltar', 'distrair', 'sabotar', 'defender', 'cacar'];
const AFINIDADE = {
  brutao: [0.1, 0.7, 0.9, 0.6, 0.8, 0.5],
  faisca: [1.0, 0.3, 0.3, 0.2, 0.2, 0.9],
  mira: [0.2, 0.8, 0.4, 0.5, 0.9, 0.6],
  gambiarra: [0.2, 0.6, 0.4, 0.7, 0.9, 0.4],
  ratao: [1.0, 0.3, 0.4, 0.2, 0.2, 0.9],
  marreta: [0.1, 0.6, 1.0, 0.8, 0.6, 0.5],
  estilingue: [0.3, 0.8, 0.5, 0.5, 0.9, 0.7],
  pavio: [0.2, 0.4, 0.5, 1.0, 0.6, 0.4],
  remendo: [0.1, 1.0, 0.3, 0.2, 0.7, 0.3],
};

const TORRES = {
  canhao: { nome: 'Canhão', custo: 70, hp: 320, alcance: 5, cd: 1.6, dano: 26, splash: 1.2, ameaca: 7, desc: 'Bala de área. Arrasa grupo.' },
  gelo: { nome: 'Gelo', custo: 50, hp: 250, alcance: 4.2, cd: 1.0, dano: 7, lento: 2, ameaca: 4, desc: 'Congela: inimigo fica lento.' },
  tesla: { nome: 'Tesla', custo: 85, hp: 260, alcance: 3.4, cd: 0.9, dano: 15, cadeia: 3, ameaca: 7, desc: 'Raio que pula em 3 alvos.' },
  radar: { nome: 'Radar', custo: 40, hp: 170, alcance: 8.5, ameaca: 2, desc: 'Avisa invasor e marca: +25% de dano.' },
  muralha: { nome: 'Muralha', custo: 25, hp: 650, ameaca: 0, desc: 'Bloqueia o caminho. Aguenta muito.' },
  cura: { nome: 'Cura', custo: 60, hp: 220, alcance: 3.3, cura: 9, ameaca: 0, desc: 'Cura aliados e torres em volta.' },
  mini: { nome: 'Torreta', custo: 0, hp: 120, alcance: 5, cd: 0.45, dano: 9, ttl: 10, ameaca: 3 },
};
const ORDEM_TORRES = ['canhao', 'gelo', 'tesla', 'radar', 'muralha', 'cura'];
const MAX_TORRES = 12;
const PISTAS = ['de cima', 'do meio', 'de baixo'];

// ---------------------------------------------------------------------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const escolha = a => a[(Math.random() * a.length) | 0];

// tipo: 0 grama, 1 água, 2 ponte, 3 estrada
const M = {
  tipo: new Uint8Array(N * N), obst: new Array(N * N).fill(null), torre: new Array(N * N).fill(null),
  decor: [], obstLista: [], pontes: [7, 17.5, 28],
  casas: [{ x: 5.5, y: 30.5 }, { x: 30.5, y: 5.5 }],
};
const idx = (x, y) => y * N + x;
const dentro = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
// lado do mapa de uma posição do mundo (-1 = rio)
function ladoDe(x, y) { const d = x - y; return d < -1.5 ? AZUL : d > 1.5 ? CAOS : -1; }
function centroPonte(k) { const p = M.pontes[k]; return { x: p + 0.5, y: p + 0.5 }; }

function solidoT(x, y) {
  if (!dentro(x, y)) return true;
  const i = idx(x, y);
  if (M.tipo[i] === 1 || M.obst[i]) return true;
  const t = M.torre[i];
  return !!(t && t.solido);
}
// círculo livre de tiles sólidos
function livre(x, y, r) {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!solidoT(tx, ty)) continue;
    const ins = dentro(tx, ty) && M.tipo[idx(tx, ty)] !== 1 ? 0.1 : 0;
    const cx = clamp(x, tx + ins, tx + 1 - ins), cy = clamp(y, ty + ins, ty + 1 - ins);
    if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return false;
  }
  return true;
}
function linhaLivre(x0, y0, x1, y1, r) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.25);
  for (let s = 1; s <= n; s++) { const k = s / n; if (!livre(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r)) return false; }
  return true;
}
function custoBase(i) { return (M.tipo[i] === 1 || M.obst[i]) ? Infinity : 0; }
function custoSolido(i) { if (M.tipo[i] === 1 || M.obst[i]) return Infinity; const t = M.torre[i]; return t && t.solido ? Infinity : 0; }

// ---------------- A* (grade 8 direções, sem cortar quina) -------------
const AS = { g: new Float32Array(N * N), f: new Float32Array(N * N), pai: new Int32Array(N * N), gen: new Uint32Array(N * N), fech: new Uint32Array(N * N), n: 0 };
const DIRS8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
function aEstrela(sx, sy, gx, gy, custo, diag = true) {
  if (!dentro(sx, sy) || !dentro(gx, gy)) return null;
  const n = ++AS.n, S = idx(sx, sy), G = idx(gx, gy), f = AS.f;
  const heap = [];
  const push = i => { heap.push(i); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (; ;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } } return top; };
  const h = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return diag ? dx + dy - 0.586 * Math.min(dx, dy) : dx + dy; };
  AS.gen[S] = n; AS.g[S] = 0; f[S] = h(sx, sy); AS.pai[S] = -1; push(S);
  const dirs = diag ? DIRS8 : DIRS8.slice(0, 4);
  let it = 0;
  while (heap.length) {
    const c = pop();
    if (AS.fech[c] === n) continue;
    AS.fech[c] = n;
    if (c === G) {
      const pts = []; let k = G;
      while (k !== S && k >= 0) { pts.push([k % N, (k / N) | 0]); k = AS.pai[k]; }
      pts.reverse();
      return { pts, g: AS.g[G] };
    }
    if (++it > 5000) break;
    const cx = c % N, cy = (c / N) | 0;
    for (const [dx, dy, w] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (!dentro(nx, ny)) continue;
      const ni = idx(nx, ny);
      if (AS.fech[ni] === n) continue;
      let extra = custo(ni);
      if (extra === Infinity) { if (ni !== G) continue; extra = 0; }
      if (dx && dy && (custo(idx(cx + dx, cy)) === Infinity || custo(idx(cx, cy + dy)) === Infinity)) continue;
      const ng = AS.g[c] + w * (1 + extra);
      if (AS.gen[ni] !== n || ng < AS.g[ni]) { AS.gen[ni] = n; AS.g[ni] = ng; f[ni] = ng + h(nx, ny); AS.pai[ni] = c; push(ni); }
    }
  }
  return null;
}
// tile passável mais perto de (x,y)
function tileLivrePerto(x, y) {
  let tx = clamp(Math.floor(x), 0, N - 1), ty = clamp(Math.floor(y), 0, N - 1);
  if (!solidoT(tx, ty)) return [tx, ty];
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    if (!solidoT(tx + dx, ty + dy)) return [tx + dx, ty + dy];
  }
  return [tx, ty];
}
// BFS: existe caminho (torres sólidas bloqueiam)?
function conectado(sx, sy, gx, gy) {
  const vis = new Uint8Array(N * N), fila = [idx(sx, sy)]; vis[fila[0]] = 1;
  const G = idx(gx, gy);
  while (fila.length) {
    const c = fila.pop(); if (c === G) return true;
    const cx = c % N, cy = (c / N) | 0;
    for (let k = 0; k < 4; k++) {
      const nx = cx + DIRS8[k][0], ny = cy + DIRS8[k][1];
      if (!dentro(nx, ny)) continue;
      const ni = idx(nx, ny);
      if (vis[ni] || (custoSolido(ni) === Infinity && ni !== G)) continue;
      vis[ni] = 1; fila.push(ni);
    }
  }
  return false;
}

// ---------------- geração do mapa (espelhado nos dois lados) ----------
function gerarMapa(seed) {
  const R = mulberry32(seed);
  M.tipo.fill(0); M.obst.fill(null); M.torre.fill(null); M.decor.length = 0; M.obstLista.length = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = x - y;
    if (Math.abs(d) <= 1) { const c = (x + y) / 2; M.tipo[idx(x, y)] = M.pontes.some(p => Math.abs(c - p) <= 1) ? 2 : 1; }
  }
  const marcar = (x, y) => { for (const [a, b] of [[x, y], [y, x]]) if (dentro(a, b) && M.tipo[idx(a, b)] === 0) M.tipo[idx(a, b)] = 3; };
  // acesso às pontes
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = x - y, c = (x + y) / 2;
    if ((d === -2 || d === -3) && M.pontes.some(p => Math.abs(c - p) <= 1.2)) marcar(x, y);
  }
  // estradas com curvas naturais
  const peso = new Float32Array(N * N); for (let i = 0; i < N * N; i++) peso[i] = R() * 1.6;
  const custoEstrada = i => M.tipo[i] === 1 || M.tipo[i] === 2 ? Infinity : peso[i];
  for (const p of M.pontes) {
    const ex = Math.round(p - 1.5), ey = Math.round(p + 1.5);
    const r = aEstrela(5, 30, ex, ey, custoEstrada, false);
    if (r) for (const [x, y] of r.pts) { marcar(x, y); if (R() < 0.35) marcar(x + 1, y); if (R() < 0.35) marcar(x, y - 1); }
  }
  // obstáculos
  const casa = M.casas[AZUL];
  const podeObst = (x, y) => {
    if (!dentro(x, y) || M.tipo[idx(x, y)] !== 0 || x - y > -3) return false;
    if (Math.hypot(x + 0.5 - casa.x, y + 0.5 - casa.y) < 5) return false;
    for (const p of M.pontes) if (Math.hypot(x - p, y - p) < 3.4) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dentro(x + dx, y + dy) && M.tipo[idx(x + dx, y + dy)] === 3) return false;
    return !M.obst[idx(x, y)];
  };
  const por = (x, y, tipo) => {
    const v = R();
    M.obst[idx(x, y)] = { tipo, v, lado: AZUL };
    M.obst[idx(y, x)] = { tipo, v, lado: CAOS };
    M.obstLista.push({ x: x + 0.5, y: y + 0.5, tipo, v, lado: AZUL }, { x: y + 0.5, y: x + 0.5, tipo, v, lado: CAOS });
  };
  let n = 0, tent = 0;
  while (n < 46 && tent < 3000) {
    tent++;
    const x = (R() * N) | 0, y = (R() * N) | 0;
    if (!podeObst(x, y)) continue;
    const r = R(), tipo = r < 0.55 ? 'arvore' : r < 0.86 ? 'pedra' : 'caixote';
    por(x, y, tipo); n++;
    if (tipo !== 'caixote') for (let k = 0; k < 2; k++) {
      const nx = x + ((R() * 3) | 0) - 1, ny = y + ((R() * 3) | 0) - 1;
      if (R() < 0.6 && podeObst(nx, ny)) { por(nx, ny, tipo); n++; }
    }
  }
  // decoração do chão
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = M.tipo[idx(x, y)];
    if ((t === 0 || t === 3) && !M.obst[idx(x, y)] && R() < (t === 0 ? 0.55 : 0.2)) {
      const k = R();
      M.decor.push({ x: x + 0.2 + R() * 0.6, y: y + 0.2 + R() * 0.6, tipo: t === 3 ? 'pedrinha' : k < 0.6 ? 'tufo' : k < 0.82 ? 'pedrinha' : k < 0.93 ? 'flor' : 'cogumelo', v: R() });
    }
  }
}
