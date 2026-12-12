import type { Filter, MarkerFilter, Sort, Task } from "./notes.types";

export type NoteStats = {
  done: number;
  total: number;
  percent: number;
};

export function getNoteStats(tasks: Task[]): NoteStats {
  const active = tasks.filter((task) => !task.archived);
  const done = active.filter((task) => task.done).length;
  return {
    done,
    total: active.length,
    percent: active.length ? Math.round((done / active.length) * 100) : 0,
  };
}

export function selectVisibleNotes(
  tasks: Task[],
  filter: Filter,
  markerFilter: MarkerFilter,
  sort: Sort,
): Task[] {
  let list = tasks;
  if (filter === "archived") {
    list = list.filter((task) => task.archived);
  } else {
    list = list.filter((task) => !task.archived);
    if (filter === "open") list = list.filter((task) => !task.done);
    else if (filter === "done") list = list.filter((task) => task.done);
  }

  if (markerFilter === "none") list = list.filter((task) => !task.markerId);
  else if (markerFilter !== "all") list = list.filter((task) => task.markerId === markerFilter);

  return [...list].sort((a, b) => {
    switch (sort) {
      case "recent":
        return b.createdAt - a.createdAt;
      case "oldest":
        return a.createdAt - b.createdAt;
      case "alpha":
        return a.title.localeCompare(b.title, "pt-BR");
      default:
        return Number(a.done) - Number(b.done) || b.createdAt - a.createdAt;
    }
  });
}
