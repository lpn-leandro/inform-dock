# ADR 0004 - Instância única, migrações e backup

- Status: aceito
- Data: 2026-12-12

## Contexto

Abrir o app duas vezes criava dois processos disputando o mesmo atalho global, o painel e
o banco. O schema SQLite era criado com `CREATE TABLE IF NOT EXISTS`, sem versão nem
caminho de evolução, e não havia uma forma de exportar ou restaurar os dados pelo app.

## Decisão

- Usar `tauri-plugin-single-instance` como primeiro plugin. A segunda instância apenas
  alterna o painel da instância já existente e encerra.
- Versionar o schema com `PRAGMA user_version` e aplicar migrações em ordem. Antes de
  migrar um banco existente, copiar o arquivo para
  `info-desk.backup-v<versão>-<timestamp>.sqlite`.
- Executar leitura/gravação do SQLite fora da thread da interface, com
  `spawn_blocking` e `busy_timeout`.
- Oferecer **Exportar** e **Importar** backup em JSON nos ajustes, usando os diálogos
  nativos. A importação é transacional, valida ids/títulos e limpa referências a
  marcadores inexistentes.
- Exportar no formato versionado `{ "version": 1, "notes": [...], "markers": [...] }`.

## Consequências

- Duas aberturas acidentais não duplicam o painel nem o atalho.
- O schema pode evoluir sem perder dados, e há uma cópia automática antes de cada
  migração.
- O usuário consegue levar os dados para outro computador ou restaurá-los sem editar o
  SQLite manualmente.
- O backup JSON é um retrato completo; importar substitui os dados atuais (com
  confirmação na interface).
