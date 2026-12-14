// LOJA DE PÓLEN — melhorias permanentes compradas entre as partidas.
// cost(n) = preço para comprar o nível n+1.
export const META = [
  { id: 'forca',     name: 'Força',       icon: '🔥', stat: 'might',    per: 0.05, max: 5, base: 60,  desc: '+5% de dano' },
  { id: 'vida',      name: 'Vitalidade',  icon: '💚', stat: 'maxHp',    per: 10,   max: 5, base: 50,  desc: '+10 de vida máxima' },
  { id: 'armadura',  name: 'Carapaça',    icon: '🛡️', stat: 'armor',    per: 1,    max: 3, base: 120, desc: '-1 de dano recebido' },
  { id: 'regen',     name: 'Seiva',       icon: '🍯', stat: 'regen',    per: 0.1,  max: 5, base: 70,  desc: '+0,1 de vida por segundo' },
  { id: 'veloc',     name: 'Voo Ágil',    icon: '🪽', stat: 'speed',    per: 7,    max: 3, base: 80,  desc: '+5% de velocidade' },
  { id: 'recarga',   name: 'Ritmo',       icon: '⏳', stat: 'cd',       per: -0.03, max: 4, base: 100, desc: 'Armas 3% mais rápidas' },
  { id: 'area',      name: 'Clarão',      icon: '🌟', stat: 'area',     per: 0.05, max: 3, base: 90,  desc: '+5% de área' },
  { id: 'ima',       name: 'Atração',     icon: '🧲', stat: 'pickup',   per: 15,   max: 3, base: 50,  desc: 'Coleta de mais longe' },
  { id: 'sabedoria', name: 'Sabedoria',   icon: '📖', stat: 'xpMul',    per: 0.05, max: 5, base: 80,  desc: '+5% de experiência' },
  { id: 'ganancia',  name: 'Ganância',    icon: '🌼', stat: 'greed',    per: 0.10, max: 5, base: 70,  desc: '+10% de pólen' },
  { id: 'sorte',     name: 'Sorte',       icon: '🍀', stat: 'luck',     per: 0.05, max: 3, base: 90,  desc: '+5% de sorte' },
  { id: 'luz',       name: 'Lanterna',    icon: '💡', stat: 'light',    per: 0.10, max: 3, base: 60,  desc: 'Sua luz ilumina mais longe' },
  { id: 'reroll',    name: 'Trocar',      icon: '🎲', stat: 'reroll',   per: 1,    max: 3, base: 150, desc: '+1 troca de opções por partida' },
  { id: 'renascer',  name: 'Renascer',    icon: '🦋', stat: 'revive',   per: 1,    max: 1, base: 600, desc: 'Volta à vida uma vez por partida' },
].map(m => ({ ...m, cost: n => Math.round(m.base * (1 + n * 0.75)) }));
