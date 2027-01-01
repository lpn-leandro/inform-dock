# Arquitetura

O InformDock é um app Tauri v2 com frontend React/TypeScript e backend Rust. O objetivo é
manter um painel de produtividade rápido e local-first (notas, marcadores e preferências
ficam na máquina do usuário, com rede opcional apenas para ofertas grátis e atualizações).

## Monorepo

O repositório usa npm workspaces:

- `apps/desktop`: o app atual (frontend + `src-tauri`).
- `packages/`: reservado para código compartilhado quando existir outro app. Nada em
  `packages` deve importar de `apps/desktop`.
- Raiz: scripts de orquestração, Biome, CI e documentação.

```json
{
  "workspaces": ["apps/*", "packages/*"]
}
```

Os comandos da raiz (`npm run dev`, `npm run check`, `npm run tauri build`) delegam para
`@informdock/desktop`, então o fluxo de desenvolvimento continua igual.

## Visão geral

```
┌──────────────────────────────┐
│ WebView (React + TypeScript) │
│  features/notes              │
│  features/markers            │
│  features/giveaways          │
│  features/focus              │
│  features/modules            │
│  features/panel              │
│  features/settings           │
│  features/updates            │
│  shared/ (storage, ui, lib)  │
└──────────────┬───────────────┘
               │ IPC (invoke/listen)
┌──────────────▼───────────────┐
│ Rust (Tauri)                 │
│  commands.rs  → API exposta  │
│  panel.rs     → janela/hover │
│  platform.rs  → Win32        │
│  settings.rs  → snapshot     │
│  config.rs    → config.json  │
│  updates.rs   → updater/dev  │
│  giveaways.rs → ofertas      │
│  db.rs        → SQLite       │
└──────────────────────────────┘
```

## Frontend

- `apps/desktop/src/features/focus`: timer Pomodoro com ciclos configuráveis (`15/3`, `25/5`,
  `50/10`, `90/20`), aviso sonoro (`focus.sound`), contador de sessões e abertura automática do
  painel ao concluir cada fase (`useFocusTimer`, `focus.logic`, `FocusScreen`).
- `apps/desktop/src/features/giveaways`: ofertas gratuitas agregadas da Epic e do GamerPower,
  filtro de resgatados e abertura do link no navegador (`useGiveaways`, `giveaways.api`,
  `giveaways.logic`, `giveaways.storage`).
- `apps/desktop/src/features/notes`: domínio das notas (`notes.types`, `notes.logic`, `notes.schema`,
  `useNotesData`) e componentes da tela principal.
- `apps/desktop/src/features/markers`: tipo, schema e regras de marcadores.
- `apps/desktop/src/features/modules`: registro dos módulos de topo, estado habilitado/desabilitado
  e tela exibida quando nenhum módulo está ativo.
- `apps/desktop/src/features/panel`: estado da janela (`usePanel`), gestos de redimensionar/mover
  (`PanelGrips`).
- `apps/desktop/src/features/settings`: contrato IPC tipado (`settings.api`), schema, tela de
  ajustes e seções coesas em `sections/` (posição, tema, marcadores, sistema, atualizações,
  dados e módulos).
- `apps/desktop/src/features/updates`: verificação/instalação de atualizações, progresso do
  download e recompilação local em desenvolvimento (`useUpdates`, `updates.api`, `updates.logic`).
- `apps/desktop/src/shared/storage`: repositório de snapshot, com SQLite no desktop e `localStorage`
  como fallback (dev web e ambiente restrito).
- `apps/desktop/src/shared/ui`: ícones, `ErrorBoundary` e as primitivas visuais em
  `primitives/` (`SegmentedControl`, `OptionCard`, `SwitchRow`, `IconButton`).
- `apps/desktop/src/styles`: fontes, tokens, base (`editorial`) e o tema de vidro (`themes/glass.css`).
  `apps/desktop/src/App.css` apenas importa as camadas. **Regra de layout:** toda implementação ou
  correção que altere layout, espaçamento ou componentes visuais deve ser verificada e ajustada nos
  **dois temas** (`editorial` e `glass`), incluindo os modos horizontais (`top`/`bottom`).

### Módulos

Os módulos são registrados em `features/modules/modules.registry.ts` e persistidos em
`config.json` (`modules.notes`, `modules.giveaways` e `modules.focus`). O backend valida o id
antes de gravar, então novas entradas exigem registro explícito nos dois lados. Desativar um
módulo não remove dados: a tela principal mostra um estado vazio com acesso a
**Ajustes → Módulos**, e o botão **+** na navegação abre essa mesma seção.

### Ofertas grátis

O comando `giveaways_fetch` consulta duas fontes em paralelo lógico e mescla o resultado:

- Epic: `freeGamesPromotions`, mantendo só promoções gratuitas válidas agora (as futuras e as
  pagas ficam de fora).
- GamerPower: giveaways com `status=active`, filtrados para PC e lojas conhecidas.

As ofertas vencidas são descartadas comparando a data atual em UTC com `ends_at`. Títulos
normalizados evitam duplicatas entre as fontes, com prioridade para o link oficial da Epic.
Os ids resgatados são persistidos no SQLite (`giveaways_claimed_load` / `giveaways_claimed_save`,
entrando no backup JSON) com fallback em `localStorage` para o modo navegador.

### Atualizações

O ambiente é decidido em tempo de compilação (`cfg!(debug_assertions)`) e exposto em
`Settings.update_mode`:

- `dev`: o comando `dev_rebuild` inicia `scripts/dev-rebuild.ps1`, que espera o app fechar,
  roda `npm run tauri build` e abre o build de release. O log fica em
  `%LOCALAPPDATA%\com.panic.informdock\logs\dev-build.log`.
- `release`: `check_update` e `install_update` usam `tauri-plugin-updater` com o endpoint
  `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`. O repositório
  vem de `config.json` (`updates.repo`) e a chave pública fica em
  `plugins.updater.pubkey`. O progresso é emitido em `update://progress`.

Os artefatos assinados são gerados por `npm run release`, que ativa
`bundle.createUpdaterArtifacts` via `tauri.updater.conf.json` e usa a chave privada em
`%USERPROFILE%\.tauri\informdock.key` (nunca versionada).

### Fluxo de dados das notas

1. `useNotesData` carrega o snapshot uma vez (`storage_load` ou `localStorage`).
2. Se o banco ainda não foi inicializado, dados legados de `localStorage` são migrados
   na primeira gravação.
3. Toda alteração atualiza o estado React e, após 250 ms, grava o snapshot completo.
4. Registros inválidos são descartados por schema (zod) sem derrubar a lista inteira.
5. **Ajustes → Geral → Dados** exporta/importa um backup JSON pelo diálogo nativo. A
   importação valida tamanho, contagem e registros, cria um backup SQLite
   `informdock.pre-import-<timestamp>.sqlite` e substitui o snapshot em uma transação.
6. Se o carregamento do SQLite falhar, o repositório devolve `degraded: true` com o erro;
   a UI mostra **Recuperar dados** e mantém o fallback `localStorage` ativo.

### Persistência

- Desktop: `%APPDATA%\com.panic.informdock\informdock.sqlite`.
- Schema versionado com `PRAGMA user_version`; migrações rodam em ordem e copiam o banco
  para `informdock.backup-v<versão>-<timestamp>.sqlite` antes de evoluir.
- Leitura e gravação usam `spawn_blocking` e `busy_timeout` para não travar a interface.
- Exportação JSON atômica (temporário + rename) e importação limitada a 16 MiB,
  10.000 notas e 1.000 marcadores.
- Retenção: 10 backups SQLite (`informdock.backup-*`, `pre-import-*`, `before-restore-*`)
  e 14 arquivos de log diários.
- Recuperação: diagnóstico de integridade, restauração do backup SQLite válido mais
  recente (com `informdock.before-restore-<timestamp>.sqlite`) e abertura da pasta de dados.
- Desenvolvimento web/navegador: `localStorage` (`informdock.tasks.v1`,
  `informdock.markers.v1`, `informdock.storage.initialized.v1`).
- Configurações da janela: `%APPDATA%\com.panic.informdock\config.json`, com escrita
  atômica (arquivo temporário + rename).

## Backend Rust

- `commands.rs`: única camada exposta ao frontend via `invoke`, incluindo backup,
  importação, diagnóstico, restauração e confirmação nativa.
- `panel.rs`: estado do painel, hover, atalho global, animação de fechamento e polling.
- `platform.rs`: cursor, monitores, área útil e posicionamento (Win32 + APIs Tauri).
- `settings.rs`: monta o snapshot de configurações lido pela UI.
- `config.rs`: modelo versionável do `config.json`, valores padrão, módulos e escrita atômica.
- `db.rs`: schema versionado do SQLite, migrações com backup, escrita atômica de
  exportações, limites de importação, retenção, saneamento e diagnóstico/restauração.
- `error.rs`: erro tipado (`thiserror`) serializável para o frontend.

O app usa `tauri-plugin-single-instance`: abrir o executável de novo alterna o painel da
instância existente e encerra o segundo processo.

## Decisões e documentos relacionados

- [Guia técnico e configuração](docs/GUIDE.md)
- [Próximas implementações (Roadmap)](docs/ROADMAP.md)
- [Qualidade de código e débitos técnicos](docs/QUALITY.md)
- [ADR 0001 — Armazenamento local-first](docs/adr/0001-local-first-storage.md)
- [ADR 0002 — Frontend por features](docs/adr/0002-feature-sliced-frontend.md)
- [ADR 0003 — Janela única com hover e atalho](docs/adr/0003-single-window-panel.md)
- [ADR 0004 — Instância única, migrações e backup](docs/adr/0004-single-instance-and-backup.md)
- [ADR 0005 — Módulos ativáveis](docs/adr/0005-modulos-ativaveis.md)
- [ADR 0006 — Atualizações](docs/adr/0006-atualizacoes.md)
- [ADR 0007 — Ofertas grátis](docs/adr/0007-ofertas-gratis.md)
- [ADR 0008 — Núcleo compartilhado e cascas por plataforma](docs/adr/0008-multiplataforma.md)
- [ADR 0009 — Primitivas de UI e seções coesas](docs/adr/0009-primitivas-e-secoes.md)

## Acessibilidade

- O painel fechado usa `inert` além de `aria-hidden`, removendo o conteúdo do tab order.
- O seletor de marcadores tem `role="dialog"`, focus trap com Tab/Shift+Tab e restaura o
  foco ao elemento de origem ao fechar.
- `prefers-reduced-motion` desliga as animações de respiração e as transições do painel.
- Há ajustes responsivos para janelas estreitas (até 380 px) e baixas (até 460 px).

## Limites conhecidos

- Assinatura dos instaladores e updater automático ainda não estão configurados
  (ver `docs/RELEASE.md`).
- O `Ctrl+Space` pode conflitar com PowerToys/IME em algumas máquinas.
