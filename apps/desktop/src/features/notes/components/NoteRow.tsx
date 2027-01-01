import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArchiveIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  GripVerticalIcon,
  PencilIcon,
  TagIcon,
} from "../../../shared/ui/icons";
import type { Marker } from "../../markers/markers.types";
import type { Task } from "../notes.types";

const MAX_HEADING_LENGTH = 200;
const MAX_BODY_LENGTH = 10_000;
const EXPAND_FALLBACK_CHARS = 140;

type NoteRowProps = {
  task: Task;
  index: number;
  marker?: Marker;
  selected: boolean;
  showSelect: boolean;
  canMove?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  dragging?: boolean;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
  onDragHandlePointerDown?: (id: string, event: ReactPointerEvent<HTMLButtonElement>) => void;
  onCardPointerDown?: (id: string, event: ReactPointerEvent<HTMLLIElement>) => void;
  onToggleSelect: (id: string) => void;
  onToggleDone: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenMarker: (id: string) => void;
  onUpdateHeading: (id: string, heading: string | null) => void;
  onUpdateTitle: (id: string, title: string) => void;
};

function autoSizeTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

export function NoteRow({
  task,
  index,
  marker,
  selected,
  showSelect,
  canMove = false,
  canMoveUp = false,
  canMoveDown = false,
  dragging = false,
  onMoveUp,
  onMoveDown,
  onDragHandlePointerDown,
  onCardPointerDown,
  onToggleSelect,
  onToggleDone,
  onToggleArchive,
  onRemove,
  onOpenMarker,
  onUpdateHeading,
  onUpdateTitle,
}: NoteRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const [editingHeading, setEditingHeading] = useState(false);
  const [headingDraft, setHeadingDraft] = useState(task.heading ?? "");
  const [editingBody, setEditingBody] = useState(false);
  const [bodyDraft, setBodyDraft] = useState(task.title);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const hasHeading = Boolean(task.heading?.trim());
  const mightOverflow = task.title.length > EXPAND_FALLBACK_CHARS || task.title.includes("\n");
  const canToggleExpand = !editingBody && (expanded || overflows || mightOverflow);

  const measureOverflow = useCallback(() => {
    const el = bodyRef.current;
    if (!el || expanded || editingBody) return;
    setOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [expanded, editingBody]);

  useEffect(() => {
    measureOverflow();
    if (typeof ResizeObserver === "undefined" || !bodyRef.current) return;
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(bodyRef.current);
    return () => observer.disconnect();
  }, [measureOverflow]);

  useLayoutEffect(() => {
    if (!editingBody) return;
    autoSizeTextarea(textareaRef.current);
  }, [editingBody]);

  const cancelEditHeading = useCallback(() => {
    setEditingHeading(false);
    setHeadingDraft(task.heading ?? "");
  }, [task.heading]);

  const cancelEditBody = useCallback(() => {
    setEditingBody(false);
    setBodyDraft(task.title);
  }, [task.title]);

  // Esc cancela a edição inline sem recolher o painel.
  useEffect(() => {
    if (!editingHeading && !editingBody) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (editingHeading) cancelEditHeading();
      if (editingBody) cancelEditBody();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [editingHeading, editingBody, cancelEditHeading, cancelEditBody]);

  const beginEditHeading = () => {
    setHeadingDraft(task.heading ?? "");
    setEditingHeading(true);
  };

  const saveHeading = () => {
    onUpdateHeading(task.id, headingDraft);
    setEditingHeading(false);
  };

  const beginEditBody = () => {
    setBodyDraft(task.title);
    setEditingBody(true);
  };

  const saveBody = () => {
    const trimmed = bodyDraft.trim();
    if (trimmed && trimmed !== task.title) {
      onUpdateTitle(task.id, trimmed);
    } else {
      setBodyDraft(task.title);
    }
    setEditingBody(false);
  };

  const renderBody = (className: string) =>
    editingBody ? (
      <textarea
        ref={textareaRef}
        className={`note-body-editor ${className}`}
        value={bodyDraft}
        maxLength={MAX_BODY_LENGTH}
        rows={2}
        aria-label="Texto da nota"
        // biome-ignore lint/a11y/noAutofocus: foco intencional ao entrar em edição por duplo clique
        autoFocus
        onChange={(event) => {
          setBodyDraft(event.target.value);
          autoSizeTextarea(event.currentTarget);
        }}
        onBlur={saveBody}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            saveBody();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancelEditBody();
          }
        }}
      />
    ) : (
      <p
        ref={bodyRef}
        className={className}
        data-expanded={expanded}
        title="Clique duas vezes para editar o texto"
        onDoubleClick={beginEditBody}
      >
        {task.title}
      </p>
    );

  return (
    <li
      className="task"
      data-note-id={task.id}
      data-done={task.done}
      data-selected={selected}
      data-archived={task.archived === true}
      data-has-heading={hasHeading || editingHeading}
      data-dragging={dragging || undefined}
      onPointerDown={(event) => {
        if (!canMove || editingHeading || editingBody) return;
        onCardPointerDown?.(task.id, event);
      }}
    >
      <div className="task-head">
        <div className="task-lead">
          {canMove && (
            <button
              className="drag-handle"
              type="button"
              title="Arraste para mover (ou use as setas ↑/↓)"
              aria-label="Arrastar para mover nota"
              onPointerDown={(event) => onDragHandlePointerDown?.(task.id, event)}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" && canMoveUp) {
                  event.preventDefault();
                  onMoveUp?.(task.id);
                } else if (event.key === "ArrowDown" && canMoveDown) {
                  event.preventDefault();
                  onMoveDown?.(task.id);
                }
              }}
            >
              <GripVerticalIcon size={12} />
            </button>
          )}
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
              renderBody("task-title note-body")
            )}
          </div>
        </div>

        <div className="task-actions">
          {canMove && !editingHeading && (
            <div className="move-buttons">
              <button
                className="move-button"
                type="button"
                title="Mover para cima"
                aria-label="Mover nota para cima"
                disabled={!canMoveUp}
                onClick={() => onMoveUp?.(task.id)}
              >
                <ChevronUpIcon size={11} />
              </button>
              <button
                className="move-button"
                type="button"
                title="Mover para baixo"
                aria-label="Mover nota para baixo"
                disabled={!canMoveDown}
                onClick={() => onMoveDown?.(task.id)}
              >
                <ChevronDownIcon size={11} />
              </button>
            </div>
          )}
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

      {hasHeading && renderBody("note-body note-body-indented")}

      {(marker || canToggleExpand) && (
        <div className="task-foot">
          {marker ? (
            <button
              className="marker-chip"
              type="button"
              style={{
                borderColor: marker.color,
                color: marker.color,
                background: `color-mix(in srgb, ${marker.color} 15%, transparent)`,
              }}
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
