import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorageSnapshot } from "../../shared/storage/snapshot.repository";
import {
  confirmAction,
  exportSnapshot,
  importSnapshot,
  loadDiagnostics,
  loadSnapshot,
  openDataFolder,
  restoreSnapshot,
  saveSnapshot,
} from "../../shared/storage/snapshot.repository";
import { useNotesData } from "./useNotesData";

vi.mock("../../shared/storage/snapshot.repository", () => ({
  loadSnapshot: vi.fn(),
  saveSnapshot: vi.fn(),
  exportSnapshot: vi.fn(),
  importSnapshot: vi.fn(),
  restoreSnapshot: vi.fn(),
  loadDiagnostics: vi.fn(),
  openDataFolder: vi.fn(),
  confirmAction: vi.fn(),
}));

const loadMock = vi.mocked(loadSnapshot);
const saveMock = vi.mocked(saveSnapshot);
const exportMock = vi.mocked(exportSnapshot);
const importMock = vi.mocked(importSnapshot);
const restoreMock = vi.mocked(restoreSnapshot);
const diagnosticsMock = vi.mocked(loadDiagnostics);
const openFolderMock = vi.mocked(openDataFolder);
const confirmMock = vi.mocked(confirmAction);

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
    degraded: false,
    error: null,
    ...overrides,
  };
}

beforeEach(() => {
  loadMock.mockReset();
  saveMock.mockReset();
  exportMock.mockReset();
  importMock.mockReset();
  restoreMock.mockReset();
  diagnosticsMock.mockReset();
  openFolderMock.mockReset();
  confirmMock.mockReset();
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
    importMock.mockResolvedValue({
      snapshot: snapshot({
        notes: [{ id: "imported", title: "Importada", done: false, createdAt: 3 }],
        markers: [],
      }),
      backup: "C:\\dados\\info-desk.pre-import-1.sqlite",
    });

    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    await act(async () => {
      await expect(result.current.exportData()).resolves.toBe("C:\\backup.json");
    });

    let summary: { notes: number; markers: number; backup: string | null } | null = null;
    await act(async () => {
      summary = await result.current.importData();
    });

    expect(summary).toEqual({
      notes: 1,
      markers: 0,
      backup: "C:\\dados\\info-desk.pre-import-1.sqlite",
    });
    expect(result.current.tasks.map((task) => task.id)).toEqual(["imported"]);
  });

  it("sinaliza estado degradado quando o banco falha", async () => {
    loadMock.mockResolvedValue(
      snapshot({
        degraded: true,
        error: "database disk image is malformed",
        source: "localStorage",
        notes: [{ id: "local", title: "Local", done: false, createdAt: 1 }],
        markers: [],
      }),
    );

    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(result.current.storageDegraded).toBe(true);
    expect(result.current.storageError).toContain("banco de dados");

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("restaura um backup e expõe diagnóstico e pasta de dados", async () => {
    restoreMock.mockResolvedValue({
      snapshot: snapshot({
        notes: [{ id: "restored", title: "Restaurada", done: false, createdAt: 4 }],
        markers: [],
      }),
      restoredFrom: "info-desk.backup-v1-1.sqlite",
      safetyBackup: "C:\\dados\\info-desk.before-restore-2.sqlite",
    });
    diagnosticsMock.mockResolvedValue({
      path: "C:\\dados\\info-desk.sqlite",
      exists: true,
      size: 4096,
      schemaVersion: 1,
      notes: 1,
      markers: 0,
      integrity: "ok",
      backups: [],
      error: null,
    });
    openFolderMock.mockResolvedValue("C:\\dados");
    confirmMock.mockResolvedValue(true);

    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let restored: { notes: number; markers: number } | null = null;
    await act(async () => {
      restored = await result.current.restoreData();
    });

    expect(restored).toMatchObject({ notes: 1, markers: 0 });
    expect(result.current.tasks.map((task) => task.id)).toEqual(["restored"]);

    await expect(result.current.getDiagnostics()).resolves.toMatchObject({ integrity: "ok" });
    await expect(result.current.revealDataFolder()).resolves.toBe("C:\\dados");
    await expect(result.current.confirm("Título", "Mensagem")).resolves.toBe(true);
  });

  it("salva imediatamente quando flush é chamado antes do debounce", async () => {
    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    saveMock.mockClear();
    act(() => result.current.addNote("Nota urgente"));
    expect(saveMock).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.flush();
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock.mock.calls[0][0][0].title).toBe("Nota urgente");
  });

  it("reordena notas, mantém nova nota no topo e persiste posições", async () => {
    loadMock.mockResolvedValue(
      snapshot({
        notes: [
          { id: "n1", title: "Primeira", done: false, createdAt: 3 },
          { id: "n2", title: "Segunda", done: false, createdAt: 2 },
          { id: "n3", title: "Terceira", done: false, createdAt: 1 },
        ],
      }),
    );

    const { result } = renderHook(() => useNotesData());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    saveMock.mockClear();
    act(() => result.current.moveNote("n3", "n1"));
    expect(result.current.tasks.map((task) => [task.id, task.position])).toEqual([
      ["n3", 0],
      ["n1", 1],
      ["n2", 2],
    ]);

    act(() => result.current.addNote("Nova no topo"));
    expect(result.current.tasks.map((task) => [task.title, task.position])).toEqual([
      ["Nova no topo", 0],
      ["Terceira", 1],
      ["Primeira", 2],
      ["Segunda", 3],
    ]);

    await act(async () => {
      await result.current.flush();
    });
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock.mock.calls[0][0].map((task) => task.position)).toEqual([0, 1, 2, 3]);
  });
});
