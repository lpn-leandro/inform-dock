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
];

/** Módulos planejados: aparecem na configuração, mas ainda não podem ser ativados. */
export const PLANNED_MODULES = [
  {
    id: "next",
    name: "Em breve",
    description: "Novos módulos aparecerão aqui conforme forem implementados.",
  },
];

export function isModuleEnabled(modules: ModuleSettings | undefined, id: ModuleId): boolean {
  return modules?.[id] ?? true;
}
