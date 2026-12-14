# Como evoluir o Vagalume 🛠️

O jogo foi montado para crescer. **Quase tudo é conteúdo em `js/content/`**: dá para criar
armas, inimigos, mapas, personagens e conquistas sem mexer no "motor".

## Mapa dos arquivos

| Arquivo | O que tem |
| --- | --- |
| `js/config.js` | **Versão**, duração da noite, limites, atributos base e curva de experiência |
| `js/content/weapons.js` | Armas e evoluções (dados + como atiram) |
| `js/content/passives.js` | Passivas do level up |
| `js/content/enemies.js` | Inimigos, chefes e os comportamentos (`AI`) |
| `js/content/maps.js` | Mapas: cores, decoração, ondas, eventos e chefes |
| `js/content/characters.js` | Vagalumes jogáveis e como liberar cada um |
| `js/content/meta.js` | Loja de Pólen (melhorias permanentes) |
| `js/content/achievements.js` | Conquistas |
| `js/content/changelog.js` | Texto da tela **Novidades** |
| `js/game/run.js` | A partida: spawns, colisões, level up, baús, desenho e HUD |
| `js/game/sprites.js` | Desenhos dos inimigos (`LOOKS` + `EYES`), do vagalume e da decoração |
| `js/game/world.js` | Chão infinito com decoração e luzes do cenário |
| `js/game/fx.js` | Partículas, números de dano, raios, anéis, meteoros |
| `js/core/` | Utilidades: save com migrações, controles, som sintetizado, grade espacial |
| `js/ui/ui.js` | Todas as telas (menu, loja, level up, pausa, fim de jogo...) |
| `tools/teste.mjs` | Teste automático (roda no GitHub a cada push) |

## Receitas rápidas

**Nova arma** — em `weapons.js`, copie um bloco (ex.: `estrela`) e mude `name`, `icon`, `color`,
`base`, `levels` e `fire`. Ela já aparece no level up. Funções úteis dentro de `fire(run, w, s)`:
`run.nearest(x, y, n, raio)`, `run.randomEnemy(x, y, raio)`, `run.addProj({...})`,
`run.hitArea(x, y, r, dano, empurrão, w)`, `run.damage(inimigo, dano, kx, ky, w)`,
`run.later(segundos, fn)`, `run.fx.burst/ring/lightning/meteor`, `run.sfx('nome')`, `run.shake(n)`.
Tipos de projétil (`style`): `spark`, `orb` (com `orbit`), `ring` (com `ring`), `ember` (com `zone: true`), `beam`.

**Evolução nova** — na arma base: `evolve: { needs: 'idDaPassiva', into: 'idDaEvoluida' }`, e crie a
evoluída com `evolved: true` e `levels: []`.

**Novo inimigo** — em `enemies.js` adicione o bloco com `ai` (um comportamento de `AI`) e `look`
(um desenho de `LOOKS` em `sprites.js`). Coloque o id no `pool` de alguma onda em `maps.js`.
Comportamento novo = nova função em `AI` que define `e.vx`/`e.vy`.

**Novo mapa** — copie `bosque` em `maps.js`. `unlock: { ach: 'idDaConquista' }` deixa ele trancado.
Decorações disponíveis: `grama flor cogu pedra arvore tronco junco poca vitoria`.

**Novo personagem** — em `characters.js`. `mods` soma nos atributos de `BASE_STATS` (`config.js`).

**Nova conquista** — em `achievements.js`: `check(run, save)` devolve `true` quando conseguiu.

## Publicando uma atualização

1. Mude `VERSION` em `js/config.js` (ex.: `1.1.0`).
2. Escreva o que mudou no topo de `js/content/changelog.js` (aparece com bolinha em **Novidades**).
3. Se mudou o **formato do save**, aumente `SAVE_VERSION` em `js/core/save.js` e escreva a migração
   em `MIGRATIONS` — assim ninguém perde o progresso.
4. Rode o teste: `npm install --no-save playwright && npx playwright install chromium && node vagalume/tools/teste.mjs`
5. Faça o push. O GitHub Pages publica e o teste roda sozinho na aba **Actions**.

## Ideias para próximas versões

- **1.1 — Novo mapa:** *Cemitério de Vagalumes* (lápides, névoa roxa, inimigo que revive).
- **Armas:** Bumerangue de Pétala, Escudo de Orvalho, Teia de Luz (prende inimigos).
- **Modo Desafio Diário:** mesma semente para todo mundo, com placar.
- **Relíquias:** itens raros dos baús que mudam regras (ex.: "inimigos explodem ao morrer").
- **Arcanos/maldições:** dificuldade extra opcional que dá mais pólen.
- **Placar online** (GitHub Pages é estático: precisaria de um serviço como Supabase/Firebase).
- **Trilha sonora** com arquivos de áudio no lugar da música sintetizada.
- **Controle (gamepad)** via `navigator.getGamepads()` em `core/input.js`.
