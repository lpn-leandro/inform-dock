import { invoke } from "@tauri-apps/api/core";
import {
  normalizeMarkers,
  parseMarkers,
  serializeMarkers,
} from "../../features/markers/markers.schema";
import type { Marker } from "../../features/markers/markers.types";
import { normalizeNotes, parseNotes, serializeNotes } from "../../features/notes/notes.schema";
import type { Task } from "../../features/notes/notes.types";
import { logger } from "../lib/logger";
import { readLocalStorage, writeLocalStorage } from "./safe-storage";

export const NOTES_STORAGE_KEY = "informdock.tasks.v1";
export const MARKERS_STORAGE_KEY = "informdock.markers.v1";
export const INITIALIZED_STORAGE_KEY = "informdock.storage.initialized.v1";

export type StorageSnapshot = {
  notes: Task[];
  markers: Marker[];
  initialized: boolean;
  legacy: boolean;
  source: "sqlite" | "localStorage";
  discarded: number;
  degraded: boolean;
  error: string | null;
};

export type BackupInfo = {
  name: string;
  path: string;
  size: number;
  modified: number;
};

export type StorageDiagnostics = {
  path: string;
  exists: boolean;
  size: number;
  schemaVersion: number | null;
  notes: number | null;
  markers: number | null;
  integrity: string;
  backups: BackupInfo[];
  error: string | null;
};

export type ImportOutcome = {
  snapshot: StorageSnapshot;
  backup: string | null;
};

export type RestoreOutcome = {
  snapshot: StorageSnapshot;
  restoredFrom: string;
  safetyBackup: string | null;
};

type RawSnapshot = {
  notes?: unknown;
  markers?: unknown;
  initialized?: boolean;
};

type RawImport = {
  snapshot: RawSnapshot;
  backup?: string | null;
};

type RawRestore = {
  snapshot: RawSnapshot;
  restoredFrom?: string;
  safetyBackup?: string | null;
};

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function cleanReferences(notes: Task[], markers: Marker[]): Task[] {
  const markerIds = new Set(markers.map((marker) => marker.id));
  return notes.map((note) =>
    note.markerId && !markerIds.has(note.markerId) ? { ...note, markerId: null } : note,
  );
}

function readLegacy(): { notes: Task[]; markers: Marker[]; present: boolean; discarded: number } {
  const rawNotes = readLocalStorage(NOTES_STORAGE_KEY);
  const rawMarkers = readLocalStorage(MARKERS_STORAGE_KEY);
  const notes = parseNotes(rawNotes);
  const markers = parseMarkers(rawMarkers);
  return {
    notes: notes.tasks,
    markers: markers.markers,
    present: rawNotes !== null || rawMarkers !== null,
    discarded: notes.discarded + markers.discarded,
  };
}

function loadLocalSnapshot(degraded = false, error: string | null = null): StorageSnapshot {
  const initialized = readLocalStorage(INITIALIZED_STORAGE_KEY) === "1";
  if (initialized) {
    const notes = parseNotes(readLocalStorage(NOTES_STORAGE_KEY));
    const markers = parseMarkers(readLocalStorage(MARKERS_STORAGE_KEY));
    return {
      notes: cleanReferences(notes.tasks, markers.markers),
      markers: markers.markers,
      initialized: true,
      legacy: false,
      source: "localStorage",
      discarded: notes.discarded + markers.discarded,
      degraded,
      error,
    };
  }

  const legacy = readLegacy();
  return {
    notes: cleanReferences(legacy.notes, legacy.markers),
    markers: legacy.markers,
    initialized: false,
    legacy: legacy.present,
    source: "localStorage",
    discarded: legacy.discarded,
    degraded,
    error,
  };
}

export async function loadSnapshot(): Promise<StorageSnapshot> {
  if (isTauriRuntime()) {
    try {
      const raw = await invoke<RawSnapshot>("storage_load");
      const notes = normalizeNotes(raw.notes ?? []);
      const markers = normalizeMarkers(raw.markers ?? []);
      if (raw.initialized) {
        return {
          notes: cleanReferences(notes.tasks, markers.markers),
          markers: markers.markers,
          initialized: true,
          legacy: false,
          source: "sqlite",
          discarded: notes.discarded + markers.discarded,
          degraded: false,
          error: null,
        };
      }

      const legacy = readLegacy();
      const useLegacy = legacy.present;
      return {
        notes: cleanReferences(
          useLegacy ? legacy.notes : notes.tasks,
          useLegacy ? legacy.markers : markers.markers,
        ),
        markers: useLegacy ? legacy.markers : markers.markers,
        initialized: false,
        legacy: useLegacy,
        source: "sqlite",
        discarded: notes.discarded + markers.discarded + (useLegacy ? legacy.discarded : 0),
        degraded: false,
        error: null,
      };
    } catch (error) {
      logger.error("Falha ao carregar o banco SQLite; usando localStorage.", error);
      const message = error instanceof Error ? error.message : String(error);
      return loadLocalSnapshot(true, message);
    }
  }

  return loadLocalSnapshot();
}

function toStorageSnapshot(raw: RawSnapshot): StorageSnapshot {
  const notes = normalizeNotes(raw.notes ?? []);
  const markers = normalizeMarkers(raw.markers ?? []);
  return {
    notes: cleanReferences(notes.tasks, markers.markers),
    markers: markers.markers,
    initialized: raw.initialized ?? true,
    legacy: false,
    source: "sqlite",
    discarded: notes.discarded + markers.discarded,
    degraded: false,
    error: null,
  };
}

/** Exporta um backup JSON pelo diálogo nativo. Retorna o caminho salvo ou `null` se cancelado. */
export async function exportSnapshot(): Promise<string | null> {
  if (!isTauriRuntime()) {
    throw new Error("Exportação disponível apenas no aplicativo desktop.");
  }
  return invoke<string | null>("storage_export");
}

/** Importa um backup JSON pelo diálogo nativo. Retorna `null` se o usuário cancelar. */
export async function importSnapshot(): Promise<ImportOutcome | null> {
  if (!isTauriRuntime()) {
    throw new Error("Importação disponível apenas no aplicativo desktop.");
  }

  const raw = await invoke<RawImport | null>("storage_import");
  if (raw === null) return null;

  return {
    snapshot: toStorageSnapshot(raw.snapshot),
    backup: raw.backup ?? null,
  };
}

/** Restaura o backup SQLite válido mais recente da pasta de dados. */
export async function restoreSnapshot(): Promise<RestoreOutcome | null> {
  if (!isTauriRuntime()) {
    throw new Error("Restauração disponível apenas no aplicativo desktop.");
  }

  const raw = await invoke<RawRestore | null>("storage_restore_latest");
  if (raw === null) return null;

  return {
    snapshot: toStorageSnapshot(raw.snapshot),
    restoredFrom: raw.restoredFrom ?? "backup",
    safetyBackup: raw.safetyBackup ?? null,
  };
}

export async function loadDiagnostics(): Promise<StorageDiagnostics | null> {
  if (!isTauriRuntime()) return null;
  return invoke<StorageDiagnostics>("storage_diagnostics");
}

export async function openDataFolder(): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("A pasta de dados só existe no aplicativo desktop.");
  }
  return invoke<string>("storage_open_folder");
}

/** Confirmação com o diálogo nativo do sistema; usa `window.confirm` fora do desktop. */
export async function confirmAction(title: string, message: string): Promise<boolean> {
  if (!isTauriRuntime()) {
    return window.confirm(message);
  }
  return invoke<boolean>("confirm_action", { title, message });
}

export async function saveSnapshot(notes: Task[], markers: Marker[]): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("storage_save", { snapshot: { notes, markers } });
    writeLocalStorage(INITIALIZED_STORAGE_KEY, "1");
    return;
  }

  const notesWritten = writeLocalStorage(NOTES_STORAGE_KEY, serializeNotes(notes));
  const markersWritten = writeLocalStorage(MARKERS_STORAGE_KEY, serializeMarkers(markers));
  const flagWritten = writeLocalStorage(INITIALIZED_STORAGE_KEY, "1");
  if (!notesWritten || !markersWritten || !flagWritten) {
    throw new Error("Não foi possível gravar os dados no armazenamento local.");
  }
}
