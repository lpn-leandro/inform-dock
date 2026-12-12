# ADR 0002 — Frontend organizado por features

- Status: aceito
- Data: 2026-12-11

## Contexto

`App.tsx` concentrava mais de 1.400 linhas, com estado de notas, marcadores, janela,
ajustes e atalhos no mesmo componente.

## Decisão

Separar por domínio em `apps/desktop/src/features` (`notes`, `markers`, `panel`,
`settings`) e por responsabilidade em `apps/desktop/src/shared` (armazenamento, UI,
utilitários). Regras puras ficam em
`*.logic.ts` e são testadas com Vitest; schemas ficam em `*.schema.ts`.

## Consequências

- Componentes de tela ficam focados em layout e interação.
- Regras de filtro, ordenação, estatísticas e validação podem ser testadas sem DOM.
- O CSS continua global, dividido em tokens/base/tema para evitar regressão visual.
