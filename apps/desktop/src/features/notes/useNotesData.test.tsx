import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorageSnapshot } from "../../shared/storage/snapshot.repository";
import {
  exportSnapshot,
  importSnapshot,
  loadSnapshot,
  saveSnapshot,
} from "../../shared/storage/snapshot.repository";
import { useNotesData } from "./useNotesData";

vi.mock("../../shared/storage/snapshot.repository", () => ({
  loadSnapshot: vi.fn(),
  saveSnapshot: vi.fn(),
  exportSnapshot: vi.fn(),
  importSnapshot: vi.fn(),
}));

const loadMock = vi.mocked(loadSnapshot);
const saveMock = vi.mocked(saveSnapshot);
const exportMock = vi.mocked(exportSnapshot);
const importMock = vi.mocked(importSnapshot);

function snapshot(overrides: Partial<StorageSnapshot> = {}): StorageSnapshot {
  return {
    notes: [
      { id: "n1", title: "Primeira", done: false, createdAt: 2 },
      { id: "n2", title: "Segunda", done: true, createdAt: 1 },
    ],
    markers: [{ id: "m1", name: "Casa", color: "#ff0000" }],
    initialized: true,
    legacy: false,
    source: "sqlite",
    discarded: 0,
    ...overrides,
  };
}

beforeEach(() => {
  loadMock.mockReset();
  saveMock.mockReset();
  exportMock.mockReset();
  importMock.mockReset();
  saveMock.mockResolvedValue(undefined);
  loadMock.mockResolvedValue(snapshot());
});

describe("useNotesData", () => {
  it("hidrata a partir do snapshot salvo", async () => {
    const { result } = renderHook(() => useNotesData());

    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(result.current.tasks).toHaveLength(2);
    expect(result.current.markers).toHaveLength(1);
    expect(result.current.markersById.get("m1")?.name).toBe("Casa");
  });

  it("usa as notas iniciais quando não há dados", async () => {
    loadMock.mockResolvedValue(snapshot({ notes: [], markers: [], initialized: false }));

    const { result } = renderHook(() => useNotesData());

    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.tasks.length).toBeGreaterThan(0);
  });

  it("adiciona, alterna, arquiva, marca e remove notas", async () => {
    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    act(() => result.current.addNote("  Nova nota  "));
    expect(result.current.tasks[0].title).toBe("Nova nota");

    const added = result.current.tasks[0];
    act(() => result.current.toggleNote(added.id));
    expect(result.current.tasks.find((task) => task.id === added.id)?.done).toBe(true);

    act(() => result.current.assignMarker(new Set([added.id]), "m1"));
    expect(result.current.tasks.find((task) => task.id === added.id)?.markerId).toBe("m1");

    act(() => result.current.setArchived(new Set([added.id]), true));
    expect(result.current.tasks.find((task) => task.id === added.id)?.archived).toBe(true);

    act(() => result.current.removeNotes(new Set([added.id])));
    expect(result.current.tasks.some((task) => task.id === added.id)).toBe(false);
  });

  it("valida marcadores duplicados e limpa referências ao excluir", async () => {
    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    const duplicate = result.current.addMarker("casa", "#00ff00");
    expect(duplicate.ok).toBe(false);

    const created = result.current.addMarker("Trabalho", "#00ff00");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    act(() => result.current.assignMarker(new Set(["n1"]), created.marker.id));
    act(() => result.current.removeMarker(created.marker.id));

    expect(result.current.markers.some((marker) => marker.id === created.marker.id)).toBe(false);
    expect(result.current.tasks.find((task) => task.id === "n1")?.markerId).toBeNull();
  });

  it("exporta e importa backups", async () => {
    exportMock.mockResolvedValue("C:\\backup.json");
    importMock.mockResolvedValue(
      snapshot({
        notes: [{ id: "imported", title: "Importada", done: false, createdAt: 3 }],
        markers: [],
      }),
    );

    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    await act(async () => {
      await expect(result.current.exportData()).resolves.toBe("C:\\backup.json");
    });

    let summary: { notes: number; markers: number } | null = null;
    await act(async () => {
      summary = await result.current.importData();
    });

    expect(summary).toEqual({ notes: 1, markers: 0 });
    expect(result.current.tasks.map((task) => task.id)).toEqual(["imported"]);
  });
});
