# Roadmap — Próximas Implementações

Este documento reúne os próximos módulos e melhorias de ciclo de vida planejados para o **InformDock**, com contratos técnicos, casos de borda e pré-requisitos verificados contra a arquitetura atual.

- **Status do documento:** especificações de referência para implementação futura. Antes de iniciar cada item com impacto estrutural (especialmente o item 5 e a troca de dispositivo de áudio do item 3), registrar ou emendar o ADR correspondente em [`docs/adr/`](adr).
- **Documentos relacionados:** [Visão geral](../README.md) · [Guia técnico e configuração](GUIDE.md) · [Arquitetura](../ARCHITECTURE.md) · [Qualidade e débitos técnicos](QUALITY.md) · [Processo de release](RELEASE.md).
- **Convenções do projeto:** arquitetura _local-first_ ([ADR 0001](adr/0001-local-first-storage.md)), suporte obrigatório aos temas **Editorial** (`editorial`) e **Vidro escuro** (`glass`), funcionamento nas quatro bordas (`left`/`right` e modos horizontais `top`/`bottom`) e cobertura de testes automatizados (`npm run check`, `npm run test:e2e`, `cargo test`).

> **Ordem recomendada de execução:** resolver primeiro os bugs e refatorações estruturais priorizados em [Qualidade de Código (`docs/QUALITY.md`)](QUALITY.md) (especialmente **P0** e **P1**), seguidos pelos **Pré-requisitos transversais** e pelo **Item 5** (padrão de primeira instalação, política de migração do `config.json`, hidratação sem disparo antecipado e escala da barra de abas). Os módulos 1–4 dependem diretamente dessas definições para evitar retrabalho em `config.rs`, `db.rs`, `ModuleTabs.tsx` e testes.

---

## Pré-requisitos transversais e checklist para novos módulos

Qualquer módulo promovido de `PLANNED_MODULES` para `MODULE_DEFINITIONS` deve respeitar os contratos abaixo:

1. **Registro coordenado (frontend + backend + testes):**
   - Backend Rust: adicionar o campo em `Modules` ([`apps/desktop/src-tauri/src/config.rs`](../apps/desktop/src-tauri/src/config.rs)), aceitar o id no `match` de `set_module_enabled` ([`apps/desktop/src-tauri/src/commands.rs`](../apps/desktop/src-tauri/src/commands.rs)) e registrar novos módulos/comandos/estados em [`apps/desktop/src-tauri/src/lib.rs`](../apps/desktop/src-tauri/src/lib.rs).
   - Frontend: mover o id de `PLANNED_MODULES` para `MODULE_DEFINITIONS` em [`apps/desktop/src/features/modules/modules.types.ts`](../apps/desktop/src/features/modules/modules.types.ts) e [`apps/desktop/src/features/modules/modules.registry.ts`](../apps/desktop/src/features/modules/modules.registry.ts), atualizar o schema Zod em [`apps/desktop/src/features/settings/settings.schema.ts`](../apps/desktop/src/features/settings/settings.schema.ts), trocar a classe do ícone (`module-icon-planned` → classe ativa + cor no `glass`) em [`apps/desktop/src/features/settings/sections/ModuleSettings.tsx`](../apps/desktop/src/features/settings/sections/ModuleSettings.tsx) — os ícones `BellIcon`, `ActivityIcon`, `MusicIcon` e `WrenchIcon` já existem em [`apps/desktop/src/shared/ui/icons.tsx`](../apps/desktop/src/shared/ui/icons.tsx) — e compor a tela em [`apps/desktop/src/App.tsx`](../apps/desktop/src/App.tsx).
   - Testes: atualizar fixtures/asserções em [`apps/desktop/src/features/settings/SettingsScreen.test.tsx`](../apps/desktop/src/features/settings/SettingsScreen.test.tsx) e os mocks IPC de [`apps/desktop/e2e/smoke.spec.ts`](../apps/desktop/e2e/smoke.spec.ts).
2. **Escala da barra de abas (`ModuleTabs`):**
   - Hoje [`apps/desktop/src/features/modules/ModuleTabs.tsx`](../apps/desktop/src/features/modules/ModuleTabs.tsx) renderiza módulos desabilitados como botões desativados e não trata overflow. Com até 7 módulos ativos em larguras entre `260 px` (`MIN_THICKNESS`) e `380 px` (`PANEL_WIDTH`), é necessário:
     - **Ocultar abas de módulos desabilitados** (exibindo apenas os módulos ativos + botão **+**), alinhando o comportamento com a primeira instalação enxuta e com [`docs/RELEASE.md`](RELEASE.md).
     - Adicionar **overflow horizontal discreto ou compactação** em `.tabs` nos dois temas (`editorial` e `glass`), usando rótulos curtos de aba (`Lembretes`, `Sistema`, `Mídia`, `Úteis`).
     - Tornar o `aria-label` do badge genérico por módulo (hoje fixo em `"nova(s) oferta(s)"` em `ModuleTabs.tsx`).
3. **Hidratação segura no frontend (evitar race condition no boot):**
   - Hoje `isModuleEnabled(undefined, id)` retorna `true` enquanto `panel.settings` ainda é `null` antes de `get_settings` resolver, o que dispara efeitos de boot (como `giveaways_fetch`) mesmo com módulos desativados.
   - Regra: hooks com rede, polling ou timers de módulos só devem iniciar após `panel.settings !== null` com o módulo confirmado como habilitado.
4. **Persistência unificada e local de configurações por módulo:**
   - Dados do usuário (ex.: lembretes, fusos salvos) ficam no SQLite (`%APPDATA%\com.panic.informdock\informdock.sqlite`) com inclusão no backup JSON; preferências duráveis ficam no `config.json`. Evitar `localStorage` do WebView2 (`%LOCALAPPDATA%`) para preferências que precisem sobreviver à limpeza de cache ou reinstalação.
   - Extrair o helper `isTauriRuntime()` (atualmente duplicado em `snapshot.repository.ts` e `giveaways.storage.ts`) para um utilitário compartilhado em `apps/desktop/src/shared/storage/` antes de criar novos repositórios.
   - Como `SettingsScreen` já tem 4 abas fixas (`Geral`, `Notas`, `Grátis`, `Módulos`), novas opções específicas de módulo devem ficar **inline** na própria tela do módulo (ou em seções dinâmicas visíveis apenas quando o módulo estiver ativo), evitando estourar a barra de abas de Ajustes.
5. **Layout duplo, acessibilidade e fallback fora do Tauri / CI:**
   - Todo módulo (itens 1–5) deve ser validado nos dois temas ([`base.css`](../apps/desktop/src/styles/base.css) e [`themes/glass.css`](../apps/desktop/src/styles/themes/glass.css)), modos verticais e horizontais (`top`/`bottom`, altura mínima `220 px`) e breakpoints compactos (`<= 380 px` / `<= 460 px`).
   - Garantir `inert` com painel fechado, `prefers-reduced-motion`, acessibilidade validada com `expectNoA11yViolations` (`vitest + axe`), fallback gracioso no modo navegador (`e2e/smoke.spec.ts`) e tolerância a ausência de hardware de áudio/GPU/sensores nos runners de CI.

---

## Próximos módulos

Os quatro módulos abaixo já aparecem como prévia não ativável em **Ajustes → Módulos** (`PLANNED_MODULES` em [`apps/desktop/src/features/modules/modules.registry.ts`](../apps/desktop/src/features/modules/modules.registry.ts)).

### 1. Lembretes & Prazos (`reminders`)

- **Escopo (MVP):**
  - **Lembretes com hora marcada** (ex.: _"reunião às 15h"_, _"pausa"_) com disparo automático no vencimento.
  - **Contagens regressivas por data** (ex.: _"renovação em 12 dias"_): exibição visual de dias restantes (e _"há X dias"_ após a data passar, até concluir/excluir), sem alarme à meia-noite.
  - Criação rápida com presets (`+15 min`, `+1 h`, `Hoje 18h`) e seletor de data/hora.
  - Ações no lembrete vencido: **Concluir**, **Dispensar** e **Soneca** (`+5 min`, `+15 min`, `+1 h`, `Amanhã`), além de contador de vencidos pendentes no badge da aba.
  - **Fora de escopo no MVP:** recorrência automática (diária/semanal/anual), parsing de linguagem natural e acoplamento direto com Notas/Marcadores.
- **Encaixe:** cobre o espaço entre **Notas** (tarefas sem data) e **Foco** (ciclos curtos), sem virar um calendário pesado.
- **Notas técnicas:**
  - **Banco de dados e backup JSON (`apps/desktop/src-tauri/src/db.rs`):**
    - Criar migração v4 (`SCHEMA_VERSION = 4`) com tabela `reminders` (`id`, `title`, `kind: "reminder" | "countdown"`, `due_at` em UTC ms para lembretes ou data civil `YYYY-MM-DD` para contagens regressivas, `status: "pending" | "triggered" | "completed"`, `snoozed_until`, `created_at`, `completed_at`).
    - Expor comandos dedicados (`reminders_load`, `reminders_save`) sob o mesmo `DB_LOCK` (padrão de `giveaways_claimed_*`).
    - Manter `BACKUP_VERSION = 1` em `BackupSnapshot` adicionando `#[serde(default)] pub reminders: Vec<StoredReminder>` para retrocompatibilidade com backups existentes; incluir limites defensivos em `sanitize_backup`, atualizar `validate_sqlite`, `inspect_database`, `StorageDiagnostics` e os resumos de [`DataSettings.tsx`](../apps/desktop/src/features/settings/sections/DataSettings.tsx).
    - Disparar evento de recarga (ex.: `informdock:reminders-changed`, seguindo `informdock:claims-changed` em [`useNotesData.ts`](../apps/desktop/src/features/notes/useNotesData.ts)) após importar ou restaurar backup para não sobrescrever dados restaurados.
  - **Agendador, abertura do painel e aviso sonoro:**
    - Preferir o agendador no **backend Rust** (evita throttling de timers do WebView2 recolhido), emitindo evento `reminders:due` e abrindo o painel.
    - **Armadilha de autoplay do Web Audio:** no **Foco**, o clique em _Iniciar_ desbloqueia o `AudioContext` em [`focus.sound.ts`](../apps/desktop/src/features/focus/focus.sound.ts). Em **Lembretes**, após iniciar o Windows com autostart sem clique prévio no WebView, o `AudioContext` pode ficar `suspended` e silenciar o aviso. Portanto, tocar o aviso sonoro via backend Rust/Win32 (ou extrair utilitário para `apps/desktop/src/shared/lib/sound.ts` somente com garantia de reprodução sem gesto prévio) e oferecer opção de silenciar.
    - **Foco e estado do painel:** abrir o painel fixado (`pinned: true`) sem interromper edição ativa em **Ajustes** (se o usuário estiver em Ajustes, apenas destacar o badge/notificação interna até retornar); definir se a abertura rouba foco do teclado ou abre sem roubar foco (`focus: false`).
    - **Atrasados e módulo desativado:** lembretes vencidos enquanto o PC esteve suspenso ou o app fechado entram como **Atrasados** com no máximo um aviso agrupado (sem tempestade de sons). Se o módulo `reminders` estiver desabilitado em **Ajustes → Módulos**, os disparos ficam suspensos sem apagar os dados (mesmo padrão de `focus` em [`App.tsx`](../apps/desktop/src/App.tsx)).

### 2. Monitor do Sistema (`system`)

- **Escopo (MVP):**
  - **Métricas obrigatórias:** uso de CPU (%), RAM usada/total, espaço usado/livre por volume (e atividade de disco quando disponível), taxa instantânea de rede (download/upload agregando interfaces ativas sem loopback) e lista dos **top 5 processos** consumindo mais recursos (com alternância de ordenação entre CPU e RAM).
  - **Métricas de melhor esforço (sem elevação):** utilização de GPU, VRAM e temperaturas (CPU/GPU) exibidas somente quando expostas sem privilégios de administrador; se indisponíveis no hardware/SO, ocultar o cartão ou exibir `—` sem erro.
  - **Encerrar processo:** ação rápida com confirmação **inline** na UI para encerrar processo travado da lista.
- **Encaixe:** substitui abrir o Gerenciador de Tarefas para checagens rápidas e funciona muito bem também no modo horizontal (`top`/`bottom`, organizando métricas e lista lado a lado).
- **Notas técnicas:**
  - **Regra rígida de segurança:** o InformDock roda como usuário comum (`currentUser`) — **nunca** exigir UAC/elevação nem driver de kernel (leituras WMI de temperatura de CPU que exigem admin ficam fora).
  - **Coleta e performance:** adicionar crate de telemetria (ex.: `sysinfo`) em [`apps/desktop/src-tauri/Cargo.toml`](../apps/desktop/src-tauri/Cargo.toml) com estado `Mutex<System>` gerenciado em `lib.rs` (mais extensões PDH/DXGI opcionais para GPU). O frontend faz polling (ex.: 1–2 s) **estritamente enquanto `panel.open && activeModule === "system"`**, pausando quando recolhido, em outra aba ou em Ajustes. Na primeira amostra de CPU/rede (que depende de delta `t1 - t0`), exibir breve estado de carregamento em vez de bloquear o IPC com `sleep` ou mostrar `0%` falso.
  - **Salvaguardas ao encerrar processos:**
    - Blocklist obrigatória no backend: proibir encerrar o próprio InformDock (`std::process::id()`), processos WebView2 filhos e processos críticos do Windows (`Idle`/PID 0, `System`/PID 4, `smss.exe`, `csrss.exe`, `wininit.exe`, `services.exe`, `lsass.exe`, `dwm.exe`).
    - Proteção contra reutilização de PID (TOCTOU): validar `(pid, process_name, start_time)` antes de encerrar.
    - Processos elevados (`ERROR_ACCESS_DENIED`): devolver erro amigável na UI sem tentar elevar privilégios.
    - **Confirmação inline (não diálogo modal nativo):** abrir o diálogo nativo `confirm_action` fora da janela faria o cursor sair do painel no modo hover e dispararia o recolhimento automático (`COLLAPSE_DELAY = 600 ms` em [`panel.rs`](../apps/desktop/src-tauri/src/panel.rs)). Usar confirmação inline como no `BulkBar` de Notas.

### 3. Mídia & Áudio (`media`)

- **Escopo (MVP):**
  - Exibe a mídia ativa no Windows (Spotify, YouTube, navegadores e outros players compatíveis via **GSMTC** — _Global System Media Transport Controls_ — do Windows): título, artista, app de origem, capa opcional e controles de anterior / play-pause / próxima.
  - Se houver múltiplas sessões GSMTC simultâneas, exibir `GetCurrentSession` por padrão com seletor discreto entre sessões ativas.
  - Controle de **volume master**, botão de **mudo** e **troca rápida do dispositivo de saída de áudio** entre dispositivos ativos (`eRender`, `DEVICE_STATE_ACTIVE`, excluindo microfones e dispositivos desconectados).
  - **Estados vazios:** sem mídia tocando, a seção de dispositivo de saída e volume permanece sempre utilizável; em máquinas sem dispositivo de áudio (ex.: VM ou CI), exibir estado vazio sem erro.
  - **Fora de escopo no MVP:** barra de _seek_ (suporte inconsistente entre navegadores) e mixer de volume por aplicativo (`ISimpleAudioVolume`).
- **Encaixe:** evita dar `Alt+Tab` só para pausar mídia ou alternar entre fone e caixa de som.
- **Notas técnicas:**
  - **WinRT / GSMTC no Rust:** [`Cargo.toml`](../apps/desktop/src-tauri/Cargo.toml) usa hoje apenas `windows-sys` (C ABI), que não expõe APIs WinRT. Será necessário adicionar a crate oficial `windows` (features WinRT/COM como `Media_Control`, `Storage_Streams`, `Win32_Media_Audio`, `Win32_System_Com`) e isolar as chamadas COM/WinRT em thread dedicada com `CoInitializeEx(COINIT_MULTITHREADED)` para não conflitar com a STA do WebView2.
  - **Limitação real do Core Audio (troca de saída padrão):** as APIs públicas documentadas (`IMMDeviceEnumerator`, `IAudioEndpointVolume`) listam dispositivos e controlam volume/mudo, mas **não oferecem método público para alterar o dispositivo padrão**. A troca programática no Windows requer a interface COM não documentada **`IPolicyConfig`** (`SetDefaultEndpoint`, alterando `eConsole` e `eMultimedia` — decidir em ADR prévio se também altera `eCommunications`), acompanhada de fallback amigável (ex.: erro claro + atalho para `ms-settings:sound`) caso falhe em alguma build do Windows.
  - **Capa do álbum e CSP:** a CSP em [`tauri.conf.json`](../apps/desktop/src-tauri/tauri.conf.json) já permite `img-src 'self' asset: http://asset.localhost data: blob:`, logo miniaturas do GSMTC convertidas com limite de bytes/dimensão funcionam sem relaxar a CSP.

### 4. Utilitários (`tools`)

- **Escopo (MVP):** caixa de ferramentas 100% offline (perfil Dev / Power User), sem anúncios nem chamadas de rede:
  - **Gerador de senha e UUID:** exclusivamente via CSPRNG (`crypto.getRandomValues` / `crypto.randomUUID`, nunca `Math.random`), com tamanho e conjuntos de caracteres configuráveis e UUID v4 (e opcionalmente v7).
  - **Formatador e validador de JSON:** formatar (2/4 espaços), minificar, indicar erro de sintaxe e limitar o tamanho de entrada (ex.: 1–5 MiB) para não travar a interface.
  - **Base64 e inspetor de JWT:** Base64 com suporte a UTF-8 (`TextEncoder`/`TextDecoder`, não `btoa`/`atob` puro) e Base64URL; inspetor JWT estritamente offline, exibindo aviso explícito de que **apenas decodifica header/payload e não valida assinatura**, com formatação de `exp`/`iat`/`nbf` em hora local/UTC.
  - **Seletor e conversor de cores (`HEX`, `RGB`, `HSL`):** seletor/sliders internos no painel (conta-gotas de tela `EyeDropper` opcional, sujeito a validação com janela `alwaysOnTop`/`transparent`).
  - **Conversor de timestamp Unix:** conversão bidirecional (timestamp ↔ data local/UTC/ISO), autodetecção de segundos (10 dígitos) vs milissegundos (13 dígitos) e botão _Agora_.
  - **Relógio mundial:** fusos de times/clientes usando `Intl.supportedValuesOf("timeZone")` offline.
- **Encaixe:** zero rede, resposta instantânea e alto reaproveitamento das primitivas visuais em [`apps/desktop/src/shared/ui/primitives/`](../apps/desktop/src/shared/ui/primitives/) (`SegmentedControl`, `OptionCard`, `SwitchRow`, `IconButton` — [ADR 0009](adr/0009-primitivas-e-secoes.md)).
- **Notas técnicas:**
  - **Navegação em 260–380 px e modo horizontal (`top`/`bottom`):** grade/lista compacta de entrada abrindo a ferramenta escolhida com botão _Voltar_ (ou seletor rápido no topo lembrando a última ferramenta aberta na sessão).
  - **Clipboard no modo hover (`focus: false`):** quando o painel abre pelo hover ([`panel.rs`](../apps/desktop/src-tauri/src/panel.rs)), o WebView2 pode não ter foco de teclado e `navigator.clipboard.writeText()` pode falhar com `NotAllowedError`. Prever comando IPC Rust de clipboard (ou `tauri-plugin-clipboard-manager` + permissão em [`apps/desktop/src-tauri/capabilities/default.json`](../apps/desktop/src-tauri/capabilities/default.json)) ou garantia segura de foco antes da cópia.
  - **Persistência do Relógio mundial:** salvar os fusos escolhidos pelo usuário (e seus rótulos opcionais, com limite máximo definido) no SQLite + backup JSON ou no `config.json` (evitando `localStorage`), para sobreviver à reinstalação com dados preservados.

---

## Sistema, instalação e preservação de configurações

### 5. Primeira instalação enxuta, tutorial inicial e preservação na desinstalação

- **Módulo padrão na primeira instalação e migração de `config.json`:**
  - Na primeira instalação (ausência de `%APPDATA%\com.panic.informdock\config.json` — ramo `ErrorKind::NotFound` em [`config.rs`](../apps/desktop/src-tauri/src/config.rs)), inicializar com `Config::first_install()`: apenas **Notas** habilitado (`notes: true`, demais módulos `false`) e `onboarding_completed: false`.
  - **Regra obrigatória de compatibilidade com upgrades e configs legados:** **não** alterar `Modules::default()` cegamente para `false` — separar `Config::first_install()` da desserialização de arquivos já existentes:
    - Em `config.json` já existente sem `onboarding_completed`, desserializar como `true` (`#[serde(default = "default_true")]`) para **não** exibir o tutorial a usuários antigos.
    - Para `notes`, `giveaways` e `focus`, manter retrocompatibilidade em configs legados sem a chave `modules`; novos módulos futuros (`reminders`, `system`, `media`, `tools`) entram como `default_false` (_opt-in_) para não poluir painéis já configurados.
    - Em `config.json` corrompido (`config.invalid-*.json`), se `informdock.sqlite` já estiver inicializado (`initialized = '1'`), restaurar defaults sem forçar o tutorial novamente.
  - Expor `onboarding_completed` em `Settings` ([`settings.rs`](../apps/desktop/src-tauri/src/settings.rs), [`settings.schema.ts`](../apps/desktop/src/features/settings/settings.schema.ts), [`settings.types.ts`](../apps/desktop/src/features/settings/settings.types.ts)) e comando IPC `set_onboarding_completed` ([`commands.rs`](../apps/desktop/src-tauri/src/commands.rs), [`settings.api.ts`](../apps/desktop/src/features/settings/settings.api.ts), [`usePanel.ts`](../apps/desktop/src/features/panel/usePanel.ts)).
  - Registrar ADR emendando o [ADR 0005](adr/0005-modulos-ativaveis.md) e o [ADR 0007](adr/0007-ofertas-gratis.md) e atualizar [`docs/GUIDE.md`](GUIDE.md).
- **Tutorial inicial (onboarding):**
  - Na primeira execução (`onboarding_completed == false`), abrir o painel automaticamente **fixado** (`pinned: true`) em vez de deixá-lo recolhido na tira lateral `6×96 px`, para o usuário encontrar o app imediatamente após instalar.
  - Apresentar um guia curto (1–3 passos) em diálogo/cartão acessível (`role="dialog"`, focus trap no padrão de [`MarkerPicker.tsx`](../apps/desktop/src/features/notes/components/MarkerPicker.tsx), `Esc` capturado sem recolher o painel como em [`MarkerSettings.tsx`](../apps/desktop/src/features/settings/sections/MarkerSettings.tsx)) ensinando: (1) como abrir/recolher pela alça na borda ou `Ctrl+Space` e (2) como ativar mais módulos pelo botão **+** ou **Ajustes → Módulos**, com atalho direto para **Ajustes → Módulos** e botão _Pular/Concluir_.
  - Convive com as 3 notas de exemplo (`notes.seed.ts`) criadas no primeiro snapshot; se o usuário fechar o app sem concluir ou pular, `onboarding_completed` permanece `false` e o guia volta na próxima abertura. Opcionalmente oferecer botão _Rever tutorial_ em **Ajustes → Geral**.
- **Desinstalação e reinstalação com preservação de dados e configurações:**
  - **Estado atual no código:** [`apps/desktop/src-tauri/nsis/installer.nsi`](../apps/desktop/src-tauri/nsis/installer.nsi) já inclui `pages\uninstall-confirm.nsh` (embutido do bundler Tauri) com `$DeleteAppDataCheckboxState` desmarcado por padrão (`0`), preservando dados quando não marcado e durante `/UPDATE`. Porém, o desinstalador ainda usa a UI clássica MUI2 sem idioma `PortugueseBR` configurado em [`tauri.conf.json`](../apps/desktop/src-tauri/tauri.conf.json) nem texto claro em pt-BR detalhando o que será mantido ou apagado.
  - **O que implementar no NSIS:** configurar idioma `PortugueseBR` e/ou página de confirmação customizada em pt-BR (no mesmo padrão visual escuro do instalador) com polaridade inequívoca — checkbox **desmarcado por padrão**:
    - `[ ] Apagar também dados e configurações salvos (notas, marcadores e preferências)` — deixando claro no subtítulo que, se desmarcado, tudo permanece salvo para futuras reinstalações.
  - **Regras obrigatórias para updater e modos não interativos:** execuções com `/UPDATE`, `/P` (passivo) ou `/S` (silencioso) **nunca** podem apagar dados nem aguardar interação; manter suporte à flag explícita `/DELETEAPPDATA`.
  - **Inventário completo de diretórios e Registro:**
    - `%APPDATA%\com.panic.informdock\`: `config.json`, `informdock.sqlite` e backups SQLite (`informdock.backup-*`, `pre-import-*`, `before-restore-*`).
    - `%LOCALAPPDATA%\com.panic.informdock\`: logs diários (`logs/`) e perfil/cache WebView2 (`EBWebView`, onde hoje também vivem `notes.prefs`, `giveaways.prefs` e `giveaways.seen` via `localStorage`). Migrar `notes.prefs` e `giveaways.prefs` para `config.json` (ou preservar ambos os diretórios quando o usuário optar por manter dados) para garantir restauração completa de todas as preferências.
    - **Autostart (`HKCU\Software\Microsoft\Windows\CurrentVersion\Run` → `InformDock`):** continua sendo removido em toda desinstalação normal (`$UpdateMode <> 1`) para não deixar entrada órfã no Windows. Como [`settings.rs`](../apps/desktop/src-tauri/src/settings.rs) lê esse estado direto do Registro, documentar explicitamente que **Iniciar com o Windows** retorna desativado após reinstalar (ou persistir a intenção no `config.json` se desejado).
  - **Alinhamento do instalador `.msi` (WiX):** [`tauri.conf.json`](../apps/desktop/src-tauri/tauri.conf.json) usa `"targets": "all"`, gerando tanto NSIS (`*-setup.exe`) quanto MSI (`.msi`). O MSI não usa `installer.nsi` (preserva `%APPDATA%` sem oferecer checkbox de remoção e não limpa `HKCU\...\Run`). Antes de fechar este item, decidir explicitamente entre restringir `targets` para `["nsis"]` ou alinhar/documentar o comportamento do MSI em [`README.md`](../README.md) e [`docs/RELEASE.md`](RELEASE.md).

---

## Descartados / Fora de escopo

- **Clima (`weather`):** já removido de `PLANNED_MODULES` e dos ícones da interface. Previsões meteorológicas são instáveis e divergem com frequência entre aplicativos e fontes de dados, comprometendo a confiabilidade esperada de um utilitário de borda.
- **Contas de usuário e sincronização em nuvem:** fora de escopo — o InformDock segue o modelo _local-first_ com backup JSON manual ([ADR 0001](adr/0001-local-first-storage.md)).
- **Suporte nativo a macOS/Linux neste ciclo:** a casca desktop atual é específica para Windows (Win32/WinRT/NSIS); eventual expansão multiplataforma segue a estratégia do [ADR 0008](adr/0008-multiplataforma.md).
