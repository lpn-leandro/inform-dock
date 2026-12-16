# Segurança

## Modelo

O InformDock é um app local-first: não faz requisições de rede, não coleta telemetria e
não envia dados para servidores. Notas e configurações ficam na máquina do usuário.

## Superfície

- WebView com CSP restritiva: apenas recursos locais e IPC do Tauri.
- Comandos IPC expostos em `apps/desktop/src-tauri/src/commands.rs`. Qualquer comando novo aumenta a
  superfície e deve validar entradas.
- `storage_save` reescreve o snapshot em transação; não há execução de SQL vindo do
  frontend.
- Links externos não são abertos pelo app (o plugin opener foi removido).

## Dados

- `%APPDATA%\com.panic.informdock\config.json`
- `%APPDATA%\com.panic.informdock\informdock.sqlite`
- `%LOCALAPPDATA%\com.panic.informdock\logs` (logs rotativos)

Recomenda-se backup desses arquivos antes de reinstalar ou limpar o perfil do Windows.

## Reportar vulnerabilidades

Envie um e-mail para o mantenedor com passos de reprodução e impacto. Evite abrir issue
pública antes da correção. Não há SLA formal; o retorno costuma ocorrer em alguns dias.
