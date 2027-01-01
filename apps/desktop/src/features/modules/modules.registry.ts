import type {
  ModuleDefinition,
  ModuleId,
  ModuleSettings,
  PlannedModuleDefinition,
} from "./modules.types";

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
export const PLANNED_MODULES: PlannedModuleDefinition[] = [
  {
    id: "reminders",
    name: "Lembretes & Prazos",
    description: "Lembretes com hora marcada, contagens regressivas e aviso automático.",
  },
  {
    id: "system",
    name: "Monitor do Sistema",
    description: "CPU, RAM, disco, GPU, rede e principais processos em tempo real.",
  },
  {
    id: "media",
    name: "Mídia & Áudio",
    description: "Controles de reprodução, volume e troca rápida de saída de áudio.",
  },
  {
    id: "tools",
    name: "Utilitários",
    description: "JSON, Base64/JWT, cores, UUID/senhas, timestamp Unix e fusos.",
  },
];

export function isModuleEnabled(modules: ModuleSettings | undefined, id: ModuleId): boolean {
  return modules?.[id] ?? true;
}
