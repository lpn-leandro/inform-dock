# Info Desk

Painel lateral de tarefas para Windows, construído com **Tauri v2** (Rust + WebView2) e **React + TypeScript**.

## Como funciona

- Uma **tira fina** (~5px) fica sempre visível na borda escolhida da tela.
- Ao encostar o mouse nessa borda, o painel **desliza para dentro**.
- Ao sair com o mouse, ele **recolhe sozinho** depois de 600ms.
- `Ctrl + Space` abre/fecha o painel de qualquer lugar (com foco).
- `Esc` recolhe o painel.
- Quando recolhido, a janela é transparente ao mouse: os cliques passam direto para o que estiver atrás.
- Pode ficar em **qualquer uma das quatro bordas**: esquerda, direita, topo ou base.
- No topo/base, o painel pode ser **movido** e ter a **largura personalizada**.
- O app roda em **instância única**: abrir o executável de novo alterna o painel já aberto.

## Estrutura

O repositório é um monorepo npm (workspaces): o app atual vive em `apps/desktop` e
`packages/` fica reservado para código compartilhado quando houver um segundo app.

```
apps/desktop/               App Tauri (React + Rust)
  src/                      Frontend
    features/notes          Domínio, schemas, hooks e tela de notas
    features/giveaways      Ofertas grátis (Steam, Epic, GOG…) e controle de resgate
    features/focus          Timer Pomodoro (foco de 25 min + pausa de 5)
    features/markers        Tipos e regras de marcadores
    features/panel          Estado da janela e gestos de redimensionar/mover
    features/settings       API IPC tipada, schema e tela de ajustes
    features/updates        Atualizações em dev e na versão instalada
    shared/storage          Snapshot em SQLite com fallback localStorage
    shared/ui               Ícones e ErrorBoundary
    styles/                 Fontes, tokens, base e tema de vidro
    App.tsx                 Composição das telas
  src-tauri/                Backend Rust
    src/commands.rs         Comandos IPC expostos ao frontend
    src/panel.rs            Hover, atalho, animação e posicionamento
    src/platform.rs         Win32: cursor, monitores e área útil
    src/settings.rs         Snapshot de configurações
    src/config.rs           config.json com escrita atômica
    src/giveaways.rs        Ofertas grátis: Epic + GamerPower
    src/db.rs               SQLite (notas e marcadores)
    src/error.rs            Erros tipados

packages/                   Futuros pacotes compartilhados (domínio, UI, config)
```

A arquitetura completa e as decisões estão em [`ARCHITECTURE.md`](ARCHITECTURE.md) e
[`docs/adr`](docs/adr).

### Detalhes da implementação (apps/desktop/src-tauri/src)

| Peça                  | Como foi feito                                                                                                                                                                                                                                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Posição               | `GetMonitorInfoW` pega a **área útil** do monitor (desconta a barra de tarefas) e alinha a janela na borda escolhida (esquerda/direita/topo/base).                                                                                                                                                                                                                          |
| Hover na borda        | Thread de polling a cada 35ms com `GetCursorPos`, comparando com os 8px finais da borda (na horizontal, só na faixa ocupada pelo painel).                                                                                                                                                                                                                                   |
| Abrir/fechar          | A janela **não muda de tamanho**: o conteúdo é que desliza (`translateX` nas laterais, `translateY` no topo/base). Isso evita cintilação.                                                                                                                                                                                                                                   |
| Clique através        | `set_ignore_cursor_events(true)` quando recolhido, reativado 320ms após fechar.                                                                                                                                                                                                                                                                                             |
| Atalho global         | `tauri-plugin-global-shortcut` com opções em **Ajustes → Geral → Atalho global** (`Ctrl+Space`, `Ctrl+Shift+Space`, `Ctrl+Alt+Space` ou desativado). Se o atalho estiver ocupado, o app registra o erro e continua abrindo pela borda.                                                                                                                                      |
| Multi-monitor         | O monitor é escolhido nos ajustes (lista, principal, ou seguir o cursor), com a escala de DPI correta de cada tela.                                                                                                                                                                                                                                                         |
| Mover/redimensionar   | No topo/base: arraste as laterais para mudar a largura, a borda interna para a espessura e a alça do meio para mover. Nas laterais, arraste a borda interna para mudar a largura do painel. Tudo é salvo no `config.json`.                                                                                                                                                  |
| Bandeja               | O ícone na bandeja do sistema abre/fecha o painel com um clique e oferece **Abrir painel**, **Ajustes** e **Sair**.                                                                                                                                                                                                                                                         |
| Módulos               | Abas no topo alternam entre **Notas**, **Grátis** e **Foco**. Os três podem ser ligados/desligados em **Ajustes → Módulos**; o botão **+** abre essa configuração. Módulos desativados mantêm os dados salvos.                                                                                                                                                              |
| Ofertas grátis        | A aba **Grátis** consulta a Epic Games Store e o agregador GamerPower, mostra apenas ofertas ativas e resgatáveis em PC (Steam, Epic, GOG, Ubisoft, itch.io) e ordena pelo prazo. O check marca a oferta como resgatada (SQLite, com fallback `localStorage`), a aba mostra quantas ofertas novas chegaram e aceita filtro por loja. **Resgatar** abre o link no navegador. |
| Marcadores            | Em **Ajustes → Notas → Marcadores**, crie, edite e exclua marcadores com nome e cor. Cada nota pode receber um marcador; o chip exibe o nome com a borda na cor escolhida.                                                                                                                                                                                                  |
| Concluir              | O botão circular de check à direita da nota conclui/reabre a nota. A caixa quadrada à esquerda serve apenas para seleção.                                                                                                                                                                                                                                                   |
| Ações em massa        | Ao selecionar notas, aparece a barra com **Concluir/Reabrir**, **Arquivar/Desarquivar**, **Marcador** e **Excluir** (com confirmação) para todas as selecionadas.                                                                                                                                                                                                           |
| Filtros               | Cada aba tem filtros por marcador (todos, sem marcador ou um específico) e ordenação (abertas primeiro, mais recentes, mais antigas, A–Z). O filtro **Arquivadas** mostra apenas as notas guardadas.                                                                                                                                                                        |
| Arquivar              | Ao concluir uma nota, aparece o botão de arquivar na pilha de ações. A nota sai da lista ativa (e do progresso) e vai para **Arquivadas**; o mesmo botão a devolve para a lista.                                                                                                                                                                                            |
| Opacidade             | Slider em **Ajustes → Geral → Aparência** altera o alfa do fundo do painel (40% a 100%). O valor é aplicado na hora e salvo no `config.json`.                                                                                                                                                                                                                               |
| Temas                 | Duas opções em **Ajustes → Geral → Tema**: `editorial` (mono, réguas de 1px) e `glass` (vidro escuro arredondado). A escolha vai para o `config.json` e é aplicada pelo atributo `data-theme`.                                                                                                                                                                              |
| Foco                  | Timer Pomodoro na aba **Foco**: 25 minutos de concentração e 5 de pausa, com iniciar/pausar, reiniciar, pular de fase e contador de sessões concluídas. O contador zera quando o app reinicia.                                                                                                                                                                              |
| Iniciar com o Windows | Em **Ajustes → Geral → Sistema**, `tauri-plugin-autostart` grava/remove a entrada **Info Desk** em `HKCU\...\CurrentVersion\Run`. O estado real vem do registro, então continua correto mesmo se a entrada for alterada por fora.                                                                                                                                           |
| Atualizações          | Em **Ajustes → Geral → Atualizações**, o botão **Recompilar e reiniciar** existe no desenvolvimento e reconstrói o app local. Na versão instalada, **Verificar atualizações** consulta as releases do GitHub configuradas em `updates.repo` e baixa/instala a versão assinada.                                                                                              |

## Identidade visual

- **Tipografia:** ABC Diatype Plus Variable (Dinamo) para títulos e para os temas de vidro; DM Mono (OFL) para a interface do tema editorial. Ambas em `apps/desktop/src/assets/fonts`.
  A ABC Diatype Plus é uma fonte **comercial**: os arquivos estão no projeto apenas para avaliação. A licença da Dinamo
  proíbe redistribuição, então antes de distribuir o app é preciso comprar a licença em
  [abcdinamo.com](https://abcdinamo.com) ou trocar por uma alternativa livre. A DM Mono é livre (SIL OFL).
- **Cores:** preto e branco como base, com tons de cinza para superfícies, bordas e estados.
  Não há cor de destaque.
- **Temas:**
  - **Editorial:** inspirado em layouts editoriais/suíços — DM Mono em caixa alta, réguas de 1px, cantos retos e linhas de tarefa chapadas.
  - **Vidro escuro:** painel quase preto com cartões de vidro arredondados e ABC Diatype Plus.
- **Superfícies:** a opacidade do painel é ajustável; as notas usam vidro flat nos temas de vidro e linhas de 1px no editorial.

## Desenvolvimento

Pré-requisitos: Node 22+, Rust (MSVC) e WebView2 (já vem no Windows 11).

Todos os comandos são executados na raiz e delegam para o workspace `@info-desk/desktop`
(`apps/desktop`).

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

O CI do GitHub Actions roda as mesmas verificações em Windows e o Dependabot abre
atualizações semanais para npm, Cargo e GitHub Actions.

## Configuração

**Pela interface:** clique na engrenagem ⚙ no topo do painel. Os ajustes são divididos em duas
abas: **Geral** (posição, monitor, tamanho, tema, opacidade, sistema e atualizações), **Notas**
(marcadores) e **Módulos**. Dá para escolher a **posição** (esquerda/direita/topo/base), o **monitor** (por lista ou "seguir o
cursor") e o **tamanho**. No topo/base também dá para mover o painel (alça no meio) e mudar a
largura (alças laterais). Em **Sistema** há a chave **Iniciar com o Windows**, que registra o app
para abrir junto com o Windows (e pode ser desligada a qualquer momento). A mudança é aplicada na
hora.

**Pelo arquivo:** o app cria (na primeira execução) o arquivo:

```
%APPDATA%\com.panic.infodesk\config.json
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

- **Desenvolvimento** (`npm run tauri dev`): o botão **Recompilar e reiniciar** roda
  `npm run tauri build` em segundo plano e reabre o build de release. O log fica em
  `%LOCALAPPDATA%\com.panic.infodesk\logs\dev-build.log`.
- **Versão instalada**: configure `owner/repo` em **Ajustes → Geral → Atualizações**. O app
  consulta `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`, confere a
  assinatura e instala a versão mais recente, reiniciando em seguida.
- Para gerar artefatos de atualização assinados, use `npm run release` (a chave fica em
  `%USERPROFILE%\.tauri\info-desk.key`, fora do repositório).

### Ofertas grátis

A aba **Grátis** junta duas fontes no backend (`giveaways_fetch`):

- **Epic Games Store**: promoções gratuitas válidas agora, com link direto da loja.
- **GamerPower**: giveaways ativos de Steam, Epic, GOG, Ubisoft, itch.io e outras lojas de PC.

O app descarta ofertas vencidas ou de plataformas que não sejam PC e remove duplicatas
entre as fontes. A lista é ordenada pelo prazo mais próximo e pode ser filtrada por loja.
Marcar como resgatado só esconde a oferta do filtro **Disponíveis**; o estado fica no
SQLite (com fallback `localStorage`, chave `info-desk.giveaways.claimed`) e entra no
backup JSON exportado. A aba também mostra um contador de ofertas novas desde a última
visita (chave `info-desk.giveaways.seen`) e não depende de login em nenhuma loja.

## Persistência

No desktop, as notas, os marcadores e as ofertas resgatadas ficam em SQLite:

```
%APPDATA%\com.panic.infodesk\info-desk.sqlite
```

Na primeira execução com o banco vazio, os dados antigos de `localStorage`
(`infodesk.tasks.v1` e `infodesk.markers.v1`) são migrados automaticamente. O
`localStorage` continua como fallback para desenvolvimento no navegador. Notas arquivadas
guardam a flag `archived` e não entram no progresso.

O schema tem versão (`PRAGMA user_version`). Antes de aplicar uma migração, o app copia o
banco para `info-desk.backup-v<versão>-<timestamp>.sqlite` na mesma pasta. Em
**Ajustes → Geral → Dados** é possível **exportar** um backup JSON e **importar** em outro
computador; a importação valida o arquivo, cria `info-desk.pre-import-<timestamp>.sqlite`
e só então substitui as notas, marcadores e ofertas resgatadas atuais.

A exportação JSON é atômica (arquivo temporário + rename) e a importação recusa arquivos
acima de 16 MiB ou com mais de 10.000 notas/1.000 marcadores. O app mantém os 10 backups
SQLite mais recentes e os 14 arquivos de log mais recentes.

Se o banco não abrir, a interface avisa e oferece **Recuperar dados** nos Ajustes, com
diagnóstico de integridade, abertura da pasta de dados e restauração do backup SQLite
válido mais recente.

Os dados são validados por schemas (zod) na leitura: registros inválidos são descartados
sem apagar a lista inteira.

## Limitações conhecidas (v1)

- O app é **só para Windows** (Win32 + WebView2); não há builds para macOS ou Linux.
- O atalho global pode conflitar com o seletor de idioma do Windows ou com o PowerToys Run.
  Escolha outra combinação em **Ajustes → Geral → Atalho global** ou desative o atalho.
- A bandeja usa o ícone padrão do app; não há menu de contexto específico por módulo.
- A versão instalada só verifica atualizações depois que `updates.repo` aponta para um
  repositório GitHub com releases assinadas.
- Não existe versão web ou mobile. O caminho para crescer (núcleo compartilhado e cascas
  por plataforma) está registrado no
  [ADR 0008](docs/adr/0008-multiplataforma.md), mas não há implementação prevista.
