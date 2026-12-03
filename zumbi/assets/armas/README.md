# Assets das armas — Apocalipse Z

Todas as armas do jogo, em todos os tiers (9 tipos × 6 tiers = 54 modelos).

- `glb/<tipo>_<tier>.glb` — modelo 3D (glTF binário). Abre no Blender, Godot, Unity, three.js, etc.
- `png/<tipo>_<tier>.png` — imagem 512×256 com fundo transparente (bom para ícones e cards do site).
- `catalogo.jpg` — todas numa folha só (linhas = tipos, colunas = Comum → Mítico).

Tipos: `pistola`, `submetralhadora`, `besta`, `fuzil`, `escopeta`, `sniper`, `metralhadora`, `lancachamas`, `lancagranadas`.
Tiers: `comum`, `incomum`, `raro`, `epico`, `lendario`, `mitico`.

Os modelos são gerados por código (`js/modelos.js`, função `criarArma`). Orientação: o cano aponta para **-X**
depois da exportação; unidade = metros (a pistola tem cerca de 20 cm).

## Como trocar

- **Ajuste rápido de formas/cores:** edite `criarArma` em `js/modelos.js` (cada peça é uma caixa/cilindro `A.b(...)`, `A.t(...)`).
- **Modelo novo feito no Blender:** mantenha a escala em metros, aponte o cano para -X, exporte em `.glb` com o mesmo
  nome (ex.: `fuzil_lendario.glb`) e mande para mim que eu ligo o carregamento no jogo (a mira, a ponta do cano e a
  posição da mão precisam ser ajustadas por modelo).
- **Gerar de novo depois de mudar o código:** rode o jogo num servidor local (`python3 -m http.server` dentro de `zumbi/`)
  e abra `/tools/exportar-armas.html`; clicar numa arma baixa o `.glb` e o `.png`.
