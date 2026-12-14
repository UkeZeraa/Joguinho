# 🥚 Criadouro Caótico (Roblox)

Jogo de Roblox com personagens originais. Você **choca criaturas malucas** que dão dinheiro
sozinhas na sua base, pega **mutações** nos eventos de clima, **rouba** criaturas dos outros
e faz **rebirth** para ficar cada vez mais forte.

Todo o mapa, as criaturas, os ovos e a interface são gerados por código. Não precisa de nenhum
asset da Toolbox: é só sincronizar e dar Play.

## O que já vem pronto

| Sistema | Como funciona |
| --- | --- |
| 🥚 Ovos | 6 ovos (Comum → Ovo do Caos + Ovo Arco-Íris de Robux). **Chances aparecem na tela** (regra da Roblox). |
| 🎉 Animação de chocar | Ovo tremendo cada vez mais, rachaduras, clarão, raios girando, confete, tela tremendo nos raros. |
| 🐸 23 criaturas | 7 raridades: Comum, Incomum, Raro, Épico, Lendário, Mítico e **Secreto** (arco-íris). |
| ✨ Mutações | Dourado x3, Neon x8, Arco-Íris x25. |
| 🌦️ Eventos | A cada 5 min: Chuva de Ouro, Tempestade Neon, Lua Arco-Íris, Chuva de Moedas, Sorte em Dobro, Frenesi. Durante os eventos de mutação, **as criaturas que já estão na base também podem mutar**. |
| 💰 Renda | As criaturas enchem o cofre. Você **pisa no coletor verde** e as moedas voam para a barra. |
| 😈 Roubo | Segure **E** na criatura de outro jogador, carregue na cabeça até a SUA base. Se o dono encostar em você, a criatura volta. |
| 🔒 Cadeado | Tranca a base por 60s (recarrega em 2 min). Quem acabou de entrar fica protegido por 2 min. |
| 📖 Índice | Cada criatura descoberta dá +2% de renda para sempre. |
| ♻️ Rebirth | Zera moedas e criaturas comuns, mantém Míticos e Secretos e dá +50% de renda permanente. |
| 🎁 Diário | 7 dias seguidos de prêmios. Se faltar mais de 2 dias, a sequência recomeça. |
| 🔑 Códigos | Para divulgar com YouTubers. |
| 📢 Anúncios | Lendário, Mítico, Secreto e mutações raras aparecem para o servidor inteiro. Secretos aparecem **em todos os servidores**. |
| 🏆 Placar | Top 10 global de quem mais ganhou moedas. |
| 💾 Progresso | Fica salvo (DataStore), e as criaturas rendem até 2h enquanto você está fora. |
| 💎 Robux | 5 passes + 5 produtos (Sorte do Servidor, Ovo Arco-Íris, moedas, cadeado). |
| 👑 Admin | No chat: `/evento chuva_ouro` (ou outro evento) e `/sorte`. Ótimo para lives de YouTubers. |

## Como abrir no Roblox Studio

O projeto usa o **Rojo**, que sincroniza estes arquivos com o Studio.

1. Instale o Rojo: extensão **Rojo** no VS Code, ou pelo terminal:
   ```bash
   cargo install rojo
   ```
2. Instale o plugin do Rojo no Studio (a extensão do VS Code instala para você).
3. Na pasta `roblox-criadouro`, rode:
   ```bash
   rojo serve
   ```
4. No Studio, abra um **Baseplate**, **apague a peça Baseplate** e clique em **Connect** no plugin do Rojo.
5. Aperte **Play**. 🎉

Também dá para gerar um arquivo e abrir direto, sem sincronizar:

```bash
rojo build -o CriadouroCaotico.rbxlx
```

## Antes de publicar

1. **Salvar progresso:** *Game Settings → Security → Enable Studio Access to API Services*.
2. **Máximo de jogadores = 8** (*Game Settings → Places*). O mapa tem 8 bases.
3. **Robux:** crie os passes e produtos no Creator Hub e cole os IDs em
   [`src/shared/Config.luau`](src/shared/Config.luau) (`Config.GamePasses` e `Config.Products`).
   Enquanto o ID for `0`, o botão mostra "EM BREVE".
4. **Teste no Studio:** com `Config.StudioOwnsAllPasses = true` você testa como se tivesse
   todos os passes. Os jogadores de verdade não são afetados.
5. **Admins:** coloque o seu UserId e o de YouTubers parceiros em `Config.Admins`.
6. **Sons:** troque os IDs em `Config.Sounds` por sons da Toolbox (`rbxassetid://...`) se quiser.
7. **Ícone e thumbnails:** tire prints de um Secreto Arco-Íris sendo chocado. Isso vende o jogo.

## Balanceamento

Tudo fica em [`src/shared/Config.luau`](src/shared/Config.luau): preço dos ovos, chances, renda
das criaturas, custo das vagas e do rebirth, duração dos eventos, códigos e prêmios diários.

## Estrutura

```
src/
  shared/   Config (balanceamento), Format (1.5K, 2M...), CreatureModel (monta criaturas e ovos)
  server/   Main, World (mapa), DataService (salvar), PlotService (bases),
            EconomyService (ovos, renda, rebirth, diário, códigos), StealService (roubo, cadeado),
            WeatherService (eventos, admin), ShopService (Robux), LeaderboardService (placar)
  client/   Main (HUD), Kit (botões e animações), Hatch (animação de chocar),
            Panels (menus), Effects (efeitos do mundo)
```

## Dicas de lançamento

- Atualize toda semana com uma criatura nova + um evento novo. O algoritmo da Roblox gosta disso.
- Marque um "admin abuse" fixo (ex.: sábado às 15h) com `/evento lua_arcoiris` e `/sorte`.
- Dê códigos exclusivos para YouTubers pequenos (`Config.Codes`).
- Use anúncios patrocinados com orçamento baixo no começo e veja quanto tempo a galera fica jogando.
