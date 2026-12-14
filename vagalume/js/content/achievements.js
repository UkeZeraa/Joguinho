// CONQUISTAS — check(run, save) é testada durante e no fim da partida.
// `run` pode ser null quando a checagem é só pelo save (totais).
export const ACHIEVEMENTS = {
  primeira_noite: { name: 'Primeira Noite',     icon: '🌙', desc: 'Sobreviva 1 minuto.',                       check: r => r && r.time >= 60 },
  cinco_min:      { name: 'Meia-Noite',         icon: '🕛', desc: 'Sobreviva 5 minutos. Libera Orvalho.',      check: r => r && r.time >= 300 },
  amanhecer:      { name: 'Amanhecer',          icon: '🌅', desc: 'Sobreviva até o amanhecer. Libera Aurora e o Pântano.', check: r => r && r.won },
  pantano:        { name: 'Rei do Lodo',        icon: '🐸', desc: 'Amanheça no Pântano Nebuloso.',             check: r => r && r.won && r.mapId === 'pantano' },
  coruja:         { name: 'Caçador de Corujas', icon: '🦉', desc: 'Derrote a Coruja Ancestral.',               check: r => r && r.bossKilled.coruja },
  sombra:         { name: 'Fim da Sombra',      icon: '🌑', desc: 'Derrote A Grande Sombra.',                  check: r => r && r.bossKilled.sombra },
  evolucao:       { name: 'Metamorfose',        icon: '🦋', desc: 'Evolua uma arma.',                          check: r => r && r.evolutions > 0 },
  nivel30:        { name: 'Luz Plena',          icon: '✨', desc: 'Chegue ao nível 30 numa partida.',          check: r => r && r.level >= 30 },
  arsenal:        { name: 'Arsenal Completo',   icon: '🎒', desc: 'Tenha 6 armas ao mesmo tempo.',            check: r => r && r.weapons.length >= 6 },
  intocavel:      { name: 'Intocável',          icon: '🫧', desc: 'Fique 3 minutos sem levar dano.',          check: r => r && r.bestNoHit >= 180 },
  cacador:        { name: 'Caçador',            icon: '⚔️', desc: 'Derrote 2.000 sombras no total. Libera Centelha.', check: (r, s) => s.stats.kills >= 2000 },
  exterminador:   { name: 'Exterminador',       icon: '☠️', desc: 'Derrote 20.000 sombras no total.',         check: (r, s) => s.stats.kills >= 20000 },
  mil_numa:       { name: 'Mil de Uma Vez',     icon: '💥', desc: 'Derrote 1.000 sombras numa só partida.',   check: r => r && r.kills >= 1000 },
  rico:           { name: 'Jardineiro',         icon: '🌼', desc: 'Junte 2.000 de pólen no total.',          check: (r, s) => s.polenTotal >= 2000 },
};
