import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serializeMarkers } from "../../features/markers/markers.schema";
import { serializeNotes } from "../../features/notes/notes.schema";
import {
  exportSnapshot,
  INITIALIZED_STORAGE_KEY,
  importSnapshot,
  loadSnapshot,
  MARKERS_STORAGE_KEY,
  NOTES_STORAGE_KEY,
  saveSnapshot,
} from "./snapshot.repository";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const invokeMock = vi.mocked(invoke);

type TauriWindow = Window & { __TAURI_INTERNALS__?: unknown };

function enableTauri() {
  (window as TauriWindow).__TAURI_INTERNALS__ = {};
}

function disableTauri() {
  delete (window as TauriWindow).__TAURI_INTERNALS__;
}

beforeEach(() => {
  window.localStorage.clear();
  invokeMock.mockReset();
  disableTauri();
});

afterEach(() => {
  disableTauri();
});

describe("loadSnapshot", () => {
  it("lê o SQLite e remove referências a marcadores inexistentes", async () => {
    enableTauri();
    invokeMock.mockResolvedValue({
      initialized: true,
      notes: [
        {
          id: "n1",
          title: "Nota",
          done: false,
          createdAt: 1,
          markerId: "missing",
          archived: false,
        },
      ],
      markers: [],
    });

    const snapshot = await loadSnapshot();

    expect(invokeMock).toHaveBeenCalledWith("storage_load");
    expect(snapshot.source).toBe("sqlite");
    expect(snapshot.initialized).toBe(true);
    expect(snapshot.notes[0].markerId).toBeNull();
  });

  it("migra o localStorage quando o SQLite ainda não foi inicializado", async () => {
    enableTauri();
    window.localStorage.setItem(
      NOTES_STORAGE_KEY,
      serializeNotes([{ id: "legacy", title: "Antiga", done: false, createdAt: 5 }]),
    );
    window.localStorage.setItem(
      MARKERS_STORAGE_KEY,
      serializeMarkers([{ id: "m1", name: "Casa", color: "#ff0000" }]),
    );
    invokeMock.mockResolvedValue({ initialized: false, notes: [], markers: [] });

    const snapshot = await loadSnapshot();

    expect(snapshot.legacy).toBe(true);
    expect(snapshot.notes.map((note) => note.id)).toEqual(["legacy"]);
    expect(snapshot.markers).toHaveLength(1);
  });

  it("cai para o localStorage quando o SQLite falha", async () => {
    enableTauri();
    window.localStorage.setItem(INITIALIZED_STORAGE_KEY, "1");
    window.localStorage.setItem(
      NOTES_STORAGE_KEY,
      serializeNotes([{ id: "local", title: "Local", done: true, createdAt: 9 }]),
    );
    invokeMock.mockRejectedValue(new Error("db offline"));

    const snapshot = await loadSnapshot();

    expect(snapshot.source).toBe("localStorage");
    expect(snapshot.notes[0].id).toBe("local");
  });
});

describe("saveSnapshot", () => {
  it("grava no SQLite e marca a inicialização", async () => {
    enableTauri();
    invokeMock.mockResolvedValue(undefined);

    await saveSnapshot(
      [{ id: "n1", title: "Nota", done: false, createdAt: 1 }],
      [{ id: "m1", name: "Casa", color: "#ff0000" }],
    );

    expect(invokeMock).toHaveBeenCalledWith("storage_save", {
      snapshot: {
        notes: [{ id: "n1", title: "Nota", done: false, createdAt: 1 }],
        markers: [{ id: "m1", name: "Casa", color: "#ff0000" }],
      },
    });
    expect(window.localStorage.getItem(INITIALIZED_STORAGE_KEY)).toBe("1");
  });
});

describe("backup", () => {
  it("exporta usando o diálogo nativo", async () => {
    enableTauri();
    invokeMock.mockResolvedValue("C:\\backup.json");

    await expect(exportSnapshot()).resolves.toBe("C:\\backup.json");
    expect(invokeMock).toHaveBeenCalledWith("storage_export");
  });

  it("normaliza o snapshot importado", async () => {
    enableTauri();
    invokeMock.mockResolvedValue({
      initialized: true,
      notes: [
        {
          id: "n1",
          title: "Importada",
          done: false,
          createdAt: 1,
          markerId: "m1",
          archived: false,
        },
      ],
      markers: [{ id: "m1", name: "Casa", color: "#ff0000" }],
    });

    const snapshot = await importSnapshot();

    expect(snapshot?.notes[0].title).toBe("Importada");
    expect(snapshot?.markers[0].name).toBe("Casa");
    expect(snapshot?.source).toBe("sqlite");
  });

  it("retorna null quando o usuário cancela a importação", async () => {
    enableTauri();
    invokeMock.mockResolvedValue(null);

    await expect(importSnapshot()).resolves.toBeNull();
  });

  it("recusa backup fora do aplicativo desktop", async () => {
    await expect(exportSnapshot()).rejects.toThrow("aplicativo desktop");
    await expect(importSnapshot()).rejects.toThrow("aplicativo desktop");
  });
});
