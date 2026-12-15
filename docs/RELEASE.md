# Release

## Pré-requisitos

- `npm ci`
- Rust stable e `cargo` no `PATH`
- WebView2 no Windows de teste

## Build

```powershell
npm run check
npm run tauri build
```

Artefatos em `apps/desktop/src-tauri/target/release/bundle`:

- MSI (`bundle/msi/*.msi`)
- NSIS (`bundle/nsis/*-setup.exe`)

Para gerar também os artefatos de atualização assinados (`.sig` + pacotes do updater):

```powershell
npm run release
```

O script usa a chave privada em `%USERPROFILE%\.tauri\info-desk.key` e ativa
`bundle.createUpdaterArtifacts` via `tauri.updater.conf.json`. Sem a chave, use apenas
`npm run tauri build` (instaladores normais, sem atualização automática).

## Checklist

- [ ] `npm run check` verde
- [ ] `npm run test:e2e` verde
- [ ] `cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check` verde
- [ ] `cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets -- -D warnings` verde
- [ ] `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml` verde
- [ ] Testar abertura por hover nas quatro bordas
- [ ] Testar o atalho global configurado, Esc e auto-close
- [ ] Testar o ícone da bandeja (abrir/fechar, Ajustes e Sair)
- [ ] Testar abertura de uma segunda instância
- [ ] Testar temas editorial e vidro, opacidade e autostart
- [ ] Personalizar a largura do painel nas laterais e no topo/base
- [ ] Desativar e reativar o módulo de notas em **Ajustes → Módulos** e confirmar que os dados permanecem
- [ ] Abrir **Ajustes → Módulos** pelo botão **+**
- [ ] Na aba **Grátis**, atualizar as ofertas, filtrar por loja, abrir um link de resgate e marcar/desmarcar como resgatado
- [ ] Desativar o módulo **Grátis** e confirmar que a aba some e as notas continuam funcionando
- [ ] Na aba **Foco**, iniciar, pausar, pular de fase e confirmar o contador de sessões
- [ ] Desativar o módulo **Foco** e confirmar que a aba some
- [ ] Em desenvolvimento, usar **Recompilar e reiniciar** e confirmar que o app volta pelo build de release
- [ ] Na versão instalada, configurar `owner/repo` e testar **Verificar atualizações** com uma release mais nova
- [ ] Criar/editar/excluir marcador e nota
- [ ] Arquivar/desarquivar individual e em massa
- [ ] Exportar um backup JSON, limpar os dados e importar de volta
- [ ] Confirmar que a importação gerou `info-desk.pre-import-*.sqlite`
- [ ] Testar **Diagnosticar dados**, **Abrir pasta de dados** e **Restaurar backup anterior**
- [ ] Confirmar que `info-desk.backup-*` e logs antigos são removidos além da retenção
- [ ] Navegar por teclado com painel fechado e confirmar que o foco não entra no conteúdo
- [ ] Testar o seletor de marcadores com Tab/Shift+Tab e verificar o retorno do foco
- [ ] Testar com `prefers-reduced-motion` ativo e em janela estreita/baixa
- [ ] Confirmar que os dados sobrevivem a reiniciar o app
- [ ] Atualizar `CHANGELOG.md` e a versão em `package.json`, `Cargo.toml` e `tauri.conf.json`

## Pendências externas

### Assinatura de código

Não configurada. É necessário um certificado Authenticode (`.pfx`) e as variáveis de
assinatura do Tauri. Sem isso, o Windows SmartScreen exibirá aviso na primeira execução.

### Updater automático

Configurado para releases do GitHub. A chave pública fica em
`apps/desktop/src-tauri/tauri.conf.json` (`plugins.updater.pubkey`); a privada fica em
`%USERPROFILE%\.tauri\info-desk.key`, fora do repositório. **Faça backup da chave privada**:
sem ela não é possível assinar versões futuras.

Fluxo de publicação:

1. Suba a versão em `package.json`, `Cargo.toml` e `tauri.conf.json`.
2. Rode `npm run release` e publique os instaladores, os pacotes de atualização e os
   arquivos `.sig` na release do GitHub.
3. Publique `latest.json` (gerado pelo `tauri-action` ou manualmente) em
   `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`.
4. No app instalado, configure `owner/repo` em **Ajustes → Geral → Atualizações** e use
   **Verificar atualizações**.

O updater só instala versões com assinatura válida e versão maior que a atual.

### Licenciamento de fontes

- `DMMono-*.woff2`: SIL Open Font License, redistribuição permitida.
- `ABCDiatypePlusVariable.woff2`: fonte comercial; é necessário adquirir licença de
  incorporação/distribuição antes de publicar o app. Enquanto isso, o app deve ser
  tratado como uso interno.
