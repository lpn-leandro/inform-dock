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

export const NOTES_STORAGE_KEY = "infodesk.tasks.v1";
export const MARKERS_STORAGE_KEY = "infodesk.markers.v1";
export const INITIALIZED_STORAGE_KEY = "infodesk.storage.initialized.v1";

export type StorageSnapshot = {
  notes: Task[];
  markers: Marker[];
  initialized: boolean;
  legacy: boolean;
  source: "sqlite" | "localStorage";
  discarded: number;
};

type RawSnapshot = {
  notes?: unknown;
  markers?: unknown;
  initialized?: boolean;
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

function loadLocalSnapshot(): StorageSnapshot {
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
        };
      }

      const legacy = readLegacy();
      const useLegacy = legacy.present;
      return {
        notes: cleanReferences(useLegacy ? legacy.notes : notes.tasks, legacy.markers),
        markers: useLegacy ? legacy.markers : markers.markers,
        initialized: false,
        legacy: useLegacy,
        source: "sqlite",
        discarded: notes.discarded + markers.discarded + (useLegacy ? legacy.discarded : 0),
      };
    } catch (error) {
      logger.error("Falha ao carregar o banco SQLite; usando localStorage.", error);
    }
  }

  return loadLocalSnapshot();
}

/** Exporta um backup JSON pelo diálogo nativo. Retorna o caminho salvo ou `null` se cancelado. */
export async function exportSnapshot(): Promise<string | null> {
  if (!isTauriRuntime()) {
    throw new Error("Exportação disponível apenas no aplicativo desktop.");
  }
  return invoke<string | null>("storage_export");
}

/** Importa um backup JSON pelo diálogo nativo. Retorna `null` se o usuário cancelar. */
export async function importSnapshot(): Promise<StorageSnapshot | null> {
  if (!isTauriRuntime()) {
    throw new Error("Importação disponível apenas no aplicativo desktop.");
  }

  const raw = await invoke<RawSnapshot | null>("storage_import");
  if (raw === null) return null;

  const notes = normalizeNotes(raw.notes ?? []);
  const markers = normalizeMarkers(raw.markers ?? []);
  return {
    notes: cleanReferences(notes.tasks, markers.markers),
    markers: markers.markers,
    initialized: raw.initialized ?? true,
    legacy: false,
    source: "sqlite",
    discarded: notes.discarded + markers.discarded,
  };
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
