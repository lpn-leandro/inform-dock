import { describe, expect, it } from "vitest";
import { normalizeNotes, parseNotes, serializeNotes } from "./notes.schema";

describe("notes schema", () => {
  it("aceita o formato legado em array", () => {
    const result = normalizeNotes([{ id: "1", title: "uma", done: false, createdAt: 1 }]);
    expect(result.migrated).toBe(true);
    expect(result.discarded).toBe(0);
    expect(result.tasks).toHaveLength(1);
  });

  it("descarta entradas inválidas sem perder as válidas", () => {
    const result = normalizeNotes([
      { id: "1", title: "ok", done: true, createdAt: 1 },
      { id: "1", title: "duplicada", done: false, createdAt: 2 },
      { id: "", title: "sem id", done: false, createdAt: 3 },
      { id: "4", title: "sem data", done: false },
    ]);
    expect(result.tasks.map((task) => task.id)).toEqual(["1"]);
    expect(result.discarded).toBe(3);
  });

  it("lê o envelope versionado sem marcar migração", () => {
    const raw = serializeNotes([
      { id: "1", title: "uma", done: false, createdAt: 1, archived: true, position: 0 },
    ]);
    const result = parseNotes(raw);
    expect(result.migrated).toBe(false);
    expect(result.tasks[0].archived).toBe(true);
    expect(result.tasks[0].position).toBe(0);
  });

  it("descarta notas com position inválida", () => {
    const result = normalizeNotes([
      { id: "1", title: "ok", done: false, createdAt: 1, position: 2 },
      { id: "2", title: "negativa", done: false, createdAt: 1, position: -1 },
      { id: "3", title: "decimal", done: false, createdAt: 1, position: 1.5 },
    ]);
    expect(result.tasks.map((task) => task.id)).toEqual(["1"]);
    expect(result.discarded).toBe(2);
  });

  it("trata JSON corrompido como lista vazia", () => {
    expect(parseNotes("{nope").tasks).toEqual([]);
    expect(parseNotes("{nope").discarded).toBe(1);
  });
});
