export type Task = {
  id: string;
  title: string;
  heading?: string | null;
  done: boolean;
  createdAt: number;
  markerId?: string | null;
  archived?: boolean;
  position?: number | null;
};

export type Filter = "all" | "open" | "done" | "archived";

export type Sort = "open-first" | "manual" | "recent" | "oldest" | "alpha";

/** "all" | "none" (sem marcador) | id do marcador */
export type MarkerFilter = "all" | "none" | (string & {});
