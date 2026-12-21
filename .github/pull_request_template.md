## Resumo

<!-- Descreva de forma objetiva o que mudou e o motivo. -->

## Tipo de mudança

- [ ] Nova funcionalidade (`feat`)
- [ ] Correção de bug (`fix`)
- [ ] Ajuste visual / UI (`style` / `ui`)
- [ ] Refatoração (`refactor`)
- [ ] Testes (`test`)
- [ ] Documentação / configuração (`docs` / `chore`)

## Impacto visual (quando aplicável)

<!-- Adicione capturas de tela ou GIF antes/depois para mudanças de interface. -->

- [ ] Revisado no tema **Editorial** (`base.css`)
- [ ] Revisado no tema **Vidro escuro** (`themes/glass.css`)
- [ ] Revisado no **modo vertical** (`left`/`right`)
- [ ] Revisado no **modo horizontal** (`top`/`bottom`)
- [ ] Sem regressões de contraste ou acessibilidade (axe)

## Alterações de dados / backend (quando aplicável)

- [ ] Migração SQLite atualizada em `db.rs` com backup automático e compatibilidade com backups JSON anteriores
- [ ] Validação externa atualizada com `zod` (`*.schema.ts`)
- [ ] Novos comandos Rust registrados em `commands.rs` e `lib.rs`

## Checklist de verificação

- [ ] `npm run check` (`typecheck`, `lint` e testes unitários/a11y)
- [ ] `npm run test:e2e` (smoke E2E no Playwright)
- [ ] `cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check`
- [ ] `cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets -- -D warnings`
- [ ] `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml`
- [ ] `npm run build` (ou `npm run tauri build` quando necessário)

## Notas adicionais

<!-- Issues relacionadas, decisões (ADR) ou pontos de atenção para revisão. -->
