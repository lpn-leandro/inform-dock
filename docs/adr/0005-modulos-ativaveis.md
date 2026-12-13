# ADR 0005 - Módulos ativáveis

- Status: aceito
- Data: 2026-12-13

## Contexto

O painel já nasceu com abas de módulos, mas apenas **Notas** existia e a única opção
visível era **Em breve** desabilitada. Para crescer sem transformar o app em uma pilha de
telas sempre visíveis, cada módulo precisa poder ser ligado ou desligado pelo usuário.

## Decisão

- Manter um registro de módulos no frontend (`features/modules/modules.registry.ts`) com
  id, nome e descrição.
- Persistir o estado em `config.json` dentro de `modules`, com módulos desconhecidos
  ausentes lidos como habilitados (`#[serde(default = "default_true")]`).
- Expor o comando `set_module_enabled`, validando o id no backend.
- Adicionar a aba **Ajustes → Módulos**, com um switch por módulo implementado e uma
  lista de módulos planejados.
- Quando nenhum módulo está ativo, mostrar uma tela vazia com acesso direto aos Ajustes,
  sem apagar dados.
- Adicionar um botão **+** ao lado da aba **Em breve** que abre a configuração de módulos.

## Consequências

- Novos módulos entram no registro, no schema de configuração e no switch,
  sem precisar mudar a navegação principal.
- O usuário pode reduzir a interface ao que usa, e os dados de módulos desativados
  continuam intactos.
- O `config.json` antigo continua compatível; a ausência da chave `modules` liga Notas.
- Módulos planejados ficam visíveis sem prometer funcionalidade que ainda não existe.
