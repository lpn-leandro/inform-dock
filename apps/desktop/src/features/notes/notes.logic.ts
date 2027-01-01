import type { Marker } from "../markers/markers.types";
import type { Filter, MarkerFilter, Sort, Task } from "./notes.types";

export type NoteStats = {
  done: number;
  total: number;
  percent: number;
};

export function compareByPosition(a: Task, b: Task): number {
  const aPos = a.position;
  const bPos = b.position;
  if (aPos != null && bPos != null) {
    if (aPos !== bPos) return aPos - bPos;
  } else if (aPos != null) {
    return -1;
  } else if (bPos != null) {
    return 1;
  }
  return b.createdAt - a.createdAt;
}

/**
 * Move a nota `sourceId` para a posição de `targetId` na ordem manual
 * e renumera as posições para inteiros contíguos a partir de 0.
 */
export function reorderNotes(tasks: Task[], sourceId: string, targetId: string): Task[] {
  if (sourceId === targetId) return tasks;
  const ordered = [...tasks].sort(compareByPosition);
  const sourceIndex = ordered.findIndex((task) => task.id === sourceId);
  const targetIndex = ordered.findIndex((task) => task.id === targetId);
  if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) return tasks;

  const [moved] = ordered.splice(sourceIndex, 1);
  ordered.splice(targetIndex, 0, moved);
  return ordered.map((task, index) => ({ ...task, position: index }));
}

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
  query = "",
  markersById?: Map<string, Marker>,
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

  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
  if (normalizedQuery) {
    list = list.filter((task) => {
      if (task.title.toLocaleLowerCase("pt-BR").includes(normalizedQuery)) return true;
      if (task.heading?.toLocaleLowerCase("pt-BR").includes(normalizedQuery)) return true;
      if (task.markerId && markersById) {
        const marker = markersById.get(task.markerId);
        if (marker?.name.toLocaleLowerCase("pt-BR").includes(normalizedQuery)) return true;
      }
      return false;
    });
  }

  return [...list].sort((a, b) => {
    switch (sort) {
      case "manual":
        return compareByPosition(a, b);
      case "recent":
        return b.createdAt - a.createdAt;
      case "oldest":
        return a.createdAt - b.createdAt;
      case "alpha":
        return (a.heading?.trim() || a.title).localeCompare(b.heading?.trim() || b.title, "pt-BR");
      default:
        return Number(a.done) - Number(b.done) || compareByPosition(a, b);
    }
  });
}
