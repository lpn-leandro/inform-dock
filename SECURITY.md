# Segurança

## Modelo

O InformDock é um app local-first: notas, marcadores e configurações ficam na máquina do
usuário, sem conta nem servidor próprio. O aplicativo faz apenas requisições de rede
opcionais e específicas:

- **Ofertas grátis** (`giveaways_fetch`): consulta APIs públicas da Epic Games Store e do
  GamerPower quando o módulo está habilitado.
- **Atualizações** (`check_update` / `install_update`): consulta e baixa releases assinadas
  do repositório GitHub configurado (`plugins.updater.pubkey`), usando `tauri-plugin-updater`.

Não há coleta de telemetria nem envio das suas notas ou configurações para terceiros.

## Superfície

- WebView com CSP restritiva: apenas recursos locais e IPC do Tauri.
- Comandos IPC expostos em `apps/desktop/src-tauri/src/commands.rs`. Qualquer comando novo aumenta a
  superfície e deve validar entradas.
- `storage_save` reescreve o snapshot em transação; não há execução de SQL vindo do
  frontend.
- Links externos de ofertas são abertos apenas via comando `open_external`, que valida
  estritamente esquemas `http`/`https` antes de delegar ao sistema operacional.

## Dados

- `%APPDATA%\com.panic.informdock\config.json`
- `%APPDATA%\com.panic.informdock\informdock.sqlite`
- `%LOCALAPPDATA%\com.panic.informdock\logs` (logs rotativos)

Recomenda-se backup desses arquivos antes de reinstalar ou limpar o perfil do Windows.

## Reportar vulnerabilidades

Envie um e-mail para o mantenedor com passos de reprodução e impacto. Evite abrir issue
pública antes da correção. Não há SLA formal; o retorno costuma ocorrer em alguns dias.
