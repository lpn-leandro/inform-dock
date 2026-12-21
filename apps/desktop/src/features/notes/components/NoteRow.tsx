import { useCallback, useEffect, useRef, useState } from "react";
import { ArchiveIcon, CheckIcon, CloseIcon, PencilIcon, TagIcon } from "../../../shared/ui/icons";
import type { Marker } from "../../markers/markers.types";
import type { Task } from "../notes.types";

const MAX_HEADING_LENGTH = 200;
const EXPAND_FALLBACK_CHARS = 140;

type NoteRowProps = {
  task: Task;
  index: number;
  marker?: Marker;
  selected: boolean;
  showSelect: boolean;
  onToggleSelect: (id: string) => void;
  onToggleDone: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenMarker: (id: string) => void;
  onUpdateHeading: (id: string, heading: string | null) => void;
};

export function NoteRow({
  task,
  index,
  marker,
  selected,
  showSelect,
  onToggleSelect,
  onToggleDone,
  onToggleArchive,
  onRemove,
  onOpenMarker,
  onUpdateHeading,
}: NoteRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const [editingHeading, setEditingHeading] = useState(false);
  const [headingDraft, setHeadingDraft] = useState(task.heading ?? "");
  const bodyRef = useRef<HTMLParagraphElement>(null);

  const hasHeading = Boolean(task.heading?.trim());
  const mightOverflow = task.title.length > EXPAND_FALLBACK_CHARS || task.title.includes("\n");
  const canToggleExpand = expanded || overflows || mightOverflow;

  const measureOverflow = useCallback(() => {
    const el = bodyRef.current;
    if (!el || expanded) return;
    setOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [expanded]);

  useEffect(() => {
    measureOverflow();
    if (typeof ResizeObserver === "undefined" || !bodyRef.current) return;
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(bodyRef.current);
    return () => observer.disconnect();
  }, [measureOverflow]);

  const cancelEditHeading = useCallback(() => {
    setEditingHeading(false);
    setHeadingDraft(task.heading ?? "");
  }, [task.heading]);

  // Esc cancela a edição do título sem recolher o painel.
  useEffect(() => {
    if (!editingHeading) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelEditHeading();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [editingHeading, cancelEditHeading]);

  const beginEditHeading = () => {
    setHeadingDraft(task.heading ?? "");
    setEditingHeading(true);
  };

  const saveHeading = () => {
    onUpdateHeading(task.id, headingDraft);
    setEditingHeading(false);
  };

  return (
    <li
      className="task"
      data-done={task.done}
      data-selected={selected}
      data-archived={task.archived === true}
    >
      <div className="task-head">
        <div className="task-lead">
          {showSelect && (
            // biome-ignore lint/a11y/useSemanticElements: checkbox estilizado como botão para manter o visual do painel
            <button
              className="select-box"
              type="button"
              role="checkbox"
              aria-checked={selected}
              aria-label={selected ? "Desmarcar nota" : "Selecionar nota"}
              data-checked={selected}
              onClick={() => onToggleSelect(task.id)}
            >
              {selected && <CheckIcon size={11} strokeWidth={2.6} />}
            </button>
          )}
          <span className="task-index">{String(index + 1).padStart(2, "0")}</span>
          <button
            className="done-button"
            type="button"
            data-done={task.done}
            title={task.done ? "Reabrir nota" : "Concluir nota"}
            aria-label={task.done ? "Reabrir nota" : "Concluir nota"}
            onClick={() => onToggleDone(task.id)}
          >
            {task.done && <CheckIcon size={12} strokeWidth={2.6} />}
          </button>

          <div className="task-content">
            {editingHeading ? (
              <div className="task-heading-form">
                <input
                  className="task-heading-input"
                  type="text"
                  value={headingDraft}
                  maxLength={MAX_HEADING_LENGTH}
                  placeholder="Título da nota (deixe vazio para remover)"
                  aria-label="Título da nota"
                  // biome-ignore lint/a11y/noAutofocus: foco intencional ao editar o título da nota
                  autoFocus
                  onChange={(event) => setHeadingDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      saveHeading();
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      event.stopPropagation();
                      cancelEditHeading();
                    }
                  }}
                />
                <button
                  type="button"
                  className="task-heading-btn"
                  title="Salvar título"
                  aria-label="Salvar título"
                  onClick={saveHeading}
                >
                  <CheckIcon size={13} />
                </button>
                <button
                  type="button"
                  className="task-heading-btn"
                  title="Cancelar"
                  aria-label="Cancelar edição do título"
                  onClick={cancelEditHeading}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
            ) : hasHeading ? (
              <h3 className="task-heading">{task.heading}</h3>
            ) : (
              <p ref={bodyRef} className="task-title note-body" data-expanded={expanded}>
                {task.title}
              </p>
            )}
          </div>
        </div>

        <div className="task-actions">
          {!editingHeading && (
            <button
              className="tag-button"
              type="button"
              title={hasHeading ? "Editar título" : "Adicionar título"}
              aria-label={hasHeading ? "Editar título" : "Adicionar título"}
              onClick={beginEditHeading}
            >
              <PencilIcon size={13} />
            </button>
          )}
          {!marker && !task.archived && (
            <button
              className="tag-button"
              type="button"
              title="Adicionar marcador"
              aria-label="Adicionar marcador"
              onClick={() => onOpenMarker(task.id)}
            >
              <TagIcon size={14} />
            </button>
          )}
          {(task.done || task.archived) && (
            <button
              className="archive-button"
              type="button"
              data-archived={task.archived === true}
              title={task.archived ? "Desarquivar nota" : "Arquivar nota"}
              aria-label={task.archived ? "Desarquivar nota" : "Arquivar nota"}
              onClick={() => onToggleArchive(task.id)}
            >
              <ArchiveIcon size={14} archived={task.archived === true} />
            </button>
          )}
          <button
            className="remove"
            type="button"
            title="Remover"
            aria-label="Remover nota"
            onClick={() => onRemove(task.id)}
          >
            <CloseIcon size={14} />
          </button>
        </div>
      </div>

      {hasHeading && (
        <p ref={bodyRef} className="note-body note-body-indented" data-expanded={expanded}>
          {task.title}
        </p>
      )}

      {(marker || canToggleExpand) && (
        <div className="task-foot">
          {marker ? (
            <button
              className="marker-chip"
              type="button"
              style={{ borderColor: marker.color, color: marker.color }}
              title="Trocar marcador"
              onClick={() => onOpenMarker(task.id)}
            >
              <span
                className="marker-chip-dot"
                style={{ background: marker.color }}
                aria-hidden="true"
              />
              {marker.name}
            </button>
          ) : (
            <span />
          )}

          {canToggleExpand && (
            <button
              type="button"
              className="note-expand"
              aria-expanded={expanded}
              onClick={() => setExpanded((current) => !current)}
            >
              {expanded ? "Recolher" : "Expandir"}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
