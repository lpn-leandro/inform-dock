# ADR 0008 — Núcleo compartilhado e cascas por plataforma

- Status: proposto (documentado para consulta, sem implementação prevista)
- Data: 2026-12-14

## Contexto

Surgiu a pergunta se o app, como está, consegue crescer para web e celular. A resposta
muda conforme a camada:

- O **domínio** é portátil: tipos, schemas zod e regras puras em `features/*/*.logic.ts`
  e `*.schema.ts`, sem DOM nem Tauri.
- A **persistência** já tem dois caminhos: SQLite no desktop e `localStorage` quando
  `isTauriRuntime()` é falso (`shared/storage/snapshot.repository.ts`).
- As **telas** são React puro e o smoke E2E prova que rodam no Chromium com os comandos
  do Tauri simulados.
- A **casca** é Windows: hover na borda, janela transparente ao mouse, sempre no topo,
  alças de redimensionamento, bandeja, atalho global, autostart e instância única
  (`panel.rs`, `platform.rs`, `lib.rs`, `windows-sys` sem `cfg`).
- O **estado** vem do Rust: sem `get_settings`/`panel_state`, `panel.open` fica `false` e
  o painel renderiza `inert`. No navegador puro o app hoje só abre com IPC simulado.
- `db.rs`, diálogos nativos e `tauri-plugin-updater` são exclusivos do desktop. As ofertas
  grátis são buscadas no Rust com `reqwest`, o que evita CORS; no navegador isso exigiria
  proxy próprio.

Sem uma decisão, o custo de portar fica escondido e cada novo módulo tende a acoplar mais
a UI ao Tauri.

## Decisão

1. Separar **núcleo portátil** (tipos, schemas, lógica e hooks sem IPC) de **cascas de
   plataforma** (janela, atalhos, persistência nativa, distribuição).
2. `apps/desktop` continua sendo a casca Windows: o painel de borda é o diferencial e não
   será diluído para caber em telas móveis.
3. Web/PWA é a segunda casca, reutilizando as mesmas telas. Antes de extrair
   `packages/core`, criar um adaptador de runtime (`shared/runtime`) com implementações
   `tauri` e `browser` para settings, painel, storage e ofertas.
4. Nenhuma feature importa `@tauri-apps/*` diretamente; só o adaptador importa. Essa é a
   regra que sustenta o crescimento.
5. Mobile começa como PWA responsivo. Tauri v2 nativo só entra se houver demanda real,
   sem herdar hover, bandeja ou atalho global.
6. A casca desktop declara explicitamente o que é exclusivo: hover, click-through,
   always-on-top, alças, bandeja, atalho global, autostart, instância única, updater e
   SQLite.
7. Ofertas continuam sendo buscadas no backend no desktop; na web, por proxy. Não se
   duplica scraping no cliente.

## Consequências

- É possível publicar web/PWA sem reescrever a UI e sem quebrar o app Windows.
- Testes existentes (jsdom, axe e Playwright) passam a cobrir dois alvos.
- Surge uma camada de adaptação e de detecção de capacidade; Ajustes precisam esconder
  atalho, autostart e bandeja fora do desktop.
- A web precisa de implementação de settings/estado no navegador, layout responsivo e um
  proxy para as ofertas.
- A licença da ABC Diatype Plus precisa ser revista antes de qualquer publicação web.
- Mobile nativo implica Android Studio/Xcode, contas de loja, certificados e revisão —
  custo que só se justifica com uso real.
- Sincronização entre dispositivos **não** vem de graça: o backup JSON manual continua
  sendo o caminho (ADR 0001).

## Não objetivos

- Um único binário para todas as plataformas.
- Paridade de UX do painel de borda no celular.
- Conta, servidor central ou sincronização automática em tempo real.

## Fases (se e quando houver demanda)

0. Adaptador de runtime e app abrindo no navegador sem mocks (1–2 dias).
1. PWA: manifest, service worker, proxy de ofertas, layout responsivo (~1 semana).
2. Extração de `packages/core` quando existir uma segunda casca de verdade.
3. Mobile nativo via Tauri v2 (2–3 semanas, mais custos de loja).

## Alternativas descartadas

- **Reescrever em React Native/Flutter**: perde WebView2, SQLite local e o painel de borda.
- **Rodar o painel no navegador com mock de IPC**: não persiste nem busca ofertas.
- **Tauri mobile agora**: custo alto, sem demanda e sem como validar antes do PWA.
- **Backend central com conta**: contraria o local-first (ADR 0001).
