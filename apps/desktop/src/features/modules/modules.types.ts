/** Identificadores dos módulos de topo. Novos módulos entram aqui e no backend. */
export type ModuleId = "notes" | "giveaways" | "focus";

/** Estado persistido de cada módulo no `config.json`. */
export type ModuleSettings = Record<ModuleId, boolean>;

export type ModuleDefinition = {
  id: ModuleId;
  name: string;
  description: string;
};
