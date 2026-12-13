// Dados do jogo: heróis (torres), inimigos, fases e geração das ondas.

export const HEROIS = {
  arqueira: {
    nome: 'Lyra, a Arqueira', curto: 'Arqueira', desc: 'Flechas rápidas. Acerta voadores.',
    custo: [70, 100, 150], dano: [9, 15, 25], cd: [0.62, 0.5, 0.4], alcance: [7, 7.8, 8.6],
    tipoDano: 'fisico', ar: true, proj: 'flecha', altura: 2.5,
  },
  mago: {
    nome: 'Ignar, o Mago do Fogo', curto: 'Mago', desc: 'Bola de fogo em área. Ignora armadura.',
    custo: [110, 150, 220], dano: [24, 40, 66], cd: [1.5, 1.4, 1.25], alcance: [6.5, 7, 7.6], area: [1.6, 1.9, 2.3],
    tipoDano: 'magico', ar: true, proj: 'fogo', queima: [0, 4, 8], altura: 2.6,
  },
  gelo: {
    nome: 'Neve, a Feiticeira do Gelo', curto: 'Gelo', desc: 'Deixa os inimigos lentos.',
    custo: [90, 120, 170], dano: [6, 11, 18], cd: [1.0, 0.9, 0.8], alcance: [6.5, 7, 7.6], area: [0, 1.3, 1.9],
    lento: [0.4, 0.5, 0.62], tipoDano: 'magico', ar: true, proj: 'gelo', altura: 2.6,
  },
  anao: {
    nome: 'Borin, o Anão Canhoneiro', curto: 'Canhão', desc: 'Tiro pesado em área. Longo alcance.',
    custo: [125, 170, 240], dano: [40, 66, 105], cd: [2.2, 2.0, 1.8], alcance: [9, 10, 11], area: [2.0, 2.3, 2.7],
    tipoDano: 'fisico', ar: false, proj: 'bala', altura: 2.4,
  },
  paladino: {
    nome: 'Aldric, o Paladino', curto: 'Paladino', desc: 'Golpe sagrado em vários inimigos.',
    custo: [100, 140, 200], dano: [28, 46, 74], cd: [1.0, 0.9, 0.78], alcance: [3.6, 3.9, 4.3], alvos: [2, 3, 4],
    tipoDano: 'sagrado', ar: false, proj: 'golpe', altura: 2.6,
  },
};
export const ORDEM_HEROIS = ['arqueira', 'mago', 'gelo', 'anao', 'paladino'];

export const INIMIGOS = {
  goblin:    { nome: 'Goblin', hp: 32, vel: 1.9, armadura: 0, ouro: 5, dano: 1, tam: 1.9, custo: 1 },
  lobo:      { nome: 'Lobo Sombrio', hp: 28, vel: 3.3, armadura: 0, ouro: 6, dano: 1, tam: 2.3, custo: 1.2 },
  esqueleto: { nome: 'Esqueleto', hp: 60, vel: 1.6, armadura: 0.25, ouro: 8, dano: 1, tam: 2.2, custo: 1.6 },
  morcego:   { nome: 'Morcego Vampiro', hp: 36, vel: 2.7, armadura: 0, ouro: 8, dano: 1, tam: 2.1, voa: true, custo: 1.6 },
  orc:       { nome: 'Orc Bruto', hp: 150, vel: 1.25, armadura: 0.45, ouro: 16, dano: 2, tam: 2.8, custo: 3.2 },
  golem:     { nome: 'Golem de Pedra', hp: 460, vel: 0.85, armadura: 0.55, ouro: 34, dano: 3, tam: 3.4, custo: 7 },
  troll:     { nome: 'Rei Troll', hp: 2200, vel: 0.8, armadura: 0.3, ouro: 160, dano: 10, tam: 4.8, chefe: true },
  dragao:    { nome: 'Dragão Ancião', hp: 3300, vel: 0.72, armadura: 0.25, ouro: 320, dano: 15, tam: 6.4, voa: true, chefe: true },
};

// Fases: caminhos em coordenadas do mundo (x: -26..26, z: -13..13)
export const FASES = [
  {
    nome: 'Floresta de Eldoria', sub: 'Os goblins atravessam a mata',
    bioma: 'floresta', ondas: 8, ouro: 260, inimigos: ['goblin', 'lobo', 'orc'], chefe: 'troll',
    caminhos: [[[-27, -4], [-17, -4], [-12, -9], [-5, -9], [-2, -2], [-8, 4], [-4, 9], [4, 9], [7, 2], [6, -6], [12, -9], [17, -4], [16, 3], [27, 3]]],
  },
  {
    nome: 'Dunas de Sahrim', sub: 'Mortos-vivos sob o sol escaldante',
    bioma: 'deserto', ondas: 10, ouro: 300, inimigos: ['goblin', 'lobo', 'esqueleto', 'orc'], chefe: 'troll',
    caminhos: [[[-27, 8], [-15, 8], [-11, 1], [-14, -6], [-7, -10], [0, -6], [-1, 1], [3, 7], [10, 9], [14, 3], [11, -4], [15, -9], [21, -7], [27, -7]]],
  },
  {
    nome: 'Pântano Sombrio', sub: 'Duas trilhas, uma só ameaça',
    bioma: 'pantano', ondas: 12, ouro: 340, inimigos: ['goblin', 'esqueleto', 'morcego', 'orc', 'lobo'], chefe: 'troll',
    caminhos: [
      [[-27, -9], [-17, -9], [-12, -4], [-5, -3], [0, 0], [6, 0], [9, -6], [15, -7], [19, -1], [27, 0]],
      [[-27, 9], [-17, 9], [-11, 5], [-5, 3], [0, 0], [6, 0], [9, -6], [15, -7], [19, -1], [27, 0]],
    ],
  },
  {
    nome: 'Picos Gelados', sub: 'A longa serpente de gelo',
    bioma: 'neve', ondas: 14, ouro: 380, inimigos: ['lobo', 'esqueleto', 'morcego', 'orc', 'golem'], chefe: 'troll', chefes: 2,
    caminhos: [[[-27, -10], [-18, -10], [-18, -2], [-12, 4], [-14, 10], [-6, 11], [-3, 4], [-6, -3], [-2, -10], [5, -10], [7, -3], [4, 4], [8, 10], [15, 9], [16, 1], [13, -5], [18, -10], [27, -10]]],
  },
  {
    nome: 'Cidadela Vulcânica', sub: 'O covil do Dragão Ancião',
    bioma: 'vulcao', ondas: 15, ouro: 420, inimigos: ['goblin', 'lobo', 'esqueleto', 'morcego', 'orc', 'golem'], chefe: 'dragao',
    caminhos: [
      [[-27, -6], [-16, -6], [-12, -11], [-4, -10], [-2, -4], [4, -2], [10, -6], [16, -3], [18, 3], [27, 3]],
      [[-27, 8], [-15, 9], [-9, 5], [-3, 8], [2, 4], [4, -2], [10, -6], [16, -3], [18, 3], [27, 3]],
    ],
  },
];

// RNG com semente (para as fases serem sempre iguais)
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Gera as ondas: lista de grupos { tipo, qtd, intervalo, atraso, caminho }
export function gerarOndas(fi) {
  const F = FASES[fi], r = rng(1000 + fi * 77);
  const ondas = [];
  for (let w = 1; w <= F.ondas; w++) {
    const ult = w === F.ondas;
    const pts = 8 + w * 6 + fi * (2 + w * 3);
    const desbloq = F.inimigos.filter((t, i) => i === 0 || w >= 1 + i * Math.max(1, Math.floor(F.ondas / (F.inimigos.length + 1))));
    const grupos = [];
    let resto = ult ? pts * 0.6 : pts, atraso = 0;
    const nGrupos = 2 + Math.floor(r() * 2) + (w > 6 ? 1 : 0);
    for (let g = 0; g < nGrupos && resto > 0.9; g++) {
      const pool = desbloq.slice(-3);
      const tipo = g === 0 && w > 2 ? pool[pool.length - 1] : pool[Math.floor(r() * pool.length)];
      const E = INIMIGOS[tipo];
      const parte = g === nGrupos - 1 ? resto : resto * (0.3 + r() * 0.3);
      const qtd = Math.max(1, Math.round(parte / E.custo));
      resto -= qtd * E.custo;
      grupos.push({ tipo, qtd, intervalo: Math.max(0.45, 1.6 / E.vel * (E.custo > 3 ? 1.6 : 1)), atraso, caminho: g % F.caminhos.length });
      atraso += qtd * 0.9 + 2.5;
    }
    if (ult) {
      const nc = F.chefes || 1;
      for (let i = 0; i < nc; i++) grupos.push({ tipo: F.chefe, qtd: 1, intervalo: 1, atraso: 4 + i * 8, caminho: i % F.caminhos.length, hpChefe: 1 + 0.3 * fi });
    }
    ondas.push({ grupos, hpMult: 1 + 0.11 * (w - 1) + 0.4 * fi + (w > 8 ? 0.04 * (w - 8) ** 1.4 : 0) });
  }
  return ondas;
}

// Progresso salvo
const CHAVE = 'guardioes_v1';
export function carregar() {
  try { return Object.assign({ liberada: 0, estrelas: [], som: true, qualidade: null }, JSON.parse(localStorage.getItem(CHAVE) || '{}')); }
  catch { return { liberada: 0, estrelas: [], som: true, qualidade: null }; }
}
export function salvar(s) { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch { } }
