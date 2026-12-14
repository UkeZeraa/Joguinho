// Configurações gerais do jogo. Mude aqui para balancear sem caçar números pelo código.
export const VERSION = '1.0.0';

export const RUN_DURATION = 600;   // segundos até o amanhecer (vitória)
export const MAX_ENEMIES = 420;    // limite de inimigos vivos ao mesmo tempo
export const MAX_WEAPONS = 6;
export const MAX_PASSIVES = 6;
export const MAX_GEMS = 260;       // acima disso as gotas de luz se fundem

// Atributos base do jogador (personagem, loja e passivas SOMAM em cima disso)
export const BASE_STATS = {
  maxHp: 100,     // vida máxima
  speed: 150,     // velocidade (px/s)
  might: 1,       // multiplicador de dano
  area: 1,        // multiplicador de área
  cd: 1,          // multiplicador de recarga (menor = mais rápido)
  amount: 0,      // projéteis extras
  duration: 1,    // multiplicador de duração
  projSpeed: 1,   // multiplicador de velocidade dos projéteis
  pickup: 85,     // raio de coleta
  regen: 0,       // vida por segundo
  armor: 0,       // dano reduzido por golpe
  luck: 1,        // sorte (mais opções, mais drops)
  xpMul: 1,       // experiência ganha
  greed: 1,       // pólen ganho
  revive: 0,      // renascimentos
  reroll: 0,      // trocas de opções no level up
  light: 1,       // raio da luz do vagalume
};

// Experiência necessária para passar do nível `l` para o próximo
export const xpNeed = l => Math.round(5 + 4 * l + 0.22 * l * l);
