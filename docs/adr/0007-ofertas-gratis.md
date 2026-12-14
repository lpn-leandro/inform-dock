# ADR 0007 - Módulo de ofertas grátis

- Status: aceito
- Data: 2026-12-13

## Contexto

Os usuários pediram um lugar único para ver jogos e chaves disponíveis de graça em lojas
como Steam, Epic, GOG, Ubisoft e itch.io, com a opção de marcar o que já resgataram. Não
existe uma API oficial única para todas essas lojas, e várias ofertas expiram rápido.

## Decisão

- Novas ofertas são buscadas no backend (`giveaways_fetch`), não no WebView, para evitar
  CORS e manter a validação em um só lugar.
- Duas fontes são combinadas:
  - **Epic Games Store** (`freeGamesPromotions`): promoções gratuitas válidas agora, com
    link direto para a loja.
  - **GamerPower** (`giveaways?status=active`): agrega giveaways de várias lojas.
- O resultado é filtrado para PC e lojas conhecidas, ofertas vencidas são descartadas e
  títulos normalizados eliminam duplicatas (a versão da Epic tem prioridade).
- O estado "resgatado" fica em `localStorage` (`info-desk.giveaways.claimed`), porque é
  preferência de interface e não dado crítico. Não há login nem integração com as lojas: o
  botão **Resgatar** abre o link no navegador padrão via comando `open_external`.
- O módulo entra no registro (`modules.registry.ts` e `Modules` no Rust) com valor padrão
  ligado, como os demais módulos.

## Consequências

- A lista reflete o que as fontes publicam; uma oferta pode aparecer atrasada ou faltar se
  a fonte não a listar.
- Se uma fonte cair, a outra continua e a interface mostra um aviso.
- Resgatar de fato continua sendo feito na loja, com a conta do usuário.
- O estado de resgatado não é sincronizado entre computadores.
