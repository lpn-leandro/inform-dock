import type { ModuleDefinition, ModuleId, ModuleSettings } from "./modules.types";

/** Módulos implementados que podem ser ligados/desligados pelo usuário. */
export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  {
    id: "notes",
    name: "Notas",
    description: "Tarefas, marcadores, filtros e arquivo.",
  },
  {
    id: "giveaways",
    name: "Grátis",
    description: "Jogos e chaves de graça na Steam, Epic, GOG e outras lojas.",
  },
  {
    id: "focus",
    name: "Foco",
    description: "Timer Pomodoro de 25 minutos com pausas de 5.",
  },
];

/** Módulos planejados: aparecem na configuração, mas ainda não podem ser ativados. */
export const PLANNED_MODULES = [
  {
    id: "weather",
    name: "Clima",
    description: "Previsão do tempo para a cidade escolhida.",
  },
];

export function isModuleEnabled(modules: ModuleSettings | undefined, id: ModuleId): boolean {
  return modules?.[id] ?? true;
}
