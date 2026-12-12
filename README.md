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

## Estrutura

```
src/                      Frontend (React + TS)
  App.tsx                 Painel, lista de tarefas, filtros
  App.css                 Visual (tema escuro, animações)
  types.ts                Tipos compartilhados

src-tauri/
  src/lib.rs              Lógica de janela: posicionamento, hover, atalho global
  tauri.conf.json         Configuração da janela (frameless, transparente, always-on-top)
  Cargo.toml              Dependências Rust
```

### Detalhes da implementação (src-tauri/src/lib.rs)

| Peça | Como foi feito |
|---|---|
| Posição | `GetMonitorInfoW` pega a **área útil** do monitor (desconta a barra de tarefas) e alinha a janela na borda escolhida (esquerda/direita/topo/base). |
| Hover na borda | Thread de polling a cada 35ms com `GetCursorPos`, comparando com os 8px finais da borda (na horizontal, só na faixa ocupada pelo painel). |
| Abrir/fechar | A janela **não muda de tamanho**: o conteúdo é que desliza (`translateX` nas laterais, `translateY` no topo/base). Isso evita cintilação. |
| Clique através | `set_ignore_cursor_events(true)` quando recolhido, reativado 320ms após fechar. |
| Atalho global | `tauri-plugin-global-shortcut` registrado no `setup`, com handler que alterna o painel. |
| Multi-monitor | O monitor é escolhido nos ajustes (lista, principal, ou seguir o cursor), com a escala de DPI correta de cada tela. |
| Mover/redimensionar | No topo/base: arraste as laterais para mudar a largura, a borda interna para a espessura e a alça do meio para mover. Tudo é salvo no `config.json`. |
| Módulos | Abas no topo alternam entre as funções do painel. Hoje **Notas** está ativa; **Em breve** fica desabilitada para as próximas funções. |
| Marcadores | Em **Ajustes → Notas → Marcadores**, crie, edite e exclua marcadores com nome e cor. Cada nota pode receber um marcador; o chip exibe o nome com a borda na cor escolhida. |
| Concluir | O botão circular de check à direita da nota conclui/reabre a nota. A caixa quadrada à esquerda serve apenas para seleção. |
| Ações em massa | Ao selecionar notas, aparece a barra com **Concluir/Reabrir**, **Arquivar/Desarquivar**, **Marcador** e **Excluir** (com confirmação) para todas as selecionadas. |
| Filtros | Cada aba tem filtros por marcador (todos, sem marcador ou um específico) e ordenação (abertas primeiro, mais recentes, mais antigas, A–Z). O filtro **Arquivadas** mostra apenas as notas guardadas. |
| Arquivar | Ao concluir uma nota, aparece o botão de arquivar na pilha de ações. A nota sai da lista ativa (e do progresso) e vai para **Arquivadas**; o mesmo botão a devolve para a lista. |
| Opacidade | Slider em **Ajustes → Geral → Aparência** altera o alfa do fundo do painel (40% a 100%). O valor é aplicado na hora e salvo no `config.json`. |
| Temas | Duas opções em **Ajustes → Geral → Tema**: `editorial` (mono, réguas de 1px) e `glass` (vidro escuro arredondado). A escolha vai para o `config.json` e é aplicada pelo atributo `data-theme`. |
| Iniciar com o Windows | Em **Ajustes → Geral → Sistema**, `tauri-plugin-autostart` grava/remove a entrada **Info Desk** em `HKCU\...\CurrentVersion\Run`. O estado real vem do registro, então continua correto mesmo se a entrada for alterada por fora. |

## Identidade visual

- **Tipografia:** ABC Diatype Plus Variable (Dinamo) para títulos e para os temas de vidro; DM Mono (OFL) para a interface do tema editorial. Ambas em `src/assets/fonts`.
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

Pré-requisitos: Node 18+, Rust (MSVC) e WebView2 (já vem no Windows 11).

```bash
npm install
npm run tauri dev      # modo desenvolvimento com hot reload
npm run tauri build    # gera o instalador em src-tauri/target/release/bundle
```

## Configuração

**Pela interface:** clique na engrenagem ⚙ no topo do painel. Os ajustes são divididos em duas
abas: **Geral** (posição, monitor, tamanho, tema, opacidade e sistema) e **Notas** (marcadores).
Dá para escolher a **posição** (esquerda/direita/topo/base), o **monitor** (por lista ou "seguir o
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
  "align": "top",
  "width": "full",
  "offset": 0.0
}
```

| Campo | Valores | Descrição |
|---|---|---|
| `side` | `"right"` \| `"left"` \| `"top"` \| `"bottom"` | Borda da tela onde o painel fica. |
| `monitor` | `"primary"` \| `"rightmost"` \| `"leftmost"` \| `"cursor"` \| `0`, `1`, `2`… | Qual monitor usar. Padrão: `primary`. `cursor` faz o painel seguir o monitor onde o mouse está. |
| `height` | `"full"` \| número | Nas laterais: altura da janela. No topo/base: **espessura** (padrão 380 px quando `"full"`). |
| `align` | `"top"` \| `"bottom"` | Nas laterais, em qual borda o painel se ancora quando a altura é personalizada. |
| `width` | `"full"` \| número | Só no topo/base: largura do painel. `"full"` ocupa a largura toda. |
| `offset` | número | Só no topo/base: deslocamento horizontal em px a partir da esquerda da área útil. |

Feche e abra o app depois de editar.

## Persistência


As tarefas ficam em `localStorage` (`infodesk.tasks.v1`) e os marcadores em
`infodesk.markers.v1`. Notas arquivadas continuam no mesmo armazenamento, com a flag `archived`.
Na próxima etapa isso deve migrar para SQLite (`tauri-plugin-sql`) para sobreviver a limpeza de
cache e permitir mais recursos.

## Limitações conhecidas (v1)

- O atalho `Ctrl+Space` pode conflitar com o seletor de idioma do Windows ou com o PowerToys Run.
- Não há bandeja do sistema (tray) — para sair, use o botão **Sair** no rodapé.
- No modo lateral a espessura é fixa (380 px); só o topo/base tem largura ajustável.
