# Contribuindo

## Requisitos

- Windows 10/11
- Node.js 22+
- Rust stable (`rustup`)
- WebView2 (já presente no Windows 11)

## Fluxo

A branch principal é a **`main`** (protegida contra push direto no GitHub). Toda alteração deve ser
feita em uma nova branch e enviada via **Pull Request**:

```powershell
git checkout -b feat/minha-mudanca
npm ci
npm run tauri dev
```

Antes de abrir um PR:

```powershell
npm run check      # typecheck + lint + testes (inclui axe)
npm run test:e2e   # Playwright contra a UI real no Vite
cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
```

Para gerar os instaladores:

```powershell
npm run tauri build
```

## Testes primeiro

Todo comportamento novo ou corrigido começa por um teste. O fluxo é sempre:

1. Escreva o teste que descreve o comportamento esperado (frontend em `*.test.ts`/`*.test.tsx`
   ao lado do código; Rust em um módulo `#[cfg(test)]`).
2. Rode o teste e confirme que ele falha pelo motivo certo.
3. Implemente o mínimo necessário para passar.
4. Refatore mantendo a suíte verde.

Regras práticas:

- Nenhuma mudança de comportamento entra em commit sem teste que a cubra.
- Correção de bug começa com um teste que reproduz a falha.
- Testes de domínio ficam junto das funções puras; testes de UI exercitam o fluxo pelo
  papel acessível (`getByRole`), não por detalhes de implementação.
- Telas novas devem chamar `expectNoA11yViolations` (axe) em pelo menos um teste de UI.
- O smoke E2E em `apps/desktop/e2e` cobre a UI real no Vite com os comandos do Tauri
  simulados; adicione um caso ao mudar navegação ou fluxos principais.
- `npm run test` (ou `npm run test:watch`) e `cargo test` devem passar antes de qualquer PR.

## Convenções

- TypeScript estrito; sem `any` implícito.
- Regras de domínio em funções puras (`*.logic.ts`) e testes ao lado do arquivo.
- Validação de dados externos sempre com zod (`*.schema.ts`).
- Comandos Rust novos entram em `apps/desktop/src-tauri/src/commands.rs` e são registrados
  em `lib.rs`.
- Textos da interface em pt-BR.
- **Regra obrigatória de layout duplo**: o tema `editorial` (`apps/desktop/src/styles/base.css`)
  usa cantos retos e réguas de 1 px, enquanto o tema `glass` (`apps/desktop/src/styles/themes/glass.css`)
  usa cartões e pílulas arredondadas. **Sempre que uma implementação ou correção mexer no layout,
  espaçamento ou componentes visuais, é obrigatório revisar e ajustar ambos os layouts** (inclusive
  nos modos horizontais `top`/`bottom`).
- Não commitar chaves, certificados ou artefatos de build (`**/src-tauri/target`,
  `dist`, `coverage`).

## Commits

Prefira mensagens no formato `tipo: resumo` (ex.: `fix: preserva foco ao fechar`).
