import { describe, expect, it } from "vitest";
import { getNoteStats, reorderNotes, selectVisibleNotes } from "./notes.logic";
import type { Task } from "./notes.types";

const tasks: Task[] = [
  { id: "1", title: "Zebra", done: false, createdAt: 10, markerId: "a" },
  { id: "2", title: "alfa", done: true, createdAt: 20, markerId: null },
  { id: "3", title: "Beta", done: false, createdAt: 30 },
  { id: "4", title: "Arquivada", done: true, createdAt: 40, archived: true, markerId: "a" },
];

describe("selectVisibleNotes", () => {
  it("oculta arquivadas em todos os filtros ativos", () => {
    for (const filter of ["all", "open", "done"] as const) {
      const ids = selectVisibleNotes(tasks, filter, "all", "open-first").map((task) => task.id);
      expect(ids).not.toContain("4");
    }
  });

  it("mostra apenas arquivadas no filtro archived", () => {
    const ids = selectVisibleNotes(tasks, "archived", "all", "open-first").map((task) => task.id);
    expect(ids).toEqual(["4"]);
  });

  it("filtra por marcador e por ausência de marcador", () => {
    expect(selectVisibleNotes(tasks, "all", "a", "recent").map((task) => task.id)).toEqual(["1"]);
    expect(selectVisibleNotes(tasks, "all", "none", "recent").map((task) => task.id)).toEqual([
      "3",
      "2",
    ]);
  });

  it("ordena abertas primeiro e depois por recência", () => {
    expect(selectVisibleNotes(tasks, "all", "all", "open-first").map((task) => task.id)).toEqual([
      "3",
      "1",
      "2",
    ]);
  });

  it("ordena alfabeticamente ignorando caixa no pt-BR", () => {
    expect(selectVisibleNotes(tasks, "all", "all", "alpha").map((task) => task.title)).toEqual([
      "alfa",
      "Beta",
      "Zebra",
    ]);
  });

  it("não modifica a lista original", () => {
    const before = tasks.map((task) => task.id);
    selectVisibleNotes(tasks, "all", "all", "alpha");
    expect(tasks.map((task) => task.id)).toEqual(before);
  });

  it("respeita position na ordenação open-first e manual", () => {
    const positioned: Task[] = [
      { id: "a", title: "A", done: false, createdAt: 30, position: 2 },
      { id: "b", title: "B", done: true, createdAt: 20, position: 0 },
      { id: "c", title: "C", done: false, createdAt: 10, position: 1 },
    ];
    expect(
      selectVisibleNotes(positioned, "all", "all", "open-first").map((task) => task.id),
    ).toEqual(["c", "a", "b"]);
    expect(selectVisibleNotes(positioned, "all", "all", "manual").map((task) => task.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });
});

describe("reorderNotes", () => {
  it("move uma nota para cima e para baixo renumerando as posições", () => {
    const list: Task[] = [
      { id: "a", title: "A", done: false, createdAt: 30 },
      { id: "b", title: "B", done: false, createdAt: 20 },
      { id: "c", title: "C", done: false, createdAt: 10 },
    ];

    const movedUp = reorderNotes(list, "c", "a");
    expect(movedUp.map((task) => [task.id, task.position])).toEqual([
      ["c", 0],
      ["a", 1],
      ["b", 2],
    ]);

    const movedDown = reorderNotes(movedUp, "c", "b");
    expect(movedDown.map((task) => [task.id, task.position])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ]);
  });

  it("mantém a lista quando origem e destino são iguais ou inválidos", () => {
    expect(reorderNotes(tasks, "1", "1")).toBe(tasks);
    expect(reorderNotes(tasks, "missing", "1")).toBe(tasks);
    expect(reorderNotes(tasks, "1", "missing")).toBe(tasks);
  });
});

describe("getNoteStats", () => {
  it("ignora arquivadas no progresso", () => {
    expect(getNoteStats(tasks)).toEqual({ done: 1, total: 3, percent: 33 });
  });

  it("zera quando não há notas ativas", () => {
    expect(getNoteStats([{ ...tasks[3] }])).toEqual({ done: 0, total: 0, percent: 0 });
  });
});
