export type Marker = {
  id: string;
  name: string;
  color: string;
};

export type Task = {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  markerId?: string | null;
  archived?: boolean;
};

export type Filter = "all" | "open" | "done" | "archived";

export type Sort = "open-first" | "recent" | "oldest" | "alpha";

/** "all" | "none" (sem marcador) | id do marcador */
export type MarkerFilter = "all" | "none" | (string & {});

export type Side = "left" | "right" | "top" | "bottom";

export type Align = "top" | "bottom";

export type Theme = "editorial" | "glass";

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
  width: PanelHeight;
  offset: number;
  available_width: number;
  length: number;
  scale: number;
  autostart: boolean;
  /** Opacidade do fundo do painel (0.4 a 1.0). */
  opacity: number;
  theme: Theme;
};
