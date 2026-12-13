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

## Checklist

- [ ] `npm run check` verde
- [ ] `cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check` verde
- [ ] `cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets -- -D warnings` verde
- [ ] `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml` verde
- [ ] Testar abertura por hover nas quatro bordas
- [ ] Testar `Ctrl+Space`, Esc e auto-close
- [ ] Testar abertura de uma segunda instância
- [ ] Testar temas editorial e vidro, opacidade e autostart
- [ ] Desativar e reativar o módulo de notas em **Ajustes → Módulos** e confirmar que os dados permanecem
- [ ] Abrir **Ajustes → Módulos** pelo botão **+** ao lado de **Em breve**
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

Não configurado. Requer chaves de assinatura do updater e um endpoint HTTPS que publique
`latest.json` e os artefatos. Passos previstos:

1. Gerar par de chaves com `npm run tauri signer generate`.
2. Configurar `plugins.updater.pubkey` em `tauri.conf.json`.
3. Publicar os artefatos e o manifesto no endpoint.
4. Guardar a chave privada fora do repositório (variável de ambiente/CI secret).

### Licenciamento de fontes

- `DMMono-*.woff2`: SIL Open Font License, redistribuição permitida.
- `ABCDiatypePlusVariable.woff2`: fonte comercial; é necessário adquirir licença de
  incorporação/distribuição antes de publicar o app. Enquanto isso, o app deve ser
  tratado como uso interno.
