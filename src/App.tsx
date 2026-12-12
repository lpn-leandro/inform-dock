import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import "./App.css";
import type { Filter, Marker, MarkerFilter, MonitorChoice, Settings, Side, Sort, Task, Theme } from "./types";

const STORAGE_KEY = "infodesk.tasks.v1";
const MARKERS_KEY = "infodesk.markers.v1";

const seed = (): Task[] => {
  const now = Date.now();
  return [
    { id: "seed-1", title: "Definir as funcionalidades do Info Desk", done: false, createdAt: now - 3000 },
    { id: "seed-2", title: "Testar o atalho Ctrl+Space", done: false, createdAt: now - 2000 },
    { id: "seed-3", title: "Validar o protótipo do painel lateral", done: true, createdAt: now - 1000 },
  ];
};

function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return seed();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Task[]) : [];
  } catch {
    return [];
  }
}

function loadMarkers(): Marker[] {
  try {
    const raw = localStorage.getItem(MARKERS_KEY);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (marker): marker is Marker =>
        typeof marker?.id === "string" &&
        typeof marker?.name === "string" &&
        typeof marker?.color === "string",
    );
  } catch {
    return [];
  }
}

function formatToday(): string {
  const text = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "open", label: "Abertas" },
  { id: "done", label: "Feitas" },
  { id: "archived", label: "Arquivadas" },
];

const THEMES: { id: Theme; label: string; hint: string }[] = [
  { id: "editorial", label: "Editorial", hint: "mono, réguas de 1px" },
  { id: "glass", label: "Vidro escuro", hint: "cartões de vidro arredondados" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "open-first", label: "Abertas primeiro" },
  { id: "recent", label: "Mais recentes" },
  { id: "oldest", label: "Mais antigas" },
  { id: "alpha", label: "A–Z" },
];

type PanelState = { open: boolean; side: Side };
type MarkerPickerState = { kind: "task"; taskId: string } | { kind: "bulk" } | null;

export default function App() {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<Side>("right");
  const [view, setView] = useState<"tasks" | "settings">("tasks");
  const [settings, setSettings] = useState<Settings | null>(null);
  const customHeight = typeof settings?.height === "number" ? settings.height : null;
  const customWidth = typeof settings?.width === "number" ? settings.width : null;
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [markers, setMarkers] = useState<Marker[]>(loadMarkers);
  const [filter, setFilter] = useState<Filter>("all");
  const [markerFilter, setMarkerFilter] = useState<MarkerFilter>("all");
  const [sort, setSort] = useState<Sort>("open-first");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [markerPicker, setMarkerPicker] = useState<MarkerPickerState>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [newMarkerName, setNewMarkerName] = useState("");
  const [newMarkerColor, setNewMarkerColor] = useState("#b45a4f");
  const [editingMarker, setEditingMarker] = useState<string | null>(null);
  const [editMarkerName, setEditMarkerName] = useState("");
  const [editMarkerColor, setEditMarkerColor] = useState("#b45a4f");
  const [settingsTab, setSettingsTab] = useState<"general" | "notes">("general");
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const apply = (state: PanelState) => {
      setOpen(state.open);
      setSide(state.side);
    };
    invoke<PanelState>("panel_state").then(apply).catch(() => {});
    const unlisten = listen<PanelState>("panel:state", (event) => apply(event.payload));
    return () => {
      unlisten.then((off) => off());
    };
  }, []);

  const refreshSettings = useCallback(() => {
    invoke<Settings>("get_settings")
      .then((next) => {
        setSettings(next);
        setSide(next.side);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const value = settings?.opacity ?? 0.94;
    document.documentElement.style.setProperty("--panel-alpha", String(value));
  }, [settings?.opacity]);

  useEffect(() => {
    if (view === "settings") refreshSettings();
  }, [view, refreshSettings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(MARKERS_KEY, JSON.stringify(markers));
  }, [markers]);

  useEffect(() => {
    if (!open) {
      setMarkerPicker(null);
      setFiltersOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!confirmBulkDelete) return;
    const timer = window.setTimeout(() => setConfirmBulkDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmBulkDelete]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (markerPicker) {
          setMarkerPicker(null);
          return;
        }
        if (filtersOpen) {
          setFiltersOpen(false);
          return;
        }
        if (view === "settings" && editingMarker) {
          setEditingMarker(null);
          setEditMarkerName("");
          return;
        }
        if (view === "settings") {
          setView("tasks");
          return;
        }
        void invoke("panel_close");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, markerPicker, filtersOpen, editingMarker]);

  const applySettings = useCallback(
    (nextSide: Side, monitor: MonitorChoice) => {
      setSettings((current) =>
        current ? { ...current, side: nextSide, monitor, active_index: typeof monitor === "number" ? monitor : current.active_index } : current,
      );
      setSide(nextSide);
      invoke("set_settings", { side: nextSide, monitor })
        .then(refreshSettings)
        .catch(refreshSettings);
    },
    [refreshSettings],
  );

  const MIN_HEIGHT = 220;
  const MIN_WIDTH = 320;

  const applyHeight = useCallback(
    (height: number | null) => {
      const align = settings?.align ?? "top";
      const isHorizontal = side === "top" || side === "bottom";
      const fallback = isHorizontal
        ? Math.round(settings?.thickness ?? 380)
        : Math.round((settings?.available_height ?? 1080) * 0.72);
      const value = height === null ? null : Math.max(MIN_HEIGHT, Math.round(height || fallback));
      setSettings((current) => (current ? { ...current, height: value === null ? "full" : value } : current));
      invoke("set_panel_height", { height: value, align, persist: true })
        .then(refreshSettings)
        .catch(refreshSettings);
    },
    [settings, side, refreshSettings],
  );

  const applyWidth = useCallback(
    (width: number | null) => {
      if (!settings) return;
      const available = settings.available_width || 1920;

      if (width === null) {
        setSettings((current) => (current ? { ...current, width: "full", offset: 0 } : current));
        invoke("set_panel_span", { width: null, offset: 0, persist: true })
          .then(refreshSettings)
          .catch(refreshSettings);
        return;
      }

      const value = Math.round(Math.min(Math.max(width, MIN_WIDTH), available));
      let offset = settings.offset;
      if (customWidth === null) offset = Math.max(0, (available - value) / 2);
      offset = Math.round(Math.min(Math.max(offset, 0), Math.max(0, available - value)));

      setSettings((current) => (current ? { ...current, width: value, offset } : current));
      invoke("set_panel_span", { width: value, offset, persist: true })
        .then(refreshSettings)
        .catch(refreshSettings);
    },
    [settings, customWidth, refreshSettings],
  );

  const applyOpacity = useCallback((value: number, persist: boolean) => {
    const next = Math.min(1, Math.max(0.4, value));
    setSettings((current) => (current ? { ...current, opacity: next } : current));
    document.documentElement.style.setProperty("--panel-alpha", String(next));
    void invoke("set_panel_opacity", { opacity: next, persist }).catch(() => {});
  }, []);

  const applyTheme = useCallback(
    (theme: Theme) => {
      setSettings((current) => (current ? { ...current, theme } : current));
      void invoke("set_theme", { theme }).catch(refreshSettings);
    },
    [refreshSettings],
  );

  /** "up"/"down" redimensionam altura; "left"/"right" redimensionam a largura. */
  type SizeMode = "up" | "down" | "left" | "right";

  const sizeDrag = useRef<{
    axis: "x" | "y";
    mode: SizeMode;
    startX: number;
    startY: number;
    startValue: number;
    startOffset: number;
    value: number;
    offset: number;
    scale: number;
  } | null>(null);

  const beginSize = (axis: "x" | "y", mode: SizeMode) => (event: React.PointerEvent<HTMLDivElement>) => {
    if (!settings) return;
    const startValue = axis === "y" ? customHeight : customWidth;
    if (startValue === null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    sizeDrag.current = {
      axis,
      mode,
      startX: event.screenX,
      startY: event.screenY,
      startValue,
      startOffset: settings.offset,
      value: startValue,
      offset: settings.offset,
      scale: settings.scale || 1,
    };
  };

  const moveSize = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = sizeDrag.current;
    if (!drag || !settings) return;
    const scale = drag.scale || 1;

    if (drag.axis === "y") {
      const delta = (event.screenY - drag.startY) / scale;
      const raw = drag.mode === "down" ? drag.startValue + delta : drag.startValue - delta;
      const next = Math.round(Math.min(Math.max(raw, MIN_HEIGHT), settings.available_height));
      if (next === drag.value) return;
      drag.value = next;
      setSettings((current) => (current ? { ...current, height: next } : current));
      void invoke("set_panel_height", { height: next, align: settings.align, persist: false });
      return;
    }

    const delta = (event.screenX - drag.startX) / scale;
    const available = settings.available_width || 1920;
    let width = drag.mode === "right" ? drag.startValue + delta : drag.startValue - delta;
    let offset = drag.mode === "right" ? drag.startOffset : drag.startOffset + delta;
    width = Math.round(Math.min(Math.max(width, MIN_WIDTH), available));
    offset = Math.round(Math.min(Math.max(offset, 0), Math.max(0, available - width)));
    if (width === drag.value && offset === drag.offset) return;
    drag.value = width;
    drag.offset = offset;
    setSettings((current) => (current ? { ...current, width, offset } : current));
    void invoke("set_panel_span", { width, offset, persist: false });
  };

  const endSize = () => {
    const drag = sizeDrag.current;
    if (!drag) return;
    sizeDrag.current = null;
    const call =
      drag.axis === "y"
        ? invoke("set_panel_height", { height: drag.value, align: settings?.align ?? "top", persist: true })
        : invoke("set_panel_span", { width: drag.value, offset: drag.offset, persist: true });
    void call.then(refreshSettings).catch(refreshSettings);
  };

  const moveDrag = useRef<{ startX: number; startOffset: number; offset: number; scale: number } | null>(
    null,
  );

  const beginMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!settings || customWidth === null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    moveDrag.current = {
      startX: event.screenX,
      startOffset: settings.offset,
      offset: settings.offset,
      scale: settings.scale || 1,
    };
  };

  const moveMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = moveDrag.current;
    if (!drag || !settings || customWidth === null) return;
    const available = settings.available_width || 1920;
    const delta = (event.screenX - drag.startX) / (drag.scale || 1);
    const max = Math.max(0, available - customWidth);
    const offset = Math.round(Math.min(Math.max(drag.startOffset + delta, 0), max));
    if (offset === drag.offset) return;
    drag.offset = offset;
    setSettings((current) => (current ? { ...current, offset } : current));
    void invoke("set_panel_span", { width: customWidth, offset, persist: false });
  };

  const endMove = () => {
    const drag = moveDrag.current;
    if (!drag) return;
    moveDrag.current = null;
    if (customWidth === null) return;
    void invoke("set_panel_span", { width: customWidth, offset: drag.offset, persist: true })
      .then(refreshSettings)
      .catch(refreshSettings);
  };

  const addTask = useCallback(() => {
    const title = draft.trim();
    if (!title) return;
    setTasks((current) => [
      { id: crypto.randomUUID(), title, done: false, createdAt: Date.now() },
      ...current,
    ]);
    setDraft("");
  }, [draft]);

  const toggleTask = useCallback((id: string) => {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    );
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((current) => current.filter((task) => task.id !== id));
    setSelected((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  const toggleArchive = useCallback((id: string) => {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, archived: !task.archived } : task)),
    );
    setSelected((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setConfirmBulkDelete(false);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setConfirmBulkDelete(false);
  }, []);

  const stats = useMemo(() => {
    const active = tasks.filter((task) => !task.archived);
    const done = active.filter((task) => task.done).length;
    return {
      done,
      total: active.length,
      percent: active.length ? Math.round((done / active.length) * 100) : 0,
    };
  }, [tasks]);

  const visible = useMemo(() => {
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
  }, [tasks, filter, markerFilter, sort]);

  const markersById = useMemo(() => new Map(markers.map((marker) => [marker.id, marker])), [markers]);
  const selectedTasks = useMemo(() => tasks.filter((task) => selected.has(task.id)), [tasks, selected]);
  const selectedCount = selectedTasks.length;
  const allSelectedDone = selectedCount > 0 && selectedTasks.every((task) => task.done);
  const allSelectedArchived = selectedCount > 0 && selectedTasks.every((task) => task.archived);
  const allVisibleSelected = visible.length > 0 && visible.every((task) => selected.has(task.id));
  const activeMarkerFilter = markers.find((marker) => marker.id === markerFilter);
  const editNameTaken =
    editingMarker !== null &&
    markers.some(
      (marker) =>
        marker.id !== editingMarker &&
        marker.name.toLowerCase() === editMarkerName.trim().toLowerCase(),
    );

  const pickerTask =
    markerPicker?.kind === "task" ? tasks.find((task) => task.id === markerPicker.taskId) : undefined;
  const bulkSameMarker =
    selectedTasks.length > 0 &&
    selectedTasks.every((task) => task.markerId === selectedTasks[0].markerId);
  const pickerMarkerId: string | null | undefined =
    markerPicker?.kind === "task"
      ? (pickerTask?.markerId ?? null)
      : markerPicker?.kind === "bulk"
        ? bulkSameMarker
          ? (selectedTasks[0]?.markerId ?? null)
          : undefined
        : null;

  const toggleSelectAllVisible = useCallback(() => {
    setConfirmBulkDelete(false);
    setSelected((current) => {
      const next = new Set(current);
      if (visible.length > 0 && visible.every((task) => next.has(task.id))) {
        visible.forEach((task) => next.delete(task.id));
      } else {
        visible.forEach((task) => next.add(task.id));
      }
      return next;
    });
  }, [visible]);

  const bulkToggleDone = useCallback(() => {
    const target = !allSelectedDone;
    setTasks((current) => current.map((task) => (selected.has(task.id) ? { ...task, done: target } : task)));
    clearSelection();
  }, [allSelectedDone, selected, clearSelection]);

  const bulkToggleArchive = useCallback(() => {
    const target = !allSelectedArchived;
    setTasks((current) =>
      current.map((task) => (selected.has(task.id) ? { ...task, archived: target } : task)),
    );
    clearSelection();
  }, [allSelectedArchived, selected, clearSelection]);

  const bulkDelete = useCallback(() => {
    setTasks((current) => current.filter((task) => !selected.has(task.id)));
    clearSelection();
  }, [selected, clearSelection]);

  const applyMarker = useCallback(
    (markerId: string | null) => {
      if (!markerPicker) return;
      if (markerPicker.kind === "task") {
        setTasks((current) =>
          current.map((task) => (task.id === markerPicker.taskId ? { ...task, markerId } : task)),
        );
      } else {
        setTasks((current) =>
          current.map((task) => (selected.has(task.id) ? { ...task, markerId } : task)),
        );
        clearSelection();
      }
      setMarkerPicker(null);
    },
    [markerPicker, selected, clearSelection],
  );

  const addMarker = useCallback(() => {
    const name = newMarkerName.trim();
    if (!name) return;
    if (markers.some((marker) => marker.name.toLowerCase() === name.toLowerCase())) return;
    setMarkers((current) => [...current, { id: crypto.randomUUID(), name, color: newMarkerColor }]);
    setNewMarkerName("");
  }, [newMarkerName, newMarkerColor, markers]);

  const removeMarker = useCallback((id: string) => {
    setMarkers((current) => current.filter((marker) => marker.id !== id));
    setTasks((current) =>
      current.map((task) => (task.markerId === id ? { ...task, markerId: null } : task)),
    );
    setMarkerFilter((current) => (current === id ? "all" : current));
    setEditingMarker((current) => (current === id ? null : current));
  }, []);

  const beginEditMarker = useCallback((marker: Marker) => {
    setEditingMarker(marker.id);
    setEditMarkerName(marker.name);
    setEditMarkerColor(marker.color);
  }, []);

  const cancelEditMarker = useCallback(() => {
    setEditingMarker(null);
    setEditMarkerName("");
  }, []);

  const saveMarker = useCallback(() => {
    if (!editingMarker) return;
    const name = editMarkerName.trim();
    if (!name) return;
    if (
      markers.some(
        (marker) => marker.id !== editingMarker && marker.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      return;
    }
    setMarkers((current) =>
      current.map((marker) =>
        marker.id === editingMarker ? { ...marker, name, color: editMarkerColor } : marker,
      ),
    );
    setEditingMarker(null);
    setEditMarkerName("");
  }, [editingMarker, editMarkerName, editMarkerColor, markers]);

  const followCursor = settings?.monitor === "cursor";
  const horizontal = side === "top" || side === "bottom";
  const theme = settings?.theme ?? "editorial";

  return (
    <div className="shell" data-open={open} data-side={side} data-theme={theme}>
      <div className="handle" aria-hidden="true" />

      <section className="panel" aria-hidden={!open}>
        {customHeight !== null && (
          <>
            {!(horizontal && side === "top") && (
              <div
                className="grip grip-top"
                onPointerDown={beginSize("y", "up")}
                onPointerMove={moveSize}
                onPointerUp={endSize}
                onPointerCancel={endSize}
              />
            )}
            {!(horizontal && side === "bottom") && (
              <div
                className="grip grip-bottom"
                onPointerDown={beginSize("y", "down")}
                onPointerMove={moveSize}
                onPointerUp={endSize}
                onPointerCancel={endSize}
              />
            )}
          </>
        )}
        {horizontal && customWidth !== null && (
          <>
            <div
              className="grip grip-left"
              onPointerDown={beginSize("x", "left")}
              onPointerMove={moveSize}
              onPointerUp={endSize}
              onPointerCancel={endSize}
            />
            <div
              className="grip grip-right"
              onPointerDown={beginSize("x", "right")}
              onPointerMove={moveSize}
              onPointerUp={endSize}
              onPointerCancel={endSize}
            />
          </>
        )}
        {horizontal && (
          <div
            className="move-grip"
            data-enabled={customWidth !== null}
            title={customWidth !== null ? "Arraste para mover" : undefined}
            onPointerDown={beginMove}
            onPointerMove={moveMove}
            onPointerUp={endMove}
            onPointerCancel={endMove}
          />
        )}
        {view === "settings" ? (
          <>
            <header className="topbar">
              <div className="brand">
                <button className="icon-button back" type="button" title="Voltar" onClick={() => setView("tasks")}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <div>
                  <h1>Ajustes</h1>
                  <p>{settingsTab === "notes" ? "Marcadores das notas" : "Posição e monitor"}</p>
                </div>
              </div>
              <div className="topbar-actions">
                <button className="icon-button collapse" type="button" title="Recolher (Esc)" onClick={() => void invoke("panel_close")}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </header>

            <nav className="tabs settings-tabs" aria-label="Seções de ajustes">
              <button
                className="tab"
                type="button"
                data-active={settingsTab === "general"}
                aria-current={settingsTab === "general" ? "page" : undefined}
                onClick={() => setSettingsTab("general")}
              >
                Geral
              </button>
              <button
                className="tab"
                type="button"
                data-active={settingsTab === "notes"}
                aria-current={settingsTab === "notes" ? "page" : undefined}
                onClick={() => setSettingsTab("notes")}
              >
                Notas
              </button>
            </nav>

            <div className="settings" data-tab={settingsTab} key={settingsTab}>
              <div className="settings-group" data-group="general">
              <h2>Posição</h2>
              <div className="segmented">
                <button type="button" data-active={side === "top"} onClick={() => applySettings("top", settings?.monitor ?? "primary")}>
                  Topo
                </button>
                <button type="button" data-active={side === "bottom"} onClick={() => applySettings("bottom", settings?.monitor ?? "primary")}>
                  Base
                </button>
                <button type="button" data-active={side === "left"} onClick={() => applySettings("left", settings?.monitor ?? "primary")}>
                  Esquerda
                </button>
                <button type="button" data-active={side === "right"} onClick={() => applySettings("right", settings?.monitor ?? "primary")}>
                  Direita
                </button>
              </div>

              <h2>Monitor</h2>
              <div className="monitors">
                {settings?.monitors.map((monitor) => {
                  const active = !followCursor && settings.active_index === monitor.index;
                  return (
                    <button
                      key={monitor.index}
                      type="button"
                      className="monitor"
                      data-active={active}
                      onClick={() => applySettings(side, monitor.index)}
                    >
                      <span className="monitor-radio" data-on={active} />
                      <span className="monitor-main">
                        <span className="monitor-label">{monitor.label}</span>
                        <span className="monitor-size">
                          {monitor.width} × {monitor.height}
                        </span>
                      </span>
                      {monitor.primary && <span className="badge">principal</span>}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="monitor"
                  data-active={followCursor}
                  onClick={() => applySettings(side, "cursor")}
                >
                  <span className="monitor-radio" data-on={followCursor} />
                  <span className="monitor-main">
                    <span className="monitor-label">Seguir o cursor</span>
                    <span className="monitor-size">o painel acompanha o monitor em uso</span>
                  </span>
                </button>
              </div>

              {horizontal && (
                <>
                  <h2>Largura</h2>
                  <div className="segmented">
                    <button type="button" data-active={customWidth === null} onClick={() => applyWidth(null)}>
                      Tela inteira
                    </button>
                    <button
                      type="button"
                      data-active={customWidth !== null}
                      onClick={() =>
                        applyWidth(
                          customWidth ??
                            Math.round((settings?.length ?? settings?.available_width ?? 1920) * 0.62),
                        )
                      }
                    >
                      Personalizada
                    </button>
                  </div>
                  {customWidth !== null ? (
                    <p className="note">
                      <strong>{Math.round(customWidth)} px</strong> de largura — arraste as laterais para
                      redimensionar e a alça no meio do topo para mover.
                    </p>
                  ) : (
                    <p className="note">
                      Escolha <strong>Personalizada</strong> para mover e mudar a largura.
                    </p>
                  )}

                  <h2>Espessura</h2>
                  <div className="segmented">
                    <button type="button" data-active={customHeight === null} onClick={() => applyHeight(null)}>
                      Padrão
                    </button>
                    <button
                      type="button"
                      data-active={customHeight !== null}
                      onClick={() => applyHeight(customHeight ?? Math.round(settings?.thickness ?? 380))}
                    >
                      Personalizada
                    </button>
                  </div>
                  {customHeight !== null && (
                    <p className="note">
                      <strong>{Math.round(customHeight)} px</strong> de espessura — arraste a alça na borda
                      interna do painel.
                    </p>
                  )}
                </>
              )}

              {!horizontal && (
                <>
                  <h2>Altura</h2>
                  <div className="segmented">
                    <button type="button" data-active={customHeight === null} onClick={() => applyHeight(null)}>
                      Tela inteira
                    </button>
                    <button
                      type="button"
                      data-active={customHeight !== null}
                      onClick={() =>
                        applyHeight(
                          customHeight ?? Math.round((settings?.available_height ?? 1080) * 0.72),
                        )
                      }
                    >
                      Personalizada
                    </button>
                  </div>
                  {customHeight !== null && (
                    <p className="note">
                      <strong>{Math.round(customHeight)} px</strong> de altura — arraste as alças no topo ou na
                      base do painel.
                    </p>
                  )}
                </>
              )}

              <h2>Tema</h2>
              <div className="monitors">
                {THEMES.map((item) => {
                  const active = theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="monitor"
                      data-active={active}
                      onClick={() => applyTheme(item.id)}
                    >
                      <span className="monitor-radio" data-on={active} />
                      <span className="monitor-main">
                        <span className="monitor-label">{item.label}</span>
                        <span className="monitor-size">{item.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              </div>

              <div className="settings-group" data-group="notes">
              <h2>Marcadores</h2>
              <div className="marker-manager">
                {markers.length === 0 ? (
                  <p className="note">Nenhum marcador ainda. Crie um abaixo para organizar as notas.</p>
                ) : (
                  <div className="marker-list">
                    {markers.map((marker) =>
                      editingMarker === marker.id ? (
                        <div className="marker-item" key={marker.id} data-editing="true">
                          <input
                            className="marker-input marker-edit-input"
                            value={editMarkerName}
                            onChange={(event) => setEditMarkerName(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                saveMarker();
                              }
                              if (event.key === "Escape") {
                                event.preventDefault();
                                event.stopPropagation();
                                cancelEditMarker();
                              }
                            }}
                            maxLength={24}
                            spellCheck={false}
                            autoFocus
                            aria-label={`Editar nome do marcador ${marker.name}`}
                          />
                          <input
                            className="marker-color"
                            type="color"
                            value={editMarkerColor}
                            onChange={(event) => setEditMarkerColor(event.target.value)}
                            title="Cor do marcador"
                            aria-label="Cor do marcador"
                          />
                          <button
                            className="marker-save"
                            type="button"
                            title={editNameTaken ? "Já existe um marcador com esse nome" : "Salvar alterações"}
                            aria-label="Salvar alterações"
                            disabled={!editMarkerName.trim() || editNameTaken}
                            onClick={saveMarker}
                          >
                            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                              <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                          <button
                            className="marker-cancel"
                            type="button"
                            title="Cancelar edição"
                            aria-label="Cancelar edição"
                            onClick={cancelEditMarker}
                          >
                            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                              <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <div className="marker-item" key={marker.id}>
                          <span className="marker-swatch" style={{ background: marker.color }} />
                          <span className="marker-item-name">{marker.name}</span>
                          <button
                            className="marker-edit"
                            type="button"
                            title="Editar marcador"
                            aria-label={`Editar marcador ${marker.name}`}
                            onClick={() => beginEditMarker(marker)}
                          >
                            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                              <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                              <path d="M13.5 6.5l4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            </svg>
                          </button>
                          <button
                            className="marker-delete"
                            type="button"
                            title="Excluir marcador"
                            aria-label={`Excluir marcador ${marker.name}`}
                            onClick={() => removeMarker(marker.id)}
                          >
                            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                              <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                            </svg>
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                )}
                <div className="marker-form">
                  <input
                    className="marker-input"
                    value={newMarkerName}
                    onChange={(event) => setNewMarkerName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addMarker();
                      }
                    }}
                    placeholder="Nome do marcador"
                    maxLength={24}
                    spellCheck={false}
                  />
                  <input
                    className="marker-color"
                    type="color"
                    value={newMarkerColor}
                    onChange={(event) => setNewMarkerColor(event.target.value)}
                    title="Cor do marcador"
                    aria-label="Cor do marcador"
                  />
                  <button
                    className="marker-add-button"
                    type="button"
                    disabled={!newMarkerName.trim()}
                    onClick={addMarker}
                  >
                    Adicionar
                  </button>
                </div>
              </div>

              <p className="note">
                Os marcadores são exclusivos do módulo de notas e aparecem como chips nas notas.
              </p>
              </div>

              <div className="settings-group" data-group="general">
              <h2>Aparência</h2>
              <div className="range-row">
                <label htmlFor="panel-opacity">Opacidade do painel</label>
                <span className="range-value">{Math.round((settings?.opacity ?? 0.94) * 100)}%</span>
              </div>
              <input
                id="panel-opacity"
                className="range"
                type="range"
                min={40}
                max={100}
                step={1}
                value={Math.round((settings?.opacity ?? 0.94) * 100)}
                onChange={(event) => applyOpacity(Number(event.target.value) / 100, false)}
                onPointerUp={(event) => applyOpacity(Number(event.currentTarget.value) / 100, true)}
                onKeyUp={(event) => applyOpacity(Number(event.currentTarget.value) / 100, true)}
                onBlur={(event) => applyOpacity(Number(event.currentTarget.value) / 100, true)}
              />

              <h2>Sistema</h2>
              <button
                type="button"
                className="toggle-row"
                onClick={() => {
                  if (!settings) return;
                  const enabled = !settings.autostart;
                  setSettings({ ...settings, autostart: enabled });
                  invoke<boolean>("set_autostart", { enabled })
                    .then(refreshSettings)
                    .catch(refreshSettings);
                }}
              >
                <span className="monitor-main">
                  <span className="monitor-label">Iniciar com o Windows</span>
                  <span className="monitor-size">abre automaticamente ao entrar no Windows</span>
                </span>
                <span className="switch" data-on={settings?.autostart ?? false} />
              </button>

              <p className="note">As mudanças são aplicadas na hora e salvas no <code>config.json</code>.</p>
              </div>
            </div>
          </>
        ) : (
          <>
            <header className="topbar">
              <div className="brand">
                <span className="brand-dot" />
                <div>
                  <h1>Info Desk<span className="tm">™</span></h1>
                  <p>{formatToday()}</p>
                </div>
              </div>
              <div className="topbar-actions">
                <button
                  className="icon-button"
                  type="button"
                  title="Ajustes"
                  onClick={() => {
                    setSettingsTab("general");
                    setView("settings");
                  }}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
                    <path
                      d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1.03 1.56V21a2 2 0 11-4 0v-.09A1.7 1.7 0 008.98 19.4a1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.7 1.7 0 004.6 15a1.7 1.7 0 00-1.56-1.03H3a2 2 0 110-4h.09A1.7 1.7 0 004.6 8.98a1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 112.83-2.83l.06.06A1.7 1.7 0 008.98 4.6 1.7 1.7 0 0010 3.04V3a2 2 0 114 0v.09a1.7 1.7 0 001.03 1.56 1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06A1.7 1.7 0 0019.4 8.98c.22.66.86 1.1 1.56 1.11H21a2 2 0 110 4h-.09a1.7 1.7 0 00-1.51 1.01z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <button className="icon-button collapse" type="button" title="Recolher (Esc)" onClick={() => void invoke("panel_close")}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </header>

            <div className="progress" aria-hidden="true">
              <span style={{ width: `${stats.percent}%` }} />
            </div>

            <nav className="tabs" aria-label="Módulos">
              <button className="tab" type="button" data-active="true" aria-current="page">
                Notas
              </button>
              <button className="tab" type="button" disabled title="Em breve">
                Em breve
              </button>
            </nav>

            <form
              className="composer"
              onSubmit={(event) => {
                event.preventDefault();
                addTask();
              }}
            >
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Nova tarefa…"
                aria-label="Nova tarefa"
                spellCheck={false}
              />
              <button className="add-button" type="submit" title="Adicionar (Enter)" disabled={!draft.trim()}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </form>

            <nav className="filters" aria-label="Filtros">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="chip"
                  data-active={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
              <span className="stats">
                {stats.done}/{stats.total}
              </span>
              <button
                className="filter-toggle"
                type="button"
                title={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
                aria-label={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
                aria-expanded={filtersOpen}
                aria-controls="task-filters"
                data-open={filtersOpen}
                data-dirty={markerFilter !== "all" || sort !== "open-first"}
                onClick={() => setFiltersOpen((current) => !current)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>
            </nav>

            {filtersOpen && (
              <div className="filter-bar" id="task-filters">
                <div className="filter-select">
                  {activeMarkerFilter && (
                    <span className="filter-dot" style={{ background: activeMarkerFilter.color }} />
                  )}
                  <select
                    value={markerFilter}
                    onChange={(event) => setMarkerFilter(event.target.value)}
                    aria-label="Filtrar por marcador"
                  >
                    <option value="all">Todos os marcadores</option>
                    <option value="none">Sem marcador</option>
                    {markers.map((marker) => (
                      <option key={marker.id} value={marker.id}>
                        {marker.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-select">
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value as Sort)}
                    aria-label="Ordenar notas"
                  >
                    {SORTS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {selectedCount > 0 && (
              <div className="bulk-bar">
                <button
                  className="bulk-master"
                  type="button"
                  role="checkbox"
                  aria-checked={allVisibleSelected}
                  aria-label="Selecionar todas as notas visíveis"
                  data-checked={allVisibleSelected}
                  onClick={toggleSelectAllVisible}
                >
                  {allVisibleSelected && (
                    <svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
                <span className="bulk-count">
                  {selectedCount} selecionada{selectedCount > 1 ? "s" : ""}
                </span>
                <div className="bulk-actions">
                  <button className="bulk-action" type="button" onClick={bulkToggleDone}>
                    {allSelectedDone ? "Reabrir" : "Concluir"}
                  </button>
                  <button className="bulk-action" type="button" onClick={bulkToggleArchive}>
                    {allSelectedArchived ? "Desarquivar" : "Arquivar"}
                  </button>
                  <button
                    className="bulk-action"
                    type="button"
                    onClick={() => setMarkerPicker({ kind: "bulk" })}
                  >
                    Marcador
                  </button>
                  <button
                    className="bulk-action bulk-danger"
                    type="button"
                    data-confirm={confirmBulkDelete}
                    onClick={() => {
                      if (confirmBulkDelete) bulkDelete();
                      else setConfirmBulkDelete(true);
                    }}
                  >
                    {confirmBulkDelete ? "Confirmar" : "Excluir"}
                  </button>
                  <button
                    className="bulk-clear"
                    type="button"
                    title="Limpar seleção"
                    aria-label="Limpar seleção"
                    onClick={clearSelection}
                  >
                    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                      <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              </div>
            )}

            <ul className="list">
              {visible.length === 0 ? (
                <li className="empty">
                  <span className="empty-ring" />
                  {filter === "archived" ? (
                    <>
                      <p>Nenhuma arquivada</p>
                      <span>Notas arquivadas ficam guardadas aqui.</span>
                    </>
                  ) : (
                    <>
                      <p>Nada por aqui</p>
                      <span>Adicione uma tarefa acima para começar.</span>
                    </>
                  )}
                </li>
              ) : (
                visible.map((task, index) => {
                  const marker = task.markerId ? markersById.get(task.markerId) : undefined;
                  const isSelected = selected.has(task.id);
                  return (
                    <li
                      key={task.id}
                      className="task"
                      data-done={task.done}
                      data-selected={isSelected}
                      data-archived={task.archived === true}
                    >
                      <span className="task-index">{String(index + 1).padStart(2, "0")}</span>
                      <button
                        className="select-box"
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={isSelected ? "Desmarcar nota" : "Selecionar nota"}
                        data-checked={isSelected}
                        onClick={() => toggleSelect(task.id)}
                      >
                        {isSelected && (
                          <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </button>
                      <div className="task-main">
                        <span className="task-title">{task.title}</span>
                        {marker && (
                          <button
                            className="marker-chip"
                            type="button"
                            style={{ borderColor: marker.color }}
                            title="Trocar marcador"
                            onClick={() => setMarkerPicker({ kind: "task", taskId: task.id })}
                          >
                            {marker.name}
                          </button>
                        )}
                      </div>
                      <div className="task-actions">
                        {!marker && !task.archived && (
                          <button
                            className="tag-button"
                            type="button"
                            title="Adicionar marcador"
                            aria-label="Adicionar marcador"
                            onClick={() => setMarkerPicker({ kind: "task", taskId: task.id })}
                          >
                            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                              <path d="M20 13l-7 7-9-9V4h7l9 9z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                              <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
                            </svg>
                          </button>
                        )}
                        <button
                          className="done-button"
                          type="button"
                          data-done={task.done}
                          title={task.done ? "Reabrir nota" : "Concluir nota"}
                          aria-label={task.done ? "Reabrir nota" : "Concluir nota"}
                          onClick={() => toggleTask(task.id)}
                        >
                          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        {(task.done || task.archived) && (
                          <button
                            className="archive-button"
                            type="button"
                            data-archived={task.archived === true}
                            title={task.archived ? "Desarquivar nota" : "Arquivar nota"}
                            aria-label={task.archived ? "Desarquivar nota" : "Arquivar nota"}
                            onClick={() => toggleArchive(task.id)}
                          >
                            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                              <path d="M5 14v5h14v-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                              {task.archived ? (
                                <path d="M12 16V6m0 0L8.5 9.5M12 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                              ) : (
                                <path d="M12 5v10m0 0L8.5 11.5M12 15l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                              )}
                            </svg>
                          </button>
                        )}
                        <button
                          className="remove"
                          type="button"
                          title="Remover"
                          aria-label="Remover nota"
                          onClick={() => removeTask(task.id)}
                        >
                          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                            <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>

            <footer className="footer">
              <span className="hint">
                <kbd>Ctrl</kbd> + <kbd>Space</kbd> abre e fecha
              </span>
              <button className="quit" type="button" onClick={() => void invoke("app_quit")}>
                Sair
              </button>
            </footer>

            {markerPicker && (
              <div className="picker-backdrop" onClick={() => setMarkerPicker(null)}>
                <div
                  className="picker"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Escolher marcador"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="picker-head">
                    <span className="picker-title">
                      {markerPicker.kind === "bulk"
                        ? `Marcador para ${selectedCount} nota${selectedCount > 1 ? "s" : ""}`
                        : "Marcador da nota"}
                    </span>
                    <button
                      className="picker-close"
                      type="button"
                      title="Fechar"
                      aria-label="Fechar"
                      onClick={() => setMarkerPicker(null)}
                    >
                      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                        <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                  <div className="picker-list">
                    <button
                      className="picker-option"
                      type="button"
                      data-active={pickerMarkerId === null}
                      onClick={() => applyMarker(null)}
                    >
                      <span className="marker-swatch marker-swatch-empty" />
                      Sem marcador
                    </button>
                    {markers.map((marker) => (
                      <button
                        key={marker.id}
                        className="picker-option"
                        type="button"
                        data-active={pickerMarkerId === marker.id}
                        onClick={() => applyMarker(marker.id)}
                      >
                        <span className="marker-swatch" style={{ background: marker.color }} />
                        {marker.name}
                      </button>
                    ))}
                  </div>
                  {markers.length === 0 && <p className="picker-empty">Nenhum marcador criado ainda.</p>}
                  <button
                    className="picker-manage"
                    type="button"
                    onClick={() => {
                      setMarkerPicker(null);
                      setSettingsTab("notes");
                      setView("settings");
                    }}
                  >
                    Gerenciar marcadores
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
