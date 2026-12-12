# Contribuindo

## Requisitos

- Windows 10/11
- Node.js 22+
- Rust stable (`rustup`)
- WebView2 (já presente no Windows 11)

## Fluxo

```powershell
npm ci
npm run tauri dev
```

Antes de abrir um PR:

```powershell
npm run check      # typecheck + lint + testes
cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
```

Para gerar os instaladores:

```powershell
npm run tauri build
```

## Convenções

- TypeScript estrito; sem `any` implícito.
- Regras de domínio em funções puras (`*.logic.ts`) e testes ao lado do arquivo.
- Validação de dados externos sempre com zod (`*.schema.ts`).
- Comandos Rust novos entram em `apps/desktop/src-tauri/src/commands.rs` e são registrados
  em `lib.rs`.
- Textos da interface em pt-BR.
- O tema editorial usa cantos retos e réguas de 1 px; o tema de vidro usa cartões
  arredondados. Mudanças visuais devem preservar os dois.
- Não commitar chaves, certificados ou artefatos de build (`**/src-tauri/target`,
  `dist`, `coverage`).

## Commits

Prefira mensagens no formato `tipo: resumo` (ex.: `fix: preserva foco ao fechar`).
