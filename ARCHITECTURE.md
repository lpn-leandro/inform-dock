# Arquitetura

O Info Desk é um app Tauri v2 com frontend React/TypeScript e backend Rust. O objetivo é
manter um painel de notas rápido, local-first e sem dependência de rede.

## Visão geral

```
┌──────────────────────────────┐
│ WebView (React + TypeScript) │
│  features/notes              │
│  features/markers            │
│  features/panel              │
│  features/settings           │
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
│  db.rs        → SQLite       │
└──────────────────────────────┘
```

## Frontend

- `src/features/notes`: domínio das notas (`notes.types`, `notes.logic`, `notes.schema`,
  `useNotesData`) e componentes da tela principal.
- `src/features/markers`: tipo, schema e regras de marcadores.
- `src/features/panel`: estado da janela (`usePanel`), gestos de redimensionar/mover
  (`PanelGrips`).
- `src/features/settings`: contrato IPC tipado (`settings.api`), schema e tela de ajustes.
- `src/shared/storage`: repositório de snapshot, com SQLite no desktop e `localStorage`
  como fallback (dev web e ambiente restrito).
- `src/shared/ui`: ícones e `ErrorBoundary`.
- `src/styles`: fontes, tokens, base e o tema de vidro. `src/App.css` apenas importa as
  camadas.

### Fluxo de dados das notas

1. `useNotesData` carrega o snapshot uma vez (`storage_load` ou `localStorage`).
2. Se o banco ainda não foi inicializado, dados legados de `localStorage` são migrados
   na primeira gravação.
3. Toda alteração atualiza o estado React e, após 250 ms, grava o snapshot completo.
4. Registros inválidos são descartados por schema (zod) sem derrubar a lista inteira.

### Persistência

- Desktop: `%APPDATA%\com.panic.infodesk\info-desk.sqlite`.
- Desenvolvimento web/navegador: `localStorage` (`infodesk.tasks.v1`,
  `infodesk.markers.v1`, `infodesk.storage.initialized.v1`).
- Configurações da janela: `%APPDATA%\com.panic.infodesk\config.json`, com escrita
  atômica (arquivo temporário + rename).

## Backend Rust

- `commands.rs`: única camada exposta ao frontend via `invoke`.
- `panel.rs`: estado do painel, hover, atalho global, animação de fechamento e polling.
- `platform.rs`: cursor, monitores, área útil e posicionamento (Win32 + APIs Tauri).
- `settings.rs`: monta o snapshot de configurações lido pela UI.
- `config.rs`: modelo versionável do `config.json`, valores padrão e escrita atômica.
- `db.rs`: schema SQLite, leitura e gravação transacional do snapshot.
- `error.rs`: erro tipado (`thiserror`) serializável para o frontend.

## Decisões

- [ADR 0001 — Armazenamento local-first](adr/0001-local-first-storage.md)
- [ADR 0002 — Frontend por features](adr/0002-feature-sliced-frontend.md)
- [ADR 0003 — Janela única com hover e atalho](adr/0003-single-window-panel.md)

## Limites conhecidos

- Assinatura dos instaladores e updater automático ainda não estão configurados
  (ver `docs/RELEASE.md`).
- O `Ctrl+Space` pode conflitar com PowerToys/IME em algumas máquinas.
- A fonte ABC Diatype Plus é comercial e precisa de licença própria para distribuição.
