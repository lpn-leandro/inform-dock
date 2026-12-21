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
- Instância única: abrir o app de novo alterna o painel existente.
- Migrações versionadas do SQLite (`PRAGMA user_version`) com backup automático antes de
  evoluir o schema.
- Exportação e importação de backup JSON em **Ajustes → Geral → Dados**.
- Backup automático `informdock.pre-import-*` antes de importar, exportação atômica e
  limites de 16 MiB / 10.000 notas / 1.000 marcadores.
- Retenção dos 10 backups SQLite e dos 14 arquivos de log mais recentes.
- Recuperação visível: diagnóstico de integridade, abertura da pasta de dados e
  restauração do backup SQLite válido mais recente.
- Acessibilidade: `inert` no painel fechado, focus trap no seletor de marcadores,
  `prefers-reduced-motion` e ajustes responsivos para telas pequenas.
- Módulos ativáveis em **Ajustes → Módulos**, persistidos em `config.json`; módulo de
  notas pode ser desligado sem apagar dados e o botão **+** na navegação abre
  a configuração de módulos.
- Atualizações em **Ajustes → Geral → Atualizações**: em desenvolvimento o botão
  recompila e reinicia; na versão instalada consulta as releases do GitHub, baixa e
  instala a versão assinada, com progresso e reinício.
- Chave pública do updater, artefatos assinados (`npm run release`) e documentação de
  TDD em `CONTRIBUTING.md`.
- Módulo **Grátis**: ofertas de jogos e chaves resgatáveis na Steam, Epic, GOG, Ubisoft e
  itch.io, com prazo, link direto, marcação de resgatado e filtros. Fonte dupla (Epic +
  GamerPower), sem depender de login nas lojas.
- Aba **Grátis** com filtro por loja, contador de ofertas novas desde a última visita e
  estado de resgatado persistido em SQLite, incluído no backup JSON (com fallback
  `localStorage` no navegador).
- Módulo **Foco**: timer Pomodoro de 25 minutos com pausa de 5, iniciar/pausar, reiniciar,
  pular de fase e contador de sessões concluídas.
- Ícone na **bandeja do sistema** com abrir/fechar, atalho para Ajustes e Sair.
- Largura do painel personalizável também nas laterais, com alça de redimensionamento e
  novo campo `thickness` no `config.json`.
- Atalho global configurável (`Ctrl+Space`, `Ctrl+Shift+Space`, `Ctrl+Alt+Space` ou
  desativado). Falha ao registrar não impede mais o app de abrir.
- Qualidade contínua: smoke E2E com Playwright da UI real, verificações de acessibilidade
  com axe nas telas principais e Dependabot para npm, Cargo e GitHub Actions.
- Comando `open_external` para abrir links de resgate no navegador padrão.
- `ErrorBoundary` na interface e logs estruturados no Rust.
- Documentação de arquitetura, ADRs, contribuição, segurança e release.
- CI no GitHub Actions para frontend e testes Rust, incluindo `cargo fmt` e `clippy`.
- Testes de `useNotesData`, `usePanel`, `SettingsScreen` e do repositório de snapshot.

### Alterado

- `App.tsx` dividido em features (`notes`, `markers`, `panel`, `settings`).
- Repositório reorganizado como monorepo npm: o app vive em `apps/desktop` e `packages/`
  fica reservado para código compartilhado.
- `App.css` dividido em tokens, base, fontes e tema de vidro.
- Backend Rust dividido em módulos (`commands`, `panel`, `platform`, `settings`,
  `config`, `db`, `error`, `updates`, `giveaways`).
- `config.json` agora é gravado de forma atômica; arquivos inválidos são preservados
  como backup.
- Leitura/gravação do SQLite roda fora da thread da interface (`spawn_blocking`) e com
  `busy_timeout`.
- Metadados Rust atualizados (autor padrão) e o reexport legado `src/types.ts` removido.
- Ajustes divididos em seções coesas (`features/settings/sections`) e primitivas visuais
  compartilhadas (`shared/ui/primitives`), com comportamento e visual preservados.

### Corrigido

- Ajustes no tema de vidro: cartões de tema/monitor, metadados de atualização, ações de
  dados e recuperação, e módulos planejados agora seguem o padrão de cartões e botões
  arredondados.

### Removido

- Plugin `tauri-plugin-opener`, que estava instalado mas não era usado.
- CSP desativada (`csp: null`).
- Placeholder **Em breve** na navegação de módulos, substituído pelo módulo **Foco**.

## [0.1.0] — 2026-12-10

- Primeira versão funcional: painel por hover, atalho `Ctrl+Space`, quatro bordas,
  multi-monitor, temas editorial e vidro, opacidade, autostart, notas, marcadores e
  ações em massa.
