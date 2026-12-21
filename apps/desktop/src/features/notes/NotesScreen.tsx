import { useCallback, useEffect, useMemo, useState } from "react";
import { formatToday } from "../../shared/lib/date";
import {
  ChecklistIcon,
  ChevronRightIcon,
  GearIcon,
  PlusIcon,
  SearchIcon,
  SlidersIcon,
} from "../../shared/ui/icons";
import { PanelFooter } from "../../shared/ui/PanelFooter";
import type { Marker } from "../markers/markers.types";
import { ModuleTabs } from "../modules/ModuleTabs";
import type { ModuleId, ModuleSettings } from "../modules/modules.types";
import type { SettingsTab, ShortcutChoice } from "../settings/settings.types";
import { BulkBar } from "./components/BulkBar";
import { FilterControls } from "./components/FilterControls";
import { MarkerPicker } from "./components/MarkerPicker";
import { NoteRow } from "./components/NoteRow";
import { getNoteStats, selectVisibleNotes } from "./notes.logic";
import type { Filter, MarkerFilter, Sort, Task } from "./notes.types";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "open", label: "Abertas" },
  { id: "done", label: "Feitas" },
  { id: "archived", label: "Arquivadas" },
];

type MarkerPickerState = { kind: "task"; taskId: string } | { kind: "bulk" } | null;

type NotesScreenProps = {
  active: boolean;
  open: boolean;
  modules: ModuleSettings | undefined;
  badges?: Partial<Record<ModuleId, number>>;
  tasks: Task[];
  markers: Marker[];
  markersById: Map<string, Marker>;
  hydrated: boolean;
  storageError: string | null;
  storageDegraded: boolean;
  shortcut?: ShortcutChoice;
  onAddNote: (title: string) => void;
  onToggleNote: (id: string) => void;
  onRemoveNotes: (ids: Set<string>) => void;
  onSetDone: (ids: Set<string>, done: boolean) => void;
  onSetArchived: (ids: Set<string>, archived: boolean) => void;
  onToggleArchive: (id: string) => void;
  onAssignMarker: (ids: Set<string>, markerId: string | null) => void;
  onUpdateHeading: (id: string, heading: string | null) => void;
  onUpdateTitle?: (id: string, title: string) => void;
  confirmBeforeDelete?: boolean;
  showProgressBar?: boolean;
  onSelectModule: (module: ModuleId) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onClose: () => void;
  onQuit: () => void;
};

export function NotesScreen({
  active,
  open,
  modules,
  badges,
  tasks,
  markers,
  markersById,
  hydrated,
  storageError,
  storageDegraded,
  shortcut,
  onAddNote,
  onToggleNote,
  onRemoveNotes,
  onSetDone,
  onSetArchived,
  onToggleArchive,
  onAssignMarker,
  onUpdateHeading,
  onUpdateTitle,
  confirmBeforeDelete = true,
  showProgressBar = true,
  onSelectModule,
  onOpenSettings,
  onClose,
  onQuit,
}: NotesScreenProps) {
  const [filter, setFilter] = useState<Filter>("open");
  const [markerFilter, setMarkerFilter] = useState<MarkerFilter>("all");
  const [sort, setSort] = useState<Sort>("open-first");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [markerPicker, setMarkerPicker] = useState<MarkerPickerState>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [draft, setDraft] = useState("");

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
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (markerPicker) {
        setMarkerPicker(null);
        return;
      }
      if (filtersOpen) {
        setFiltersOpen(false);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, markerPicker, filtersOpen, onClose]);

  const stats = useMemo(() => getNoteStats(tasks), [tasks]);
  const visible = useMemo(
    () => selectVisibleNotes(tasks, filter, markerFilter, sort, search, markersById),
    [tasks, filter, markerFilter, sort, search, markersById],
  );
  const selectedTasks = useMemo(
    () => tasks.filter((task) => selected.has(task.id)),
    [tasks, selected],
  );
  const selectedCount = selectedTasks.length;
  const allSelectedDone = selectedCount > 0 && selectedTasks.every((task) => task.done);
  const allSelectedArchived = selectedCount > 0 && selectedTasks.every((task) => task.archived);
  const allVisibleSelected = visible.length > 0 && visible.every((task) => selected.has(task.id));
  const activeMarkerFilter = markers.find((marker) => marker.id === markerFilter);

  const pickerTask =
    markerPicker?.kind === "task"
      ? tasks.find((task) => task.id === markerPicker.taskId)
      : undefined;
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

  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setConfirmBulkDelete(false);
    setSelectMode(false);
  }, []);

  const toggleSelectMode = useCallback(() => {
    setSelectMode((current) => {
      if (current) {
        setSelected(new Set());
        setConfirmBulkDelete(false);
      }
      return !current;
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

  const toggleSelectAllVisible = useCallback(() => {
    setConfirmBulkDelete(false);
    setSelected((current) => {
      const next = new Set(current);
      if (visible.length > 0 && visible.every((task) => next.has(task.id))) {
        visible.forEach((task) => {
          next.delete(task.id);
        });
      } else {
        visible.forEach((task) => {
          next.add(task.id);
        });
      }
      return next;
    });
  }, [visible]);

  const addTask = useCallback(() => {
    if (!draft.trim()) return;
    onAddNote(draft);
    setDraft("");
  }, [draft, onAddNote]);

  const removeTask = useCallback(
    (id: string) => {
      onRemoveNotes(new Set([id]));
      setSelected((current) => {
        if (!current.has(id)) return current;
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    },
    [onRemoveNotes],
  );

  const toggleArchive = useCallback(
    (id: string) => {
      onToggleArchive(id);
      setSelected((current) => {
        if (!current.has(id)) return current;
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    },
    [onToggleArchive],
  );

  const bulkToggleDone = useCallback(() => {
    onSetDone(selected, !allSelectedDone);
    clearSelection();
  }, [onSetDone, selected, allSelectedDone, clearSelection]);

  const bulkToggleArchive = useCallback(() => {
    onSetArchived(selected, !allSelectedArchived);
    clearSelection();
  }, [onSetArchived, selected, allSelectedArchived, clearSelection]);

  const bulkDelete = useCallback(() => {
    onRemoveNotes(selected);
    clearSelection();
  }, [onRemoveNotes, selected, clearSelection]);

  const applyMarker = useCallback(
    (markerId: string | null) => {
      if (!markerPicker) return;
      if (markerPicker.kind === "task") {
        onAssignMarker(new Set([markerPicker.taskId]), markerId);
      } else {
        onAssignMarker(selected, markerId);
        clearSelection();
      }
      setMarkerPicker(null);
    },
    [markerPicker, onAssignMarker, selected, clearSelection],
  );

  return (
    <>
      <div className="shell-header">
        <header className="topbar">
          <div className="brand">
            <span className="brand-dot" aria-hidden="true" />
            <div>
              <h1>
                InformDock<span className="tm">™</span>
              </h1>
              <p>{formatToday()}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              className="icon-button"
              type="button"
              title="Ajustes"
              aria-label="Ajustes"
              onClick={() => onOpenSettings()}
            >
              <GearIcon />
            </button>
            <button
              className="icon-button collapse"
              type="button"
              title="Recolher (Esc)"
              aria-label="Recolher (Esc)"
              onClick={onClose}
            >
              <ChevronRightIcon />
            </button>
          </div>
        </header>

        <ModuleTabs
          modules={modules}
          active="notes"
          badges={badges}
          onSelect={onSelectModule}
          onOpenSettings={onOpenSettings}
        />
      </div>

      {showProgressBar && (
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${stats.percent}%` }} />
        </div>
      )}

      <div className="notes-controls">
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            addTask();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Nova tarefa ou anotação…"
            aria-label="Nova tarefa"
            spellCheck={false}
          />
          <button
            className="add-button"
            type="submit"
            title="Adicionar (Enter)"
            aria-label="Adicionar tarefa"
            disabled={!draft.trim()}
          >
            <PlusIcon />
          </button>
        </form>

        <div className="search-row">
          <div className="search-field">
            <SearchIcon className="search-icon" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar notas…"
              aria-label="Buscar notas"
              spellCheck={false}
            />
          </div>
          <button
            className="filter-toggle"
            type="button"
            title={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
            aria-label={filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
            aria-expanded={filtersOpen}
            aria-controls={filtersOpen ? "task-filters" : undefined}
            data-open={filtersOpen}
            data-dirty={markerFilter !== "all" || sort !== "open-first"}
            onClick={() => setFiltersOpen((current) => !current)}
          >
            <SlidersIcon />
          </button>
          <button
            className="filter-toggle"
            type="button"
            title="Seleção em massa"
            aria-label="Seleção em massa"
            aria-pressed={selectMode}
            data-open={selectMode}
            onClick={toggleSelectMode}
          >
            <ChecklistIcon />
          </button>
        </div>

        {filtersOpen && (
          <FilterControls
            markerFilter={markerFilter}
            markers={markers}
            activeMarkerFilter={activeMarkerFilter}
            sort={sort}
            onMarkerFilterChange={(next) => {
              if (next === markerFilter) return;
              setMarkerFilter(next);
              setSelected(new Set());
              setConfirmBulkDelete(false);
            }}
            onSortChange={setSort}
          />
        )}

        <nav className="filters" aria-label="Filtros">
          <div className="filter-chips">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="chip"
                data-active={filter === item.id}
                onClick={() => {
                  if (item.id === filter) return;
                  setFilter(item.id);
                  setSelected(new Set());
                  setConfirmBulkDelete(false);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="stats">
            {stats.done}/{stats.total}
          </span>
        </nav>

        {(selectMode || selectedCount > 0) && (
          <BulkBar
            selectedCount={selectedCount}
            allVisibleSelected={allVisibleSelected}
            allSelectedDone={allSelectedDone}
            allSelectedArchived={allSelectedArchived}
            confirmDelete={confirmBulkDelete}
            onToggleAll={toggleSelectAllVisible}
            onToggleDone={bulkToggleDone}
            onToggleArchive={bulkToggleArchive}
            onOpenMarker={() => setMarkerPicker({ kind: "bulk" })}
            onDelete={() => {
              if (!confirmBeforeDelete || confirmBulkDelete) bulkDelete();
              else setConfirmBulkDelete(true);
            }}
            onClear={clearSelection}
          />
        )}
      </div>

      {storageError && (
        <div className="storage-warning" role="alert">
          <span>{storageError}</span>
          <button
            type="button"
            className="storage-warning-action"
            onClick={() => onOpenSettings("general")}
          >
            {storageDegraded ? "Recuperar dados" : "Abrir ajustes"}
          </button>
        </div>
      )}

      <ul className="list">
        {!hydrated ? (
          <li className="empty">
            <span className="empty-ring" />
            <p>Carregando notas</p>
            <span>Sincronizando com o armazenamento local.</span>
          </li>
        ) : visible.length === 0 ? (
          <li className="empty">
            <span className="empty-ring" />
            {search.trim() ? (
              <>
                <p>Nenhum resultado</p>
                <span>Tente outro termo de busca ou ajuste os filtros.</span>
              </>
            ) : filter === "archived" ? (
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
          visible.map((task, index) => (
            <NoteRow
              key={task.id}
              task={task}
              index={index}
              marker={task.markerId ? markersById.get(task.markerId) : undefined}
              selected={selected.has(task.id)}
              showSelect={selectMode || selectedCount > 0}
              onToggleSelect={toggleSelect}
              onToggleDone={onToggleNote}
              onToggleArchive={toggleArchive}
              onRemove={removeTask}
              onOpenMarker={(id) => setMarkerPicker({ kind: "task", taskId: id })}
              onUpdateHeading={onUpdateHeading}
              onUpdateTitle={onUpdateTitle ?? (() => undefined)}
            />
          ))
        )}
      </ul>

      <PanelFooter shortcut={shortcut} onQuit={onQuit} />

      {markerPicker && (
        <MarkerPicker
          mode={markerPicker.kind}
          selectedCount={selectedCount}
          markers={markers}
          activeMarkerId={pickerMarkerId}
          onPick={applyMarker}
          onClose={() => setMarkerPicker(null)}
          onManage={() => {
            setMarkerPicker(null);
            onOpenSettings("notes");
          }}
        />
      )}
    </>
  );
}
