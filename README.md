# InformDock

Painel retrátil de produtividade e utilitários na borda da tela para **Windows**, construído com **Tauri v2** (Rust + WebView2) e **React + TypeScript**.

> **Nota:** este projeto foi desenvolvido com auxílio de **Inteligência Artificial (IA)**.

---

## O que é

O **InformDock** funciona como um dock discreto preso a qualquer uma das quatro bordas do monitor (`direita`, `esquerda`, `topo` ou `base`). Ele reúne em um único lugar ferramentas rápidas do dia a dia sem disputar espaço com suas janelas abertas:

- **Notas:** lista rápida de tarefas e anotações com marcadores coloridos, filtros, arquivamento, ações em massa e backup JSON.
- **Grátis:** agregador de jogos e ofertas gratuitas para PC (Epic Games Store e GamerPower) com filtro por loja e controle de itens resgatados.
- **Foco:** timer Pomodoro com ciclos configuráveis (`15/3`, `25/5` padrão, `50/10` e `90/20`), avisos sonoros e abertura automática do painel ao concluir cada bloco.

---

## Como funciona

- Uma **alça fina** (`6 px × 96 px`) fica sempre acessível e centralizada na borda escolhida da tela.
- Encostar o mouse nessa alça por ~140 ms faz o painel **deslizar para dentro**; quando aberto por hover, ele **recolhe sozinho** após 600 ms ao afastar o cursor.
- Também pode ser aberto/fechado de qualquer lugar pelo atalho global (`Ctrl + Space` por padrão) ou pelo ícone na **bandeja do sistema** — nesses casos o painel fica **fixado** aberto até ser recolhido manualmente (`Esc` recolhe na tela principal e volta dos Ajustes).
- Quando recolhido, a janela é **transparente ao mouse** (_click-through_): os cliques passam direto para o aplicativo de trás.
- Suporta **multi-monitor** (escolha fixa ou seguir o cursor), redimensionamento direto nas bordas, **dois temas** (`Editorial` e `Vidro escuro`) e ajuste de opacidade.
- **Local-first:** notas, marcadores e preferências ficam salvos localmente em SQLite e `config.json`, sem exigir conta nem servidor.

---

## Como instalar

### 1. Pelo instalador (Windows 10/11)

1. Baixe o instalador mais recente na página de **Releases** do repositório (`*-setup.exe` ou `.msi`).
2. Execute o instalador e conclua a instalação.
3. Ao abrir, o InformDock aparecerá como uma tira discreta na borda direita da tela e na bandeja do sistema (perto do relógio).
   - Opcional: em **Ajustes → Geral → Sistema**, ative **Iniciar com o Windows**.

> **Pré-requisito:** Windows 10/11 com Microsoft Edge WebView2 (já vem instalado no Windows 11).

### 2. Compilando a partir do código-fonte

Pré-requisitos: **Node.js 22+**, **Rust 1.85+ (edition 2024, toolchain MSVC)** e **WebView2**.

```powershell
git clone https://github.com/lpn-leandro/inform-dock.git
cd inform-dock
npm ci
npm run tauri build
```

Os instaladores serão gerados em `apps/desktop/src-tauri/target/release/bundle/`. Para rodar em modo desenvolvimento com _hot reload_, use `npm run tauri dev`.

---

## Documentação

- [Guia técnico, configuração e desenvolvimento](docs/GUIDE.md)
- [Próximas implementações (Roadmap)](docs/ROADMAP.md)
- [Qualidade de código e próximas tarefas técnicas](docs/QUALITY.md)
- [Arquitetura do sistema](ARCHITECTURE.md) e [Decisões (ADRs)](docs/adr)
- [Guia de contribuição](CONTRIBUTING.md)
- [Processo de release e assinatura](docs/RELEASE.md)
- [Política de segurança](SECURITY.md)
