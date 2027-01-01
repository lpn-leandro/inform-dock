import type { ModuleSettings } from "../modules/modules.types";
import type { UpdateMode } from "../updates/updates.types";

export type Side = "left" | "right" | "top" | "bottom";

export type Align = "top" | "bottom";

export type Theme = "editorial" | "glass";

export type ShortcutChoice = "ctrl_space" | "ctrl_shift_space" | "ctrl_alt_space" | "disabled";

export type SettingsTab = "general" | "notes" | "giveaways" | "modules";

/** "cursor" | "primary" | "rightmost" | "leftmost" | índice do monitor */
export type MonitorChoice = string | number;

/** "full" ou a altura em pixels lógicos */
export type PanelHeight = "full" | number;

export type MonitorInfo = {
  index: number;
  label: string;
  width: number;
  height: number;
  primary: boolean;
};

export type Settings = {
  side: Side;
  monitor: MonitorChoice;
  active_index: number | null;
  monitors: MonitorInfo[];
  height: PanelHeight;
  align: Align;
  available_height: number;
  thickness: number;
  /** Espessura personalizada (esquerda/direita); `null` usa o padrão. */
  custom_thickness: number | null;
  width: PanelHeight;
  offset: number;
  available_width: number;
  length: number;
  scale: number;
  autostart: boolean;
  /** Opacidade do fundo do painel (0.4 a 1.0). */
  opacity: number;
  theme: Theme;
  /** Atalho global que alterna o painel. */
  shortcut: ShortcutChoice;
  /** Módulos de topo habilitados. */
  modules: ModuleSettings;
  /** Versão do app em execução. */
  version: string;
  /** Ambiente: desenvolvimento ou versão instalada. */
  update_mode: UpdateMode;
  /** Repositório GitHub usado para atualizações (`owner/repo`). */
  update_repo: string;
};

export type PanelState = {
  open: boolean;
  side: Side;
};
