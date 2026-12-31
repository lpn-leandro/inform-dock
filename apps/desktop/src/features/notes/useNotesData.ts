import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logger } from "../../shared/lib/logger";
import type { StorageDiagnostics } from "../../shared/storage/snapshot.repository";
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
import { isMarkerNameTaken, markerSchema } from "../markers/markers.schema";
import type { Marker } from "../markers/markers.types";
import { compareByPosition, reorderNotes } from "./notes.logic";
import { seedNotes } from "./notes.seed";
import type { Task } from "./notes.types";

export type MarkerMutationResult = { ok: true; marker: Marker } | { ok: false; error: string };
export type ImportResult = { notes: number; markers: number; backup: string | null };
export type RestoreResult = {
  notes: number;
  markers: number;
  restoredFrom: string;
  safetyBackup: string | null;
};

const SAVE_DEBOUNCE_MS = 250;

export function useNotesData() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageDegraded, setStorageDegraded] = useState(false);

  const storageDegradedRef = useRef(storageDegraded);
  storageDegradedRef.current = storageDegraded;

  const latestRef = useRef({ tasks, markers });
  latestRef.current = { tasks, markers };

  const pendingSaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
  }, []);

  const persistSnapshot = useCallback(async (nextTasks: Task[], nextMarkers: Marker[]) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (!pendingSaveRef.current) return;
    pendingSaveRef.current = false;
    try {
      await saveSnapshot(nextTasks, nextMarkers);
      setStorageError((current) => (storageDegradedRef.current ? current : null));
    } catch (error: unknown) {
      pendingSaveRef.current = true;
      logger.error("Falha ao salvar notas.", error);
      setStorageError("Não foi possível salvar as notas. Verifique o armazenamento.");
    }
  }, []);

  const persistNow = useCallback(() => {
    const { tasks: currentTasks, markers: currentMarkers } = latestRef.current;
    return persistSnapshot(currentTasks, currentMarkers);
  }, [persistSnapshot]);

  useEffect(() => {
    let cancelled = false;

    loadSnapshot()
      .then((snapshot) => {
        if (cancelled) return;
        const nextNotes = !snapshot.initialized && !snapshot.legacy ? seedNotes() : snapshot.notes;
        // Só persiste automaticamente na hidratação se for migração legada ou seed inicial saudável.
        dirtyRef.current = !snapshot.degraded && !snapshot.initialized;
        setTasks(nextNotes);
        setMarkers(snapshot.markers);
        setHydrated(true);
        setStorageDegraded(snapshot.degraded);
        if (snapshot.degraded) {
          setStorageError(
            "O banco de dados não pôde ser aberto. Os dados foram carregados do armazenamento local. Abra os Ajustes para diagnosticar ou restaurar um backup.",
          );
        }
        if (snapshot.discarded > 0) {
          logger.warn(`${snapshot.discarded} registro(s) inválido(s) descartado(s).`);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        logger.error("Falha ao carregar notas.", error);
        setStorageDegraded(true);
        setStorageError(
          "Não foi possível carregar as notas. Usando dados iniciais. Abra os Ajustes para diagnosticar o armazenamento.",
        );
        dirtyRef.current = false;
        setTasks(seedNotes());
        setMarkers([]);
        setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !dirtyRef.current) return;
    pendingSaveRef.current = true;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void persistSnapshot(tasks, markers);
    }, SAVE_DEBOUNCE_MS);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [tasks, markers, hydrated, persistSnapshot]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (pendingSaveRef.current) {
        void persistNow();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [persistNow]);

  const addNote = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      markDirty();
      setTasks((current) => {
        const created: Task = {
          id: crypto.randomUUID(),
          title: trimmed,
          done: false,
          createdAt: Date.now(),
        };
        const hasManualOrder = current.some((task) => task.position != null);
        if (!hasManualOrder) return [created, ...current];
        return [created, ...[...current].sort(compareByPosition)].map((task, index) => ({
          ...task,
          position: index,
        }));
      });
    },
    [markDirty],
  );

  const moveNote = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      markDirty();
      setTasks((current) => reorderNotes(current, sourceId, targetId));
    },
    [markDirty],
  );

  const toggleNote = useCallback(
    (id: string) => {
      markDirty();
      setTasks((current) =>
        current.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
      );
    },
    [markDirty],
  );

  const removeNotes = useCallback(
    (ids: Set<string>) => {
      markDirty();
      setTasks((current) => current.filter((task) => !ids.has(task.id)));
    },
    [markDirty],
  );

  const setDone = useCallback(
    (ids: Set<string>, done: boolean) => {
      markDirty();
      setTasks((current) => current.map((task) => (ids.has(task.id) ? { ...task, done } : task)));
    },
    [markDirty],
  );

  const setArchived = useCallback(
    (ids: Set<string>, archived: boolean) => {
      markDirty();
      setTasks((current) =>
        current.map((task) => (ids.has(task.id) ? { ...task, archived } : task)),
      );
    },
    [markDirty],
  );

  const toggleArchive = useCallback(
    (id: string) => {
      markDirty();
      setTasks((current) =>
        current.map((task) => (task.id === id ? { ...task, archived: !task.archived } : task)),
      );
    },
    [markDirty],
  );

  const assignMarker = useCallback(
    (ids: Set<string>, markerId: string | null) => {
      markDirty();
      setTasks((current) =>
        current.map((task) => (ids.has(task.id) ? { ...task, markerId } : task)),
      );
    },
    [markDirty],
  );

  const updateNoteHeading = useCallback(
    (id: string, heading: string | null) => {
      const normalized = heading?.trim().slice(0, 200) || null;
      markDirty();
      setTasks((current) =>
        current.map((task) => (task.id === id ? { ...task, heading: normalized } : task)),
      );
    },
    [markDirty],
  );

  const updateNoteTitle = useCallback(
    (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      markDirty();
      setTasks((current) =>
        current.map((task) => (task.id === id ? { ...task, title: trimmed } : task)),
      );
    },
    [markDirty],
  );

  const addMarker = useCallback(
    (name: string, color: string): MarkerMutationResult => {
      const parsed = markerSchema.safeParse({ id: crypto.randomUUID(), name, color });
      if (!parsed.success) {
        return { ok: false, error: "Informe um nome e uma cor hexadecimal válida." };
      }
      if (isMarkerNameTaken(markers, parsed.data.name)) {
        return { ok: false, error: "Já existe um marcador com esse nome." };
      }
      markDirty();
      setMarkers((current) => [...current, parsed.data]);
      return { ok: true, marker: parsed.data };
    },
    [markers, markDirty],
  );

  const updateMarker = useCallback(
    (id: string, name: string, color: string): MarkerMutationResult => {
      const parsed = markerSchema.safeParse({ id, name, color });
      if (!parsed.success) {
        return { ok: false, error: "Informe um nome e uma cor hexadecimal válida." };
      }
      if (isMarkerNameTaken(markers, parsed.data.name, id)) {
        return { ok: false, error: "Já existe um marcador com esse nome." };
      }
      markDirty();
      setMarkers((current) =>
        current.map((marker) => (marker.id === id ? { ...marker, ...parsed.data } : marker)),
      );
      return { ok: true, marker: parsed.data };
    },
    [markers, markDirty],
  );

  const removeMarker = useCallback(
    (id: string) => {
      markDirty();
      setMarkers((current) => current.filter((marker) => marker.id !== id));
      setTasks((current) =>
        current.map((task) => (task.markerId === id ? { ...task, markerId: null } : task)),
      );
    },
    [markDirty],
  );

  const exportData = useCallback(async (): Promise<string | null> => {
    return exportSnapshot();
  }, []);

  const importData = useCallback(async (): Promise<ImportResult | null> => {
    const outcome = await importSnapshot();
    if (outcome === null) return null;
    const { snapshot } = outcome;
    dirtyRef.current = false;
    pendingSaveRef.current = false;
    setTasks(snapshot.notes);
    setMarkers(snapshot.markers);
    setStorageError(null);
    setStorageDegraded(false);
    window.dispatchEvent(new Event("informdock:claims-changed"));
    if (snapshot.discarded > 0) {
      logger.warn(`${snapshot.discarded} registro(s) inválido(s) descartado(s) no backup.`);
    }
    return {
      notes: snapshot.notes.length,
      markers: snapshot.markers.length,
      backup: outcome.backup,
    };
  }, []);

  const restoreData = useCallback(async (): Promise<RestoreResult | null> => {
    const outcome = await restoreSnapshot();
    if (outcome === null) return null;
    const { snapshot } = outcome;
    dirtyRef.current = false;
    pendingSaveRef.current = false;
    setTasks(snapshot.notes);
    setMarkers(snapshot.markers);
    setStorageError(null);
    setStorageDegraded(false);
    window.dispatchEvent(new Event("informdock:claims-changed"));
    return {
      notes: snapshot.notes.length,
      markers: snapshot.markers.length,
      restoredFrom: outcome.restoredFrom,
      safetyBackup: outcome.safetyBackup,
    };
  }, []);

  const getDiagnostics = useCallback((): Promise<StorageDiagnostics | null> => {
    return loadDiagnostics();
  }, []);

  const revealDataFolder = useCallback((): Promise<string> => {
    return openDataFolder();
  }, []);

  const confirm = useCallback((title: string, message: string): Promise<boolean> => {
    return confirmAction(title, message);
  }, []);

  const markersById = useMemo(
    () => new Map(markers.map((marker) => [marker.id, marker])),
    [markers],
  );

  return {
    tasks,
    markers,
    markersById,
    hydrated,
    storageError,
    storageDegraded,
    addNote,
    moveNote,
    toggleNote,
    removeNotes,
    setDone,
    setArchived,
    toggleArchive,
    assignMarker,
    updateNoteHeading,
    updateNoteTitle,
    addMarker,
    updateMarker,
    removeMarker,
    exportData,
    importData,
    restoreData,
    getDiagnostics,
    revealDataFolder,
    confirm,
    flush: persistNow,
  };
}
