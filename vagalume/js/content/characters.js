// PERSONAGENS — `mods` soma aos atributos base. `unlock` diz como liberar:
//   null (liberado), { polen: preço } ou { ach: id da conquista }.
export const CHARACTERS = {
  lume: {
    name: 'Lume', title: 'o Vagalume Curioso', color: '#ffe27a', weapon: 'faisca',
    desc: 'Equilibrado. Começa com a Faísca.', mods: {}, unlock: null,
  },
  brasa: {
    name: 'Brasa', title: 'a Faísca Teimosa', color: '#ff8a3d', weapon: 'brasas',
    desc: 'Começa com Brasas. +20% de dano, mas -15 de vida.', mods: { might: 0.2, maxHp: -15 }, unlock: { polen: 250 },
  },
  orvalho: {
    name: 'Orvalho', title: 'o Guardião da Lagoa', color: '#7fe3ff', weapon: 'pulso',
    desc: 'Começa com o Pulso de Luz. Regenera vida e tem +15% de área.', mods: { regen: 0.4, area: 0.15 }, unlock: { ach: 'cinco_min' },
  },
  centelha: {
    name: 'Centelha', title: 'a Filha da Tempestade', color: '#c9b6ff', weapon: 'raio',
    desc: 'Começa com o Relâmpago. Armas 10% mais rápidas, mas voa mais devagar.', mods: { cd: -0.1, speed: -15 }, unlock: { ach: 'cacador' },
  },
  aurora: {
    name: 'Aurora', title: 'a Última Luz', color: '#ffc6f0', weapon: 'orbita',
    desc: 'Começa com Luzes Orbitais e +1 projétil em todas as armas.', mods: { amount: 1, maxHp: -10 }, unlock: { ach: 'amanhecer' },
  },
  vaga: {
    name: 'Vaga', title: 'o Andarilho', color: '#b8ffb0', weapon: 'lanca',
    desc: 'Começa com a Lança de Luz. Voa 15% mais rápido e acha mais pólen.', mods: { speed: 22, greed: 0.25 }, unlock: { polen: 600 },
  },
};
