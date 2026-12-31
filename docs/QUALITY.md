# Qualidade de Código — Próximas Tarefas e Melhorias

Este documento registra os pontos de melhoria técnica, bugs latentes, dívidas arquiteturais e lacunas de testes/CI identificados na auditoria completa do **InformDock** (frontend React/TypeScript, backend Rust/Tauri/Win32, CSS nos dois temas, testes e pipeline de CI).

- **Documentos relacionados:** [Visão geral](../README.md) · [Roadmap de funcionalidades](ROADMAP.md) · [Arquitetura](../ARCHITECTURE.md) · [Guia técnico](GUIDE.md) · [Contribuindo](../CONTRIBUTING.md).
- **Como usar:** execute as tarefas em ordem de prioridade (**P0 → P1 → P2 → P3**). Os itens de **P0** corrigem bugs reais já presentes no app; os de **P1** preparam a base antes de implementar os módulos e mudanças de ciclo de vida do [ROADMAP.md](ROADMAP.md).
- **Regra de validação:** toda correção deve seguir TDD ([`CONTRIBUTING.md`](../CONTRIBUTING.md)) e passar em `npm run check`, `npm run test:e2e`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` e `cargo test`.

---

## Resumo diagnóstico

| Camada                      | Situação atual                                | Principais gargalos                                                                                                                                                                                                                                                       |
| --------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend (React/TS)**     | Boa separação por features e domínio testável | Hidratação insegura no boot, corridas de persistência/drag, `Escape` sequestrado por telas ocultas, erros string do Rust engolidos, acoplamento direto a `@tauri-apps/*` e re-render global a 1 Hz                                                                        |
| **Backend (Rust/Tauri)**    | Código limpo e bem tipado na maior parte      | Bugs reais em `settings.rs` (`thickness`/`length`), `updates.rs` (progresso), `panel.rs` (panic HiDPI + TOCTOU), `installer.nsi` (fontes `DPI²`), hardening de `open_external`/HTTP/SQLite e arquivos monolíticos                                                         |
| **CSS (Editorial + Glass)** | Identidade forte, mas difícil de escalar      | `base.css` (3.363 linhas) + `glass.css` (996 linhas) sem `@layer`, 6 conflitos reais de especificidade no tema `glass` / modo horizontal, cores hardcoded fora de `tokens.css` e paridade incompleta                                                                      |
| **Testes e CI**             | 144 testes frontend + 42 testes Rust verdes   | Cobertura frontend em **66,03% stmts / 51,45% branches** (`App.tsx`, `PanelGrips`, `BulkBar`, `MarkerPicker`, `ModuleDisabledScreen`, `ErrorBoundary` e schemas IPC sem cobertura); E2E raso sem `glass`/horizontal; CI sem `cargo audit`, cache Playwright ou thresholds |

---

## P0 — Bugs reais, riscos de crash e segurança (corrigir primeiro)

### Backend Rust e Instalador

- [ ] **P0.1 — Corrigir inversão de `thickness` e `length` nos modos laterais (`settings.rs`)**
  - **Onde:** [`apps/desktop/src-tauri/src/settings.rs`](../apps/desktop/src-tauri/src/settings.rs) (`build_settings`).
  - **Problema:** `geometry()` retorna `(x, y, w, h, hot)` onde `w` é a espessura (~380 px) e `h` é a altura (~1040 px) nos modos `Left`/`Right`, mas `build_settings` atribui `thickness` a `h` e `length` a `w` incondicionalmente. Ao mudar **Largura do painel** para **Personalizada**, `PlacementSettings` inicializa com a altura do monitor (>1000 px).
  - **Como corrigir:** atribuir `thickness`/`length` conforme `config.side.is_horizontal()` e adicionar testes unitários cobrindo os 4 lados.

- [ ] **P0.2 — Evitar panic (`abort`) em `panel::geometry` sob HiDPI ou área reduzida**
  - **Onde:** [`apps/desktop/src-tauri/src/panel.rs`](../apps/desktop/src-tauri/src/panel.rs) (`geometry`).
  - **Problema:** `min_h = ((MIN_HEIGHT * scale).round() as i32).max(120)` pode ultrapassar `area_h` ou `full` em telas com escala alta/área útil pequena, causando panic em `.clamp(min_h, area_h)` / `.clamp(min_h, full)` (fatal em release por `panic = "abort"`). `scale` também não é sanitizado em `geometry()`.
  - **Como corrigir:** sanitizar `scale` (`is_finite() && > 0.0`, fallback `1.0`), limitar `min_h = min_h.min(area_h)` / `min_h.min(full)` antes do `clamp`, e testar `scale` em `{0.0, NaN, 1.5, 2.0, 3.0}` e áreas pequenas.

- [ ] **P0.3 — Acumular bytes no progresso do updater e bloquear instalações concorrentes (`updates.rs`)**
  - **Onde:** [`apps/desktop/src-tauri/src/updates.rs`](../apps/desktop/src-tauri/src/updates.rs) (`install_update`, `UpdateProgress`).
  - **Problema:** o callback `on_chunk` do `tauri-plugin-updater` entrega o tamanho do _chunk_ atual, não o acumulado. `updates.rs` emite esse delta como `downloaded` (oscilando a barra em ~0–1%) e permite múltiplos `install_update` concorrentes.
  - **Como corrigir:** acumular `downloaded: u64` via `saturating_add(chunk as u64)`, alinhar `UpdateProgress::downloaded` para `u64` e proteger `install_update` contra reentrância com `AtomicBool` (ou guarda RAII).

- [ ] **P0.4 — Eliminar corrida TOCTOU em `panel::collapse` / `panel::open`**
  - **Onde:** [`apps/desktop/src-tauri/src/panel.rs`](../apps/desktop/src-tauri/src/panel.rs) (`expand`, `collapse`, `open`).
  - **Problema:** `collapse()` dispara `std::thread::spawn` + `sleep(320ms)` sem token de geração; reabrir rapidamente o painel permite que a thread atrasada aplique `set_ignore_cursor_events(true)` deixando o painel aberto porém inclicável. `open()` também faz check-then-act não-atômico (`is_open()` → `expand()`).
  - **Como corrigir:** consolidar `(open, pinned, previous, generation: u64)` em `Mutex<PanelStateInner>`, revalidar `generation` sob o lock antes de ativar click-through e trocar `std::thread::spawn` por timer assíncrono cancelável.

- [ ] **P0.5 — Endurecer `normalize_repo`, `open_external` e downloads HTTP em `giveaways.rs`**
  - **Onde:** [`apps/desktop/src-tauri/src/updates.rs`](../apps/desktop/src-tauri/src/updates.rs) (`normalize_repo`), [`apps/desktop/src-tauri/src/commands.rs`](../apps/desktop/src-tauri/src/commands.rs) (`open_external`, `open_in_file_manager`), [`apps/desktop/src-tauri/src/giveaways.rs`](../apps/desktop/src-tauri/src/giveaways.rs) (`fetch_json`, `http_client`).
  - **Problema:**
    - `normalize_repo("../..")` é aceito (path traversal no endpoint GitHub) e falha com `www.github.com` ou host em maiúsculas.
    - `open_external` executa `rundll32 url.dll,FileProtocolHandler` (legado, parsing frágil e descarta falhas) e `open_in_file_manager`/`dev_rebuild` invocam `explorer`/`powershell` por nome relativo.
    - `giveaways.rs` chama `response.bytes().await` antes de limitar `MAX_RESPONSE_BYTES` (bypassável com `Transfer-Encoding: chunked`), não ativa `.https_only(true)` / `.connect_timeout(...)` / política de redirects, e `OnceLock<Result<Client, String>>` memoriza falha transitória até reiniciar.
  - **Como corrigir:** validar `normalize_repo` com `url::Url` e rejeitar `"."`/`".."` (regras reais do GitHub); abrir URLs/pastas no Windows via `ShellExecuteW` direto rejeitando credenciais na URL e limitando comprimento; ler corpo de `giveaways` em streaming com `response.chunk().await` abortando em `MAX_RESPONSE_BYTES`, ativar `https_only(true)` + `connect_timeout` + limite de redirects e não cachear `Err` permanentemente.

- [ ] **P0.6 — Corrigir escala dupla (`DPI²`) nas fontes e bloqueio em falhas no instalador NSIS**
  - **Onde:** [`apps/desktop/src-tauri/nsis/installer.nsi`](../apps/desktop/src-tauri/nsis/installer.nsi) (`EpicInitWindow`, `EpicInstFilesShow`).
  - **Problema:** `CreateFont` do NSIS recebe pontos (escalando por DPI internamente), mas o script passa valores já multiplicados por `ScalePx`, causando fontes gigantes/cortadas em monitores HiDPI (125%–200%). Além disso, `EpicInstFilesShow` oculta botões padrão sem oferecer botão de fechar/cancelar caso ocorra erro.
  - **Como corrigir:** usar `gdi32::CreateFontW` com altura negativa em pixels (`-ScalePx`) ou passar pontos sem `ScalePx` ao `CreateFont`, adicionar tratamento visível de erro/fechamento em `EpicInstFilesShow` e liberar GDI handles (`DeleteObject`) em `.onGUIEnd`.

### Frontend e CSS

- [ ] **P0.7 — Corrigir corridas de persistência, fallback degradado e perda de nota pré-hidratação**
  - **Onde:** [`apps/desktop/src/shared/storage/snapshot.repository.ts`](../apps/desktop/src/shared/storage/snapshot.repository.ts), [`apps/desktop/src/features/notes/useNotesData.ts`](../apps/desktop/src/features/notes/useNotesData.ts), [`apps/desktop/src/features/notes/NotesScreen.tsx`](../apps/desktop/src/features/notes/NotesScreen.tsx).
  - **Problema:** (1) No modo degradado (falha no SQLite), `saveSnapshot` ainda tenta `invoke("storage_save")` em vez de persistir no fallback `localStorage`, violando os ADRs 0001 e 0004; (2) gravações concorrentes e `importData`/`restoreData` não serializam nem cancelam `saveTimerRef`/saves em voo, podendo sobrescrever um backup recém-restaurado; (3) o composer de `NotesScreen` permite criar nota antes de `hydrated === true`, que é sobrescrita quando `loadSnapshot` resolve.
  - **Como corrigir:** serializar operações de gravação/importação/restauração com fila sequencial + contador de geração (`epoch`), honrar fallback `localStorage` quando degradado e desabilitar o composer enquanto `!hydrated`.

- [ ] **P0.8 — Corrigir erros string do Rust engolidos na UI (`DataSettings` e `usePanel`)**
  - **Onde:** [`apps/desktop/src/features/settings/sections/DataSettings.tsx`](../apps/desktop/src/features/settings/sections/DataSettings.tsx), [`apps/desktop/src/features/panel/usePanel.ts`](../apps/desktop/src/features/panel/usePanel.ts), [`apps/desktop/src/features/giveaways/giveaways.storage.ts`](../apps/desktop/src/features/giveaways/giveaways.storage.ts).
  - **Problema:** `AppError` no Rust serializa como `string`, mas `DataSettings` checa `error instanceof Error` (sempre falso no Tauri), descartando a causa real em importação/restauração/diagnóstico/exportação. Falhas em `set_shortcut`, `applyAutostart` e `applyModuleEnabled` revertem o controle silenciosamente sem aviso ao usuário.
  - **Como corrigir:** criar `formatErrorMessage(error, fallback)` em `apps/desktop/src/shared/lib/errors.ts` (unificando também as cópias em `useGiveaways.ts` e `useUpdates.ts`), exibir detalhes reais em `DataSettings` e `SystemSettings`, e logar falhas hoje silenciadas em `giveaways.storage.ts`.

- [ ] **P0.9 — Corrigir bugs de drag-and-drop em Notas (posição incorreta e leak de `ghost`/RAF)**
  - **Onde:** [`apps/desktop/src/features/notes/NotesScreen.tsx`](../apps/desktop/src/features/notes/NotesScreen.tsx), [`apps/desktop/src/features/notes/notes.logic.ts`](../apps/desktop/src/features/notes/notes.logic.ts), [`apps/desktop/src/features/notes/useNoteDrag.ts`](../apps/desktop/src/features/notes/useNoteDrag.ts).
  - **Problema:** (1) Ao arrastar em ordenação não-manual (`alpha`, `recent`, `oldest`, `open-first`), `reorderNotes` ordena pela `position` antiga em vez da ordem visual atual, fazendo os itens saltarem para posições inesperadas ao soltar; (2) quando o painel recolhe durante um arraste ou hold, `drag.cancel()` e `holdCleanupRef` não são chamados, deixando `drag-ghost` no DOM e `requestAnimationFrame` rodando a 60 fps com o painel fechado.
  - **Como corrigir:** materializar a ordem visual atual como base antes de mover ao migrar para `"manual"` e cancelar `drag.cancel()` + `holdCleanupRef` no efeito de `!open || !active`.

- [ ] **P0.10 — Corrigir sequestro de `Escape` por telas/abas ocultas e inconsistências de teclado**
  - **Onde:** [`apps/desktop/src/features/notes/components/NoteRow.tsx`](../apps/desktop/src/features/notes/components/NoteRow.tsx), [`apps/desktop/src/features/settings/sections/MarkerSettings.tsx`](../apps/desktop/src/features/settings/sections/MarkerSettings.tsx), [`apps/desktop/src/features/modules/ModuleDisabledScreen.tsx`](../apps/desktop/src/features/modules/ModuleDisabledScreen.tsx), [`apps/desktop/src/features/settings/SettingsScreen.tsx`](../apps/desktop/src/features/settings/SettingsScreen.tsx).
  - **Problema:** editores abertos em `NoteRow` ou `MarkerSettings` permanecem montados ao trocar de aba/tela e continuam interceptando `Escape` em fase de captura com `stopImmediatePropagation()`; `ModuleDisabledScreen` anuncia `"Recolher (Esc)"` sem registrar listener de `Escape`; `SettingsScreen` rotula `"Recolher (Esc)"` num botão quando `Esc` nessa tela executa `onBack()`.
  - **Como corrigir:** centralizar `Escape` em hook declarativo (`useEscapeKey`), encerrar edição inline ao perder `active`/trocar de aba, adicionar `Escape` em `ModuleDisabledScreen` e ajustar os rótulos em `SettingsScreen`.

- [ ] **P0.11 — Corrigir conflitos reais de especificidade CSS no tema `glass` e modo horizontal**
  - **Onde:** [`apps/desktop/src/styles/themes/glass.css`](../apps/desktop/src/styles/themes/glass.css) e [`apps/desktop/src/styles/base.css`](../apps/desktop/src/styles/base.css).
  - **Problema:**
    - `glass.css` (`[data-side="top/bottom"] .task, .giveaway { border: 1px solid var(--line); }`) sobrescreve `:hover`, `[data-selected]`, `[data-dragging]`, `.drag-ghost .task` e `[data-claimed]` no modo horizontal.
    - `glass.css` anula o ocultamento da alça quando `[data-open="true"]`, quebra a borda de hover na alça esquerda, anula a expansão de hover de `.grip-left/right`, anula o hover de `.focus-primary` e do scrollbar, e derrota as `@media (max-width: 380px)` / `(max-height: 460px)` de `base.css`.
  - **Como corrigir:** adotar `@layer tokens, reset, base, theme, layout, states, utilities;` em [`App.css`](../apps/desktop/src/App.css), corrigir os 6 conflitos acima e reativar `"noDescendingSpecificity": "error"` em [`biome.json`](../biome.json).

---

## P1 — Refatorações estruturais (fundação antes dos módulos do Roadmap)

### Frontend

- [ ] **P1.1 — Corrigir hidratação inicial de módulos (pré-requisito do Item 5 do Roadmap)**
  - **Onde:** [`apps/desktop/src/App.tsx`](../apps/desktop/src/App.tsx), [`apps/desktop/src/features/modules/modules.registry.ts`](../apps/desktop/src/features/modules/modules.registry.ts), [`apps/desktop/src/features/giveaways/useGiveaways.ts`](../apps/desktop/src/features/giveaways/useGiveaways.ts).
  - **Problema:** `isModuleEnabled(undefined, id)` retorna `true` enquanto `panel.settings === null`, disparando `giveaways_fetch` e `loadClaimed` no boot mesmo com o módulo desativado e causando flash de aba inicial.
  - **Como corrigir:** aguardar `panel.settings !== null` antes de disparar efeitos/polling de módulos e definir a aba inicial somente após a hidratação.

- [ ] **P1.2 — Criar adaptador de runtime `shared/runtime` (alinhamento com ADR 0008)**
  - **Onde:** 8 arquivos atualmente importam `@tauri-apps/*` diretamente (`App.tsx`, `usePanel.ts`, `settings.api.ts`, `giveaways.api.ts`, `giveaways.storage.ts`, `updates.api.ts`, `useUpdates.ts`, `snapshot.repository.ts`).
  - **Problema:** duplicação de `isTauriRuntime()` e de boilerplate `listen`/`unlisten` (com risco de race no unmount em `useUpdates.ts`), além de quebra no navegador puro fora dos mocks E2E.
  - **Como corrigir:** concentrar `@tauri-apps/*` em `apps/desktop/src/shared/runtime/` (`isTauriRuntime`, `invokeCommand`, `subscribeEvent` com validação Zod opcional e nomes de eventos tipados).

- [ ] **P1.3 — Isolar re-render de alta frequência e extrair `ModuleShell` + `ModuleTabs` escalável**
  - **Onde:** [`apps/desktop/src/App.tsx`](../apps/desktop/src/App.tsx), [`apps/desktop/src/features/modules/ModuleTabs.tsx`](../apps/desktop/src/features/modules/ModuleTabs.tsx), `NotesScreen.tsx`, `GiveawaysScreen.tsx`, `FocusScreen.tsx`, `ModuleDisabledScreen.tsx`.
  - **Problema:** `useFocusTimer` na raiz re-renderiza toda a árvore do app a cada 1 s; 4 telas duplicam o cabeçalho `.shell-header` (causando ausência de `badges` em `FocusScreen`); `ModuleTabs` mantém módulos desabilitados visíveis, não tem overflow para 4–7 abas em `260–380 px` e hardcoda `aria-label` de ofertas.
  - **Como corrigir:** extrair `ModuleShell` (com `IconButton` e `badges` centralizados), evoluir `ModuleTabs` conforme pré-requisito 2 do [ROADMAP.md](ROADMAP.md), e desacoplar ticks de `focus` (e futuros `system`/`media`) da raiz de `App.tsx`.

- [ ] **P1.4 — Corrigir inversão `shared → features` e separar domínio de backup de `useNotesData`**
  - **Onde:** [`apps/desktop/src/shared/storage/snapshot.repository.ts`](../apps/desktop/src/shared/storage/snapshot.repository.ts), [`apps/desktop/src/shared/ui/PanelFooter.tsx`](../apps/desktop/src/shared/ui/PanelFooter.tsx), [`apps/desktop/src/features/notes/useNotesData.ts`](../apps/desktop/src/features/notes/useNotesData.ts), [`apps/desktop/src/features/settings/settings.api.ts`](../apps/desktop/src/features/settings/settings.api.ts).
  - **Problema:** `shared/` importa de `features/` (violando ADR 0002); `useNotesData` acumula notas, marcadores, backup/diagnóstico/confirmação global e eventos de `giveaways`; `settings.api.ts` concentra comandos de janela consumidos por `features/panel`.
  - **Como corrigir:** separar `panel.api.ts` de `settings.api.ts`, extrair backup/diagnóstico/confirmação com evento tipado `data:restored` (preparando para `reminders` e `tools`) e remover imports `shared → features`.

- [ ] **P1.5 — Decompor monólitos de UI/hooks e reduzir prop drilling**
  - **Onde:** `NotesScreen.tsx` (653 linhas, 27 props), `SettingsScreen.tsx` (38 props), `usePanel.ts` (462 linhas), `NoteRow.tsx` (418 linhas), `useNoteDrag.ts` (371 linhas).
  - **Problema:** prop drilling pesado em `NotesScreen`/`SettingsScreen`, geometria pura misturada a DOM em `useNoteDrag.ts` (sem testes unitários) e ausência de throttling `rAF` no arraste de redimensionamento/movimento em `usePanel.ts` (disparando centenas de IPCs/s), além de corridas de `refreshSettings` e badge de `GiveawaysScreen` dependente só de `items.length`.
  - **Como corrigir:** adotar controllers coesos (`NotesController`, grupos de `SettingsScreen`), fatiar `usePanel` (`usePanelState`, `usePanelSettings`, `usePanelDrag` com throttle `rAF` e versionamento de refresh), extrair `note-drag.logic.ts` puro + testável, corrigir dependência do `markSeen` em `GiveawaysScreen` e versionar `loadClaimed` em `useGiveaways`.

- [ ] **P1.6 — Fechar lacunas de validação Zod na fronteira IPC/externa**
  - **Onde:** `giveaways.schema.ts`, `settings.schema.ts`, `notes.schema.ts`, `snapshot.repository.ts`, `notes.prefs.ts`, `giveaways.prefs.ts`.
  - **Problema:** uma única URL/imagem inválida em `giveaways` derruba a lista inteira (`parse` tudo-ou-nada); eventos `panel:state`, `update://progress` e diagnósticos/envelopes de restore não passam por Zod; `settings.schema.ts` permite `opacity: 0` e `monitor` arbitrário; `notes.schema.ts` não limita tamanho nem espaços em branco; `*.prefs.ts` usam `JSON.parse as Partial<...>` em `localStorage`.
  - **Como corrigir:** parsing tolerante por item em `giveaways.schema.ts`, adicionar schemas Zod nas fronteiras faltantes, alinhar limites (`opacity >= 0.4`, `title` 1..10.000 chars + `maxLength` no composer) e migrar preferências duráveis para `config.json` (Item 5 do [ROADMAP.md](ROADMAP.md)).

### Backend Rust

- [ ] **P1.7 — Durabilidade do SQLite (WAL + Backup API), `write_atomic` seguro e propagação de erros de `config.json`**
  - **Onde:** [`apps/desktop/src-tauri/src/db.rs`](../apps/desktop/src-tauri/src/db.rs), [`apps/desktop/src-tauri/src/config.rs`](../apps/desktop/src-tauri/src/config.rs), [`apps/desktop/src-tauri/src/commands.rs`](../apps/desktop/src-tauri/src/commands.rs).
  - **Problema:**
    - `db.rs` abre/fecha conexão por comando sem `WAL`, `synchronous=NORMAL` ou `foreign_keys=ON`; `save()` faz `DELETE` + reinsert completo sem validação; backups usam `fs::copy` (incompatível com WAL e sem limpar `-wal`/`-shm` no restore).
    - `write_atomic` está duplicado em `config.rs` e `db.rs`, usa nome `.tmp` só com PID (colide em chamadas concorrentes) e não chama `sync_all()`.
    - `persist_config` engole erros de gravação e faz I/O de disco segurando `Mutex<Config>` na thread principal.
  - **Como corrigir:** unificar `fs_util::write_atomic` (temporário único + `sync_all`), gerenciar `Database` via `app.manage(...)` com WAL + `foreign_keys=ON` + `rusqlite::backup::Backup` / `VACUUM INTO`, validar `save()`, liberar `Mutex<Config>` antes do I/O em `spawn_blocking` e propagar `AppResult<()>` nas mutações de configuração.

- [ ] **P1.8 — Modularizar backend Rust antes dos novos módulos**
  - **Onde:** `db.rs` (1.181 linhas), `giveaways.rs` (829 linhas), `panel.rs` (456 linhas), `commands.rs` (446 linhas), `config.rs` (334 linhas).
  - **Problema:** arquivos monolíticos concentram múltiplas responsabilidades, dificultando isolar e testar `reminders`, `system`, `media` e `onboarding`; `set_module_enabled` ainda recebe `String` solta em vez de enum `ModuleId`; `MonitorChoice::Named(String)` aceita qualquer string.
  - **Como corrigir:** fatiar em submódulos coesos (`db/` ou `storage/`, `panel/{geometry,state,poller}`, `giveaways/{epic,gamerpower,client}`, `commands/`), introduzir `enum ModuleId` exaustivo e fechar `MonitorChoice` em variantes explícitas.

- [ ] **P1.9 — Hardening de Win32/multi-monitor, poller eficiente, capabilities mínimas e modelo de erro**
  - **Onde:** `platform.rs`, `panel.rs`, `capabilities/default.json`, `tauri.conf.json`, `config.rs`, `error.rs`, `lib.rs`.
  - **Problema:**
    - `restore_foreground` não checa `IsWindow` nem se o InformDock ainda está em foco; `pick_screen` cai em `1920×1080` hardcoded se um monitor desconectar; `apply_placement` separa `set_position` e `set_size` em trocas de DPI; `is_on_handle` vaza 1–2 px para monitor adjacente.
    - `spawn_poller` clona todo `Config` a cada 35 ms e re-enumera monitores 28,5×/s no modo `"cursor"` mesmo com o mouse parado.
    - `capabilities/default.json` concede `"core:default"` amplo quando o frontend só usa `event`; CSP omite `object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`; `load_config` não sanitiza limites (`opacity`, `offset`, dimensões); `AppError` expõe mensagens internas cruas e `lib.rs:162` usa `app.state()` (panic) em vez de `try_state()`.
  - **Como corrigir:** encapsular `HWND` com validações, fallback para monitor primário, posicionamento atômico e hitbox restrita à área útil; pular ticks ociosos no poller com `Arc<Config>` + shutdown limpo; restringir `capabilities` e endurecer CSP + `Config::sanitize()`; estruturar `AppError` com código/mensagem amigável + log interno detalhado.

### CSS e Arquitetura Visual

- [ ] **P1.10 — Fatiar `base.css`/`glass.css`, unificar tokens e completar paridade do tema `glass`**
  - **Onde:** [`apps/desktop/src/styles/tokens.css`](../apps/desktop/src/styles/tokens.css), [`apps/desktop/src/styles/base.css`](../apps/desktop/src/styles/base.css), [`apps/desktop/src/styles/themes/glass.css`](../apps/desktop/src/styles/themes/glass.css), [`apps/desktop/src/shared/ui/ErrorBoundary.tsx`](../apps/desktop/src/shared/ui/ErrorBoundary.tsx).
  - **Problema:** 4.359 linhas globais onde `glass.css` redeclara 7 tokens idênticos a `tokens.css`, repete `font-family: var(--display)` 27×, duplica `#f05a3c` e 127 chamadas `rgba()` arbitrárias, reutiliza classes de outros domínios (`.marker-input`, `.monitor-label`) e deixa sem paridade no `glass` componentes como `MarkerPicker`, `.storage-warning`, ações de `MarkerSettings`, `.bulk-clear`, `.empty-ring`, `ErrorBoundary` (hardcoded em `editorial`/`right`) e controles do modo horizontal.
  - **Como corrigir:** fatiar CSS por domínio/feature, mover variações de tema para tokens semânticos (`--radius-*`, `--font-ui`, `--text-transform-ui`, `--drag-accent`, `color-mix`), eliminar redeclarações duplicadas em `glass.css`, completar paridade do `glass` + modo horizontal e substituir o `padding-left: 48px` mágico em `NoteRow` por alinhamento estrutural.

---

## P2 — Cobertura de testes, acessibilidade e endurecimento da CI

- [ ] **P2.1 — Fechar pontos cegos de cobertura no frontend (hoje 66,03% stmts / 51,45% branches)**
  - **Onde:** `vitest.config.ts`, `src/test/setup.ts` e componentes/hooks com 0%–39% de cobertura.
  - **Lacunas atuais:** `App.tsx` (excluído do `include`), `PanelGrips.tsx` (0%), `BulkBar.tsx` (0%), `ModuleDisabledScreen.tsx` (0% — sem teste axe), `ErrorBoundary.tsx` (0%), `MarkerPicker.tsx` (2,85% — focus trap nunca exercitado), `FilterControls.tsx` (16,66%), `notes.prefs.ts` (0%), `settings.schema.ts`/`giveaways.schema.ts`/`updates.schema.ts` (0%), `usePanel.ts` (36,86% — gestos de resize/move sem testes) e `useNoteDrag.ts` (sem testes diretos para grid horizontal, `Escape`, `pointercancel`, auto-scroll e `prefers-reduced-motion`).
  - **Como corrigir:** incluir `src/App.tsx` e excluir `**/*.types.ts` em `vitest.config.ts`, adicionar `localStorage.clear()` e stubs seguros (`ResizeObserver`, `matchMedia`, `setPointerCapture`) em `setup.ts`, criar as suítes faltantes e definir `thresholds` progressivos.

- [ ] **P2.2 — Ampliar cobertura do backend Rust e corrigir teste tautológico em `config.rs`**
  - **Onde:** `commands.rs`, `settings.rs`, `platform.rs`, `error.rs` (todos com 0 testes), `config.rs:284`, `panel.rs`, `db.rs`.
  - **Problema:** `config.rs:284` verifica `!dir.path().join(".config.json.0.tmp").exists()`, mas `write_atomic` usa o PID real (logo o assert nunca falha mesmo se o `.tmp` vazar). `db.rs` acopla `export_to`/`import_from`/`restore_latest`/`diagnostics` a `AppHandle`, impedindo testes diretos.
  - **Como corrigir:** corrigir `config.rs:284`, desacoplar funções de `db.rs`/`settings.rs`/`platform.rs` de `AppHandle` (recebendo `&Path`/`&[Screen]`) e adicionar testes para multi-monitor com coordenadas negativas, HiDPI, `export`/`import`/`restore`, `normalize_repo` e validação de comandos.

- [ ] **P2.3 — Corrigir lacunas de acessibilidade (teclado, ARIA e `<main>`) e E2E com `@axe-core/playwright`**
  - **Onde:** `App.tsx`, `NoteRow.tsx`, `NotesScreen.tsx`, `GiveawaysScreen.tsx`, `MarkerPicker.tsx`, `FocusScreen.tsx`, `a11y.ts`, `e2e/smoke.spec.ts`.
  - **Problema:** editar o corpo da nota só funciona com duplo clique (inoperável por teclado); chips de filtro e opções do `MarkerPicker` não expõem `aria-pressed`; aplicar marcador em massa perde foco ao desmontar `BulkBar`; não há landmark `<main>`; `e2e/smoke.spec.ts` tem apenas 2 testes, não exercita tema `glass`, modo horizontal (`top`/`bottom`), drag real nem contraste WCAG real (desativado no jsdom em `a11y.ts`).
  - **Como corrigir:** adicionar edição do corpo por teclado, `aria-pressed` nos chips, primitiva `Dialog` reutilizável (com focus trap + fallback de foco, servindo também ao Onboarding), `<main>` semântico, `aria-live="polite"` na troca de fase do Foco, expandir `smoke.spec.ts` com mock stateful cobrindo `glass` + `top`/`bottom` + CRUD/drag/módulos e rodar `@axe-core/playwright`.

- [ ] **P2.4 — Endurecer CI, tipagem de E2E/configs e regras do Biome**
  - **Onde:** [`.github/workflows/ci.yml`](../.github/workflows/ci.yml), [`apps/desktop/tsconfig.node.json`](../apps/desktop/tsconfig.node.json), [`apps/desktop/vite.config.ts`](../apps/desktop/vite.config.ts), [`biome.json`](../biome.json).
  - **Problema:** `ci.yml` não declara `permissions: { contents: read }`, não roda `test:coverage`, reinstala Chromium sem cache (usando `--with-deps` no Windows) sem subir `playwright-report`/`test-results` em falha, e não executa `cargo audit` nem `cargo check --release`. Além disso, `e2e/smoke.spec.ts`, `playwright.config.ts` e `vitest.config.ts` ficam fora do `npm run typecheck`, `vite.config.ts` usa `@ts-expect-error` por falta de `@types/node` e `biome.json` mantém `useExhaustiveDependencies` apenas como `warn`.
  - **Como corrigir:** endurecer `ci.yml` (permissões mínimas, cobertura, cache + artefatos Playwright, `cargo audit`, `cargo check --release`), adicionar `@types/node` + incluir configs/E2E em `tsc -b --noEmit`, promover `useExhaustiveDependencies` a erro, reativar `noSvgWithoutTitle` (ícones já usam `aria-hidden="true"`), alinhar o `$schema` de `biome.json` e atualizar [`CONTRIBUTING.md`](../CONTRIBUTING.md) e `.vscode/extensions.json`.

---

## P3 — Higiene, polimento e otimizações

- [ ] **P3.1 — Melhorar precisão do Pomodoro e ciclo de vida do áudio (`useFocusTimer` / `focus.sound`)**
  - **Onde:** [`apps/desktop/src/features/focus/useFocusTimer.ts`](../apps/desktop/src/features/focus/useFocusTimer.ts), [`apps/desktop/src/features/focus/focus.sound.ts`](../apps/desktop/src/features/focus/focus.sound.ts), [`apps/desktop/src/features/focus/FocusScreen.tsx`](../apps/desktop/src/features/focus/FocusScreen.tsx).
  - **Melhorias:** mover escritas de refs para fora do render (segurança React 19), trocar `Math.round` por `Math.ceil` no cronômetro, resetar o contador `"hoje"` na virada do dia, aguardar `ctx.resume()` antes de agendar osciladores e desconectar nós em `onended` (preparando extração para `shared/lib/sound.ts`).

- [ ] **P3.2 — Corrigir rótulo de `PanelGrips`, centralizar constantes e limpar código morto**
  - **Onde:** `PanelGrips.tsx` (fallback literal `1080` em `horizontalLabel`), `usePanel.ts` (`toggle`/`setAutostart` não usados), `safe-storage.ts` (`removeLocalStorage` não usado), `GiveawaysScreen.tsx` (mover busca textual para `giveaways.logic.ts`), `OptionCard.tsx` (JSDoc desatualizado), `tokens.css` (`--accent` sem uso), `base.css`/`glass.css` (classes/atributos órfãos `.ghost-button` fora de `.focus-actions`, `.back`, `.settings-tabs`, `data-index`, `data-running` e regra contraditória `.marker-chip-dot`), `fonts.css` (`DM Mono` só 400/500 vs 13 regras `font-weight: 600` com `font-synthesis: none`).

- [ ] **P3.3 — Otimizações menores no backend Rust e manutenção do NSIS**
  - **Onde:** `giveaways.rs` (remover 2 `.clone()`, validar URL com `url::Url` e datas com checagem numérica, adicionar singleflight), `Cargo.toml` (remover features ociosas `"json"`/`"charset"` do `reqwest` se não usadas), `lib.rs` (derivar pasta de logs de `app_log_dir()` em vez de hardcodear `com.panic.informdock`), `db.rs` (abrir inspeções somente-leitura com `SQLITE_OPEN_READ_ONLY`, garantir unicidade de timestamp e separar safety backups de backups restauráveis), `commands.rs` (serializar `set_shortcut` e rejeitar `NaN`/`Infinity` em dimensões), `installer.nsi` (documentar versão base do `tauri-bundler`, remover constantes mortas, migrar `GetWindowLong` → `GetWindowLongW`, atualizar texto de progresso durante WebView2 e migrar personalizações possíveis para `installerHooks`).
