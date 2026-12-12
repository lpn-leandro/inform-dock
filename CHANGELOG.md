# Changelog

Todas as mudanças relevantes deste projeto são documentadas aqui.
O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Não lançado]

### Adicionado

- Arquivamento de notas: filtro próprio, ação individual e em massa, exclusão das
  estatísticas de progresso.
- Tooling de qualidade: Biome, Vitest, Testing Library, cobertura e zod.
- Camada de domínio com schemas validados e migração de dados legados.
- Persistência em SQLite com fallback para `localStorage`.
- `ErrorBoundary` na interface e logs estruturados no Rust.
- Documentação de arquitetura, ADRs, contribuição, segurança e release.
- CI no GitHub Actions para frontend e testes Rust.

### Alterado

- `App.tsx` dividido em features (`notes`, `markers`, `panel`, `settings`).
- Repositório reorganizado como monorepo npm: o app vive em `apps/desktop` e `packages/`
  fica reservado para código compartilhado.
- `App.css` dividido em tokens, base, fontes e tema de vidro.
- Backend Rust dividido em módulos (`commands`, `panel`, `platform`, `settings`,
  `config`, `db`, `error`).
- `config.json` agora é gravado de forma atômica; arquivos inválidos são preservados
  como backup.

### Removido

- Plugin `tauri-plugin-opener`, que estava instalado mas não era usado.
- CSP desativada (`csp: null`).

## [0.1.0] — 2026-12-10

- Primeira versão funcional: painel por hover, atalho `Ctrl+Space`, quatro bordas,
  multi-monitor, temas editorial e vidro, opacidade, autostart, notas, marcadores e
  ações em massa.
