/** Identificadores dos módulos de topo. Novos módulos entram aqui e no backend. */
export type ModuleId = "notes" | "giveaways" | "focus";

/** Identificadores dos módulos planejados exibidos em Ajustes → Módulos. */
export type PlannedModuleId = "reminders" | "system" | "media" | "tools";

/** Estado persistido de cada módulo no `config.json`. */
export type ModuleSettings = Record<ModuleId, boolean>;

export type ModuleDefinition = {
  id: ModuleId;
  name: string;
  description: string;
};

export type PlannedModuleDefinition = {
  id: PlannedModuleId;
  name: string;
  description: string;
};
