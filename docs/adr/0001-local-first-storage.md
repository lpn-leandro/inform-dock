# ADR 0001 — Armazenamento local-first com SQLite e fallback

- Status: aceito
- Data: 2026-12-11

## Contexto

As notas viviam apenas em `localStorage` do WebView2. Limpar o cache ou reinstalar o app
podia apagar tudo, e não havia migração nem validação dos dados.

## Decisão

- Persistir notas e marcadores em SQLite no desktop, em transação que substitui o
  snapshot completo.
- Manter `localStorage` como fallback para desenvolvimento web e ambientes onde o comando
  IPC falhe.
- Migrar automaticamente dados legados na primeira gravação bem-sucedida.
- Validar tudo com zod antes de renderizar; registros inválidos são descartados e
  contabilizados em log.

## Consequências

- Dados sobrevivem à limpeza de cache do WebView.
- O formato do frontend continua simples (um snapshot), sem sincronização parcial.
- Um snapshot muito grande é reescrito por inteiro; aceitável no volume atual (centenas
  de notas).
