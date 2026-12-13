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
- Gravar a exportação em arquivo temporário e renomear no fim; antes de importar, copiar o
  banco para `info-desk.pre-import-<timestamp>.sqlite`.
- Limitar a importação a 16 MiB, 10.000 notas e 1.000 marcadores.
- Manter os 10 backups SQLite mais recentes e os 14 logs diários mais recentes.
- Expor diagnóstico de integridade, abertura da pasta de dados e restauração do backup
  SQLite válido mais recente. A restauração cria `info-desk.before-restore-<timestamp>.sqlite`.
- Quando o SQLite falha ao carregar, retornar `degraded: true` e manter o fallback
  `localStorage`, com um caminho visível de recuperação na interface.

## Consequências

- Duas aberturas acidentais não duplicam o painel nem o atalho.
- O schema pode evoluir sem perder dados, e há uma cópia automática antes de cada
  migração.
- O usuário consegue levar os dados para outro computador ou restaurá-los sem editar o
  SQLite manualmente.
- O backup JSON é um retrato completo; importar substitui os dados atuais, mas sempre
  deixa uma cópia do banco anterior.
- Arquivos de backup e log não crescem indefinidamente.
- Um banco corrompido deixa de ser um beco sem saída: a interface orienta o diagnóstico e
  a restauração.
