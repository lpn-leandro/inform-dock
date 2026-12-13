# ADR 0006 - Atualizações em desenvolvimento e na versão instalada

- Status: aceito
- Data: 2026-12-13

## Contexto

O app é distribuído como instalador Windows e não tinha como avisar ou aplicar versões
novas. Ao mesmo tempo, durante o desenvolvimento o binário em execução é o de `debug`, e
recompilar manualmente exige parar o app, rodar o build e abrir o resultado.

## Decisão

- Detectar o ambiente em tempo de compilação (`cfg!(debug_assertions)`) e expor
  `update_mode` em `Settings`.
- Em `dev`, o botão **Recompilar e reiniciar** chama `dev_rebuild`, que inicia
  `scripts/dev-rebuild.ps1`. O script espera o app fechar, roda `npm run tauri build`,
  registra o log em `%LOCALAPPDATA%\com.panic.infodesk\logs\dev-build.log` e abre o
  build de release. Em caso de falha, mostra o log e reabre `npm run tauri dev`.
- Na versão instalada, o botão **Verificar atualizações** usa
  `tauri-plugin-updater` com o endpoint
  `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`.
- O repositório é `updates.repo` em `config.json` e pode ser alterado em
  **Ajustes → Geral → Atualizações**. Vazio significa "sem canal configurado".
- A chave pública do updater fica em `tauri.conf.json`; a privada fica em
  `%USERPROFILE%\.tauri\info-desk.key`, fora do repositório.
- Artefatos assinados são gerados por `npm run release`, que usa
  `tauri.updater.conf.json` para ativar `bundle.createUpdaterArtifacts`. O build normal
  (`npm run tauri build`) continua funcionando sem a chave.

## Consequências

- O mesmo botão tem comportamento coerente com o ambiente, sem "atualizar" um build de
  desenvolvimento com uma release remota.
- A versão instalada só instala pacotes assinados e mais novos.
- Publicar uma release exige subir a versão, rodar `npm run release`, anexar os artefatos
  e publicar `latest.json`.
- A perda da chave privada impede atualizações futuras; o backup da chave é obrigatório.
