# ADR 0009 — Primitivas de UI e seções coesas

- Status: aceito
- Data: 2026-12-14

## Contexto

A tela de Ajustes concentrava 981 linhas e 34 botões, com posição, monitor, tamanho,
tema, opacidade, marcadores, atualizações e backup no mesmo componente. No frontend
inteiro havia 75 `<button>` distribuídos por 11 arquivos, cada um repetindo classes e
atributos (`type="button"`, `data-active`, `aria-*`) à mão.

A pergunta era se valia adotar Atomic Design (`atoms`, `molecules`, `organisms`,
`templates`, `pages`). A estrutura atual é por feature (ADR 0002), com telas que compõem
componentes locais.

## Decisão

1. **Não adotar a nomenclatura do Atomic Design.** Com quatro telas e uma janela única,
   as pastas por hierarquia adicionariam cerimônia sem reduzir acoplamento. A divisão
   continua por feature, que é o eixo que muda junto (domínio, testes e estilo).
2. **Extrair primitivas visuais apenas quando a repetição é real (regra do terceiro uso)**
   para `shared/ui/primitives`:
   - `SegmentedControl` — escolha exclusiva entre poucas opções (posição, largura,
     espessura, altura);
   - `OptionCard` — cartão com radio, título e dica (monitores, temas, seguir o cursor);
   - `SwitchRow` — linha inteira clicável com switch e `aria-checked` (autostart, módulos);
   - `IconButton` — botão de ícone com nome acessível (voltar, recolher).
     As primitivas reaproveitam as classes existentes (`segmented`, `monitor`,
     `toggle-row`, `icon-button`) e não introduzem CSS novo.
3. **Quebrar telas grandes em seções coesas que possuem o próprio estado.** Em
   `features/settings/sections`, cada arquivo cuida de um assunto (posição, tema,
   marcadores, aparência, sistema, atualizações, dados, módulos) e recebe só as props de
   que precisa. A tela vira uma casca de cabeçalho, abas e composição.
4. **Sem barrel files e sem camada de estilo paralela.** Import direto dos módulos;
   atributos `data-*` continuam sendo o contrato com o CSS e com os temas.
5. **Acessibilidade nas primitivas, não em cada uso:** `aria-pressed` nas escolhas,
   `aria-checked` nos switches e `aria-label` nos botões de ícone.

## Consequências

- `SettingsScreen` caiu para ~250 linhas e o estado de marcadores, backup e atualizações
  passou a viver junto do markup que o usa.
- Comportamento e visual preservados: mesmos textos, classes e ordem no DOM; os testes
  de `SettingsScreen` e o smoke E2E continuam passando sem alteração de contrato.
- Novas telas reaproveitam as primitivas e herdam os atributos de acessibilidade.
- O Esc que cancela a edição de marcador passou a ser tratado na seção, em fase de
  captura, para não voltar para as notas.
- Cada primitiva tem teste de comportamento próprio (papel acessível + ação).

## Alternativas descartadas

- **Pastas `atoms/molecules/organisms`**: renomear sem extrair comportamento; o ganho
  seria cosmético.
- **`<fieldset>` no `SegmentedControl`**: a margem e o `min-inline-size` padrão quebram o
  grid de duas colunas; o grupo não representa um campo de formulário.
- **Um `Button` genérico para os 75 botões**: exigiria uma prop por variação visual e
  viraria abstração vazada; as variações são de layout, não de comportamento.
- **Reescrever o CSS junto**: aumentaria o risco visual sem ganho de legibilidade.
