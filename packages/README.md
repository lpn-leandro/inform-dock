# Pacotes compartilhados

Este diretório existe para o código que será compartilhado entre os apps do monorepo.

Quando houver um segundo app, a extração prevista é:

- `packages/domain` — notas, marcadores, schemas zod e regras puras.
- `packages/ui` — tokens, ícones e componentes visuais reutilizáveis.
- `packages/config` — `tsconfig`, Biome e Vitest comuns.

Por enquanto, todo o código do produto vive em `apps/desktop`, para evitar abstração
prematura. Nada aqui deve depender de `apps/desktop`.
