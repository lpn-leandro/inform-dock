# Guia Técnico e de Configuração — InformDock

Este documento reúne os detalhes de implementação, desenvolvimento, configuração e persistência do **InformDock**.

## Estrutura do repositório

O repositório é um monorepo npm (workspaces): o app atual vive em `apps/desktop` e `packages/` fica reservado para código compartilhado quando houver um segundo app.

```text
apps/desktop/               App Tauri (React + Rust)
  src/                      Frontend
    features/notes          Domínio, schemas, hooks e tela de notas
    features/giveaways      Ofertas grátis (Steam, Epic, GOG…) e controle de resgate
    features/focus          Timer Pomodoro (ciclos configuráveis, padrão 25/5)
    features/markers        Tipos e regras de marcadores
    features/modules        Registro de módulos ativáveis e abas
    features/panel          Estado da janela e gestos de redimensionar/mover
    features/settings       API IPC tipada, schema e tela de ajustes
    features/updates        Atualizações em dev e na versão instalada
    shared/lib              Utilitários (datas, logger)
    shared/storage          Snapshot em SQLite com fallback localStorage
    shared/ui               Ícones, ErrorBoundary e primitivas
    styles/                 Fontes, tokens, base (editorial) e tema de vidro
    test/                   Setup do Vitest e helper de acessibilidade (axe)
    App.tsx                 Composição das telas
  e2e/                      Smoke E2E em Playwright (UI real com IPC simulado)
  src-tauri/                Backend Rust
    capabilities/           Permissões Tauri (`default.json`)
    nsis/                   Template customizado do instalador/desinstalador Windows
    src/lib.rs              Bootstrap Tauri, bandeja, estado e registro de comandos
    src/main.rs             Ponto de entrada do binário Windows
    src/commands.rs         Comandos IPC expostos ao frontend
    src/panel.rs            Hover, atalho, animação e posicionamento
    src/platform.rs         Win32: cursor, monitores e área útil
    src/settings.rs         Snapshot de configurações
    src/config.rs           config.json com escrita atômica
    src/giveaways.rs        Ofertas grátis: Epic + GamerPower
    src/db.rs               SQLite (notas, marcadores e resgates)
    src/updates.rs          Atualizações e dev rebuild
    src/error.rs            Erros tipados

packages/                   Futuros pacotes compartilhados (domínio, UI, config)
```

A arquitetura completa, as decisões, o roadmap e o backlog de qualidade estão em [`ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/adr`](adr), [`docs/ROADMAP.md`](ROADMAP.md) e [`docs/QUALITY.md`](QUALITY.md).

## Detalhes da implementação (`apps/desktop/src-tauri/src`)

| Peça                  | Como foi feito                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Posição               | `GetMonitorInfoW` pega a **área útil** do monitor (desconta a barra de tarefas) e alinha a janela na borda escolhida (esquerda/direita/topo/base).                                                                                                                                                                                                                                                                                                     |
| Hover na borda        | Thread de polling a cada 35ms com `GetCursorPos`, monitorando a faixa sensível de `12 px × 96 px` centralizada sobre a alça visual (`6 px × 96 px`), com atraso de `140 ms` para abrir. Aberturas por hover recolhem após `600 ms` fora do painel; aberturas por atalho, bandeja, segunda instância ou fim do Foco ficam fixadas (`pinned`).                                                                                                           |
| Abrir/fechar          | A janela **não muda de tamanho**: o conteúdo é que desliza (`translateX` nas laterais, `translateY` no topo/base). Isso evita cintilação.                                                                                                                                                                                                                                                                                                              |
| Clique através        | `set_ignore_cursor_events(true)` quando recolhido, reativado 320ms após fechar.                                                                                                                                                                                                                                                                                                                                                                        |
| Atalho global         | `tauri-plugin-global-shortcut` com opções em **Ajustes → Geral → Atalho global** (`Ctrl+Space`, `Ctrl+Shift+Space`, `Ctrl+Alt+Space` ou desativado). Se o atalho estiver ocupado, o app registra o erro e continua abrindo pela borda.                                                                                                                                                                                                                 |
| Multi-monitor         | O monitor é escolhido nos ajustes (lista, principal, ou seguir o cursor), com a escala de DPI correta de cada tela.                                                                                                                                                                                                                                                                                                                                    |
| Mover/redimensionar   | Depois de mudar a dimensão correspondente para **Personalizada** em Ajustes: no topo/base, arraste as laterais para mudar a largura, a borda interna para a espessura e a alça do meio para mover; nas laterais, arraste a borda interna para mudar a largura e o topo/base para ajustar a altura. Tudo é salvo no `config.json`.                                                                                                                      |
| Bandeja               | O ícone na bandeja do sistema abre/fecha o painel com um clique e oferece **Abrir painel**, **Ajustes** e **Sair**.                                                                                                                                                                                                                                                                                                                                    |
| Módulos               | Abas no topo alternam entre **Notas**, **Grátis** e **Foco**. Os três podem ser ligados/desligados em **Ajustes → Módulos**; o botão **+** abre essa configuração. Módulos desativados mantêm os dados salvos.                                                                                                                                                                                                                                         |
| Ofertas grátis        | A aba **Grátis** consulta a Epic Games Store e o agregador GamerPower em paralelo, mostra apenas ofertas ativas e resgatáveis em PC (Steam, Epic, GOG, Ubisoft, itch.io e outras lojas como Battle.net, Microsoft Store, Origin e Amazon Games) e ordena pelo prazo. Tem busca textual, filtro por loja, contador de ofertas novas e marcação de resgatado (SQLite + backup JSON, com fallback `localStorage`). **Resgatar** abre o link no navegador. |
| Marcadores            | Em **Ajustes → Notas → Marcadores**, crie, edite e exclua marcadores com nome e cor. Cada nota pode receber um marcador; o chip exibe o nome com a borda na cor escolhida.                                                                                                                                                                                                                                                                             |
| Notas e concluir      | O botão de check à esquerda de cada nota conclui/reabre a nota (circular no editorial, arredondado no vidro). Cada nota aceita título opcional, edição inline por duplo clique e reordenação manual (arrastar ou setas). A caixa de seleção à esquerda aparece ao ativar **Seleção em massa** na barra de busca.                                                                                                                                       |
| Ações em massa        | Ao selecionar notas, aparece a barra com **Concluir/Reabrir**, **Arquivar/Desarquivar**, **Marcador** e **Excluir** (com confirmação configurável) para todas as selecionadas.                                                                                                                                                                                                                                                                         |
| Filtros               | Busca textual, filtros por marcador (todos, sem marcador ou um específico), filtro **Arquivadas** e cinco ordenações (`Ordem manual`, abertas primeiro, mais recentes, mais antigas e A–Z).                                                                                                                                                                                                                                                            |
| Arquivar              | Ao concluir uma nota, aparece o botão de arquivar na pilha de ações. A nota sai da lista ativa (e do progresso) e vai para **Arquivadas**; o mesmo botão a devolve para a lista.                                                                                                                                                                                                                                                                       |
| Opacidade             | Slider em **Ajustes → Geral → Aparência** altera o alfa do fundo do painel (40% a 100%). O valor é aplicado na hora e salvo no `config.json`.                                                                                                                                                                                                                                                                                                          |
| Temas                 | Duas opções em **Ajustes → Geral → Tema**: `editorial` (mono, réguas de 1px) e `glass` (vidro escuro arredondado). A escolha vai para o `config.json` e é aplicada pelo atributo `data-theme`.                                                                                                                                                                                                                                                         |
| Foco                  | Timer Pomodoro na aba **Foco** com ciclos configuráveis (`15/3`, `25/5` padrão, `50/10`, `90/20`), efeitos sonoros ao iniciar/concluir, abertura automática do painel ao finalizar e contador de sessões concluídas.                                                                                                                                                                                                                                   |
| Iniciar com o Windows | Em **Ajustes → Geral → Sistema**, `tauri-plugin-autostart` grava/remove a entrada **InformDock** em `HKCU\...\CurrentVersion\Run`. O estado real vem do registro, então continua correto mesmo se a entrada for alterada por fora.                                                                                                                                                                                                                     |
| Atualizações          | Em **Ajustes → Geral → Atualizações**, o botão **Recompilar e reiniciar** existe no desenvolvimento e reconstrói o app local. Na versão instalada, **Verificar atualizações** consulta as releases do GitHub configuradas em `updates.repo` e baixa/instala a versão assinada.                                                                                                                                                                         |

## Identidade visual

- **Tipografia:** Inter Variable (SIL OFL) para títulos e para o tema de vidro; DM Mono (SIL OFL) para a interface do tema editorial. Ambas em `apps/desktop/src/assets/fonts`.
- **Cores:** superfícies escuras em preto, branco e tons de cinza como base, com acentos semânticos pontuais (`--accent-blue`, `--accent-green`, `--accent-amber` e `--error` em `tokens.css`) para progresso, pausa do Foco, prazos urgentes, ícones de módulos no vidro e estados de erro.
- **Temas:**
  - **Editorial:** inspirado em layouts editoriais/suíços — DM Mono em caixa alta, réguas de 1px, cantos retos e linhas de tarefa chapadas.
  - **Vidro escuro:** painel quase preto com cartões e pílulas arredondadas e Inter.
- **Regra de layout:** toda implementação ou correção que mexa em layout, espaçamento ou componentes visuais deve ser revisada nos **dois temas** (`editorial` e `glass`), incluindo os modos horizontais (`top`/`bottom`).

## Desenvolvimento

Pré-requisitos: Node 22+, Rust 1.85+ (edition 2024, MSVC) e WebView2 (já vem no Windows 11).

Todos os comandos são executados na raiz e delegam para o workspace `@informdock/desktop` (`apps/desktop`).

```bash
npm ci
npm run tauri dev      # modo desenvolvimento com hot reload
npm run tauri build    # gera os instaladores em apps/desktop/src-tauri/target/release/bundle
```

Qualidade:

```bash
npm run typecheck
npm run lint           # Biome
npm run test           # Vitest + axe (acessibilidade)
npm run test:e2e       # Playwright contra a UI no Vite
npm run check          # typecheck + lint + testes
cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --check
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
```

O CI do GitHub Actions roda as mesmas verificações em Windows e o Dependabot abre atualizações semanais para npm, Cargo e GitHub Actions.

## Configuração

**Pela interface:** clique na engrenagem ⚙ no topo do painel. Os ajustes são divididos em **Geral** (posição, monitor, tamanho, tema, opacidade, sistema, atualizações e dados/recuperação), **Notas** (marcadores e comportamento), **Grátis** (intervalo de atualização automática) e **Módulos** (`Esc` volta para o módulo ativo).

**Pelo arquivo:** o app cria (na primeira execução) o arquivo:

```text
%APPDATA%\com.panic.informdock\config.json
```

```json
{
  "side": "right",
  "monitor": "primary",
  "height": "full",
  "thickness": null,
  "align": "top",
  "width": "full",
  "offset": 0.0,
  "opacity": 0.94,
  "theme": "editorial",
  "shortcut": "ctrl_space",
  "modules": { "notes": true, "giveaways": true, "focus": true },
  "updates": { "repo": "" }
}
```

| Campo       | Valores                                                                      | Descrição                                                                                       |
| ----------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `side`      | `"right"` \| `"left"` \| `"top"` \| `"bottom"`                               | Borda da tela onde o painel fica.                                                               |
| `monitor`   | `"primary"` \| `"rightmost"` \| `"leftmost"` \| `"cursor"` \| `0`, `1`, `2`… | Qual monitor usar. Padrão: `primary`. `cursor` faz o painel seguir o monitor onde o mouse está. |
| `height`    | `"full"` \| número                                                           | Nas laterais: altura da janela. No topo/base: **espessura** (padrão 380 px quando `"full"`).    |
| `thickness` | `null` \| número                                                             | Nas laterais: largura do painel em px. `null` usa o padrão de 380 px.                           |
| `align`     | `"top"` \| `"bottom"`                                                        | Nas laterais, em qual borda o painel se ancora quando a altura é personalizada.                 |
| `width`     | `"full"` \| número                                                           | Só no topo/base: largura do painel. `"full"` ocupa a largura toda.                              |
| `offset`    | número                                                                       | Só no topo/base: deslocamento horizontal em px a partir da esquerda da área útil.               |
| `opacity`   | `0.4` a `1.0`                                                                | Opacidade do fundo do painel.                                                                   |
| `theme`     | `"editorial"` \| `"glass"`                                                   | Tema visual.                                                                                    |
| `shortcut`  | `"ctrl_space"` \| `"ctrl_shift_space"` \| `"ctrl_alt_space"` \| `"disabled"` | Atalho global que abre/fecha o painel.                                                          |
| `modules`   | objeto                                                                       | Módulos habilitados (`notes`, `giveaways` e `focus` vêm `true` por padrão).                     |
| `updates`   | objeto                                                                       | Canal de atualização; `repo` é `owner/repo` no GitHub (vazio desativa a verificação remota).    |

Feche e abra o app depois de editar.

### Atualizações

- **Desenvolvimento** (`npm run tauri dev`): o botão **Recompilar e reiniciar** roda `npm run tauri build` em segundo plano e reabre o build de release. O log fica em `%LOCALAPPDATA%\com.panic.informdock\logs\dev-build.log`.
- **Versão instalada**: configure `owner/repo` em **Ajustes → Geral → Atualizações**. O app consulta `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`, confere a assinatura e instala a versão mais recente, reiniciando em seguida.
- Para gerar artefatos de atualização assinados, use `npm run release` (a chave fica em `%USERPROFILE%\.tauri\informdock.key`, fora do repositório).

### Ofertas grátis

A aba **Grátis** junta duas fontes no backend (`giveaways_fetch`) em paralelo:

- **Epic Games Store**: promoções gratuitas válidas agora, com link direto da loja.
- **GamerPower**: giveaways ativos de Steam, Epic, GOG, Ubisoft, itch.io e outras lojas de PC.

O app descarta ofertas vencidas ou de plataformas que não sejam PC e remove duplicatas entre as fontes. A lista é ordenada pelo prazo mais próximo e pode ser filtrada por loja. Marcar como resgatado só esconde a oferta do filtro **Disponíveis**; o estado fica no SQLite (com fallback `localStorage`, chave `informdock.giveaways.claimed`) e entra no backup JSON exportado.

## Persistência

No desktop, as notas, os marcadores e as ofertas resgatadas ficam em SQLite:

```text
%APPDATA%\com.panic.informdock\informdock.sqlite
```

As preferências de interface de **Notas** (confirmação ao excluir, barra de progresso), o intervalo de atualização automática e o controle de itens vistos de **Grátis** ficam atualmente no `localStorage` do WebView2 (em `%LOCALAPPDATA%\com.panic.informdock\`), junto com os logs em `%LOCALAPPDATA%\com.panic.informdock\logs`.
