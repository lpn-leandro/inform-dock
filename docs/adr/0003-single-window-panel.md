# ADR 0003 — Janela única com hover e atalho global

- Status: aceito
- Data: 2026-12-11

## Contexto

O painel precisa encostar na borda, abrir ao passar o mouse, fechar sozinho e também ser
fixado por `Ctrl+Space`, sem criar uma janela por monitor.

## Decisão

- Manter uma única janela `main` sempre no topo, ignorando eventos de cursor quando
  fechada.
- Um polling de 35 ms no Rust decide abrir (hover na faixa de 8 px) e fechar (mouse fora
  por 600 ms).
- `Ctrl+Space` fixa/desafixa o painel, preservando a janela em foco para restaurá-la.
- Posição e tamanho são recalculados a cada mudança de configuração ou monitor.

## Consequências

- Comportamento idêntico em qualquer monitor, com baixo custo de CPU.
- O polling é específico do Windows; outras plataformas exigiriam eventos nativos.
