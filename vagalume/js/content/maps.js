// MAPAS — cada mapa tem cores, decoração, ondas de inimigos, eventos e chefes.
//  waves:  a partir do segundo `t`, nascem `rate` inimigos por segundo, sorteados de `pool` {id: peso}
//  events: { t, type: 'revoada' (linha cruzando a tela) | 'cerco' (círculo ao redor), enemy, count }
//  bosses: { t, id }
//  unlock: null ou { ach: conquista }
export const MAPS = {
  bosque: {
    name: 'Bosque dos Vagalumes', desc: 'Uma clareira tranquila... até a lua subir.',
    ground: '#0f1f17', ground2: '#132a1d', dark: '#02060a', darkness: 0.9, fog: null,
    decor: ['grama', 'grama', 'flor', 'cogu', 'pedra', 'arvore', 'tronco'], tint: '#244d33',
    music: { mood: 'calma', root: 220 },
    hpMul: 1, speedMul: 1, xpMul: 1, polenMul: 1,
    unlock: null,
    waves: [
      { t: 0,   rate: 1.3, pool: { mariposa: 1 } },
      { t: 40,  rate: 1.9, pool: { mariposa: 3, aranha: 1 } },
      { t: 90,  rate: 2.5, pool: { mariposa: 2, aranha: 2, sapo: 1 } },
      { t: 150, rate: 3.1, pool: { mariposa: 2, besouro: 1, sapo: 1 } },
      { t: 210, rate: 3.7, pool: { aranha: 2, besouro: 2, espectro: 1 } },
      { t: 270, rate: 4.3, pool: { mariposa: 3, espectro: 1, gosma: 1 } },
      { t: 330, rate: 5.0, pool: { besouro: 2, gosma: 2, aranha: 2 } },
      { t: 400, rate: 5.8, pool: { espectro: 2, gosma: 2, cogumelo: 1, sapo: 2 } },
      { t: 470, rate: 6.8, pool: { besouro: 3, cogumelo: 2, espectro: 2 } },
      { t: 530, rate: 8.0, pool: { gosma: 3, cogumelo: 2, aranha: 3, espectro: 2 } },
    ],
    events: [
      { t: 65,  type: 'revoada', enemy: 'morcego', count: 22 },
      { t: 180, type: 'cerco',   enemy: 'mariposa', count: 36 },
      { t: 250, type: 'revoada', enemy: 'morcego', count: 34 },
      { t: 380, type: 'cerco',   enemy: 'besouro', count: 30 },
      { t: 440, type: 'revoada', enemy: 'morcego', count: 50 },
      { t: 510, type: 'cerco',   enemy: 'cogumelo', count: 30 },
    ],
    bosses: [{ t: 300, id: 'coruja' }, { t: 540, id: 'sombra' }],
  },

  pantano: {
    name: 'Pântano Nebuloso', desc: 'Neblina, lodo e sapos. Inimigos mais fortes, mais pólen.',
    ground: '#0d1a1c', ground2: '#10262a', dark: '#010609', darkness: 0.93, fog: '#5d8f86',
    decor: ['junco', 'junco', 'poca', 'cogu', 'vitoria', 'tronco', 'pedra'], tint: '#1f4a48',
    music: { mood: 'misterio', root: 196 },
    hpMul: 1.2, speedMul: 1.06, xpMul: 1.2, polenMul: 1.6,
    unlock: { ach: 'amanhecer' },
    waves: [
      { t: 0,   rate: 1.5, pool: { mariposa: 4, gosminha: 1 } },
      { t: 30,  rate: 1.9, pool: { mariposa: 3, sapo: 1 } },
      { t: 40,  rate: 2.3, pool: { sapo: 2, gosminha: 2, aranha: 1 } },
      { t: 100, rate: 3.0, pool: { sapo: 2, espectro: 1, gosma: 1 } },
      { t: 170, rate: 3.8, pool: { espectro: 2, gosma: 2, aranha: 1 } },
      { t: 240, rate: 4.6, pool: { sapo: 3, besouro: 2, espectro: 2 } },
      { t: 320, rate: 5.5, pool: { gosma: 3, cogumelo: 1, espectro: 2 } },
      { t: 400, rate: 6.5, pool: { sapo: 3, gosma: 2, cogumelo: 2, espectro: 2 } },
      { t: 480, rate: 8.0, pool: { besouro: 3, cogumelo: 3, espectro: 3, sapo: 2 } },
    ],
    events: [
      { t: 60,  type: 'cerco',   enemy: 'sapo', count: 18 },
      { t: 150, type: 'revoada', enemy: 'morcego', count: 36 },
      { t: 260, type: 'cerco',   enemy: 'gosma', count: 26 },
      { t: 360, type: 'revoada', enemy: 'morcego', count: 55 },
      { t: 470, type: 'cerco',   enemy: 'cogumelo', count: 36 },
    ],
    bosses: [{ t: 240, id: 'coruja' }, { t: 420, id: 'sapoRei' }, { t: 560, id: 'sombra' }],
  },
};
