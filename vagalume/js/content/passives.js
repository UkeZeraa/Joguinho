// PASSIVAS — cada nível soma `per` ao atributo `stat` do jogador (veja BASE_STATS em config.js).
export const PASSIVES = {
  furia:    { name: 'Fúria',      icon: '🔥', stat: 'might',    per: 0.10, max: 5, desc: '+10% de dano' },
  brilho:   { name: 'Brilho',     icon: '🌟', stat: 'area',     per: 0.10, max: 5, desc: '+10% de área' },
  pressa:   { name: 'Pressa',     icon: '⏳', stat: 'cd',       per: -0.08, max: 5, desc: 'Armas recarregam 8% mais rápido' },
  asas:     { name: 'Asas Leves', icon: '🪽', stat: 'speed',    per: 15,   max: 5, desc: '+10% de velocidade' },
  coracao:  { name: 'Coração',    icon: '💚', stat: 'maxHp',    per: 20,   max: 5, desc: '+20 de vida máxima' },
  nectar:   { name: 'Néctar',     icon: '🍯', stat: 'regen',    per: 0.3,  max: 5, desc: 'Regenera +0,3 de vida por segundo' },
  ima:      { name: 'Ímã',        icon: '🧲', stat: 'pickup',   per: 25,   max: 5, desc: 'Puxa as gotas de luz de mais longe' },
  casca:    { name: 'Casca',      icon: '🛡️', stat: 'armor',    per: 1,    max: 5, desc: '-1 de dano recebido por golpe' },
  eco:      { name: 'Eco',        icon: '🔁', stat: 'amount',   per: 1,    max: 2, desc: '+1 projétil em todas as armas' },
  sabedoria:{ name: 'Sabedoria',  icon: '📖', stat: 'xpMul',    per: 0.10, max: 5, desc: '+10% de experiência' },
  sorte:    { name: 'Trevo',      icon: '🍀', stat: 'luck',     per: 0.10, max: 5, desc: '+10% de sorte (mais opções e drops)' },
  vela:     { name: 'Vela',       icon: '🕯️', stat: 'duration', per: 0.10, max: 5, desc: 'Efeitos duram +10%' },
};
