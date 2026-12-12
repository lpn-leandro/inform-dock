import { ArchiveIcon, CheckIcon, CloseIcon, TagIcon } from "../../../shared/ui/icons";
import type { Marker } from "../../markers/markers.types";
import type { Task } from "../notes.types";

type NoteRowProps = {
  task: Task;
  index: number;
  marker?: Marker;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onToggleDone: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenMarker: (id: string) => void;
};

export function NoteRow({
  task,
  index,
  marker,
  selected,
  onToggleSelect,
  onToggleDone,
  onToggleArchive,
  onRemove,
  onOpenMarker,
}: NoteRowProps) {
  return (
    <li
      className="task"
      data-done={task.done}
      data-selected={selected}
      data-archived={task.archived === true}
    >
      <span className="task-index">{String(index + 1).padStart(2, "0")}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: checkbox estilizado como botão para manter o visual do painel */}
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
      <div className="task-main">
        <span className="task-title">{task.title}</span>
        {marker && (
          <button
            className="marker-chip"
            type="button"
            style={{ borderColor: marker.color }}
            title="Trocar marcador"
            onClick={() => onOpenMarker(task.id)}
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
            onClick={() => onOpenMarker(task.id)}
          >
            <TagIcon />
          </button>
        )}
        <button
          className="done-button"
          type="button"
          data-done={task.done}
          title={task.done ? "Reabrir nota" : "Concluir nota"}
          aria-label={task.done ? "Reabrir nota" : "Concluir nota"}
          onClick={() => onToggleDone(task.id)}
        >
          <CheckIcon />
        </button>
        {(task.done || task.archived) && (
          <button
            className="archive-button"
            type="button"
            data-archived={task.archived === true}
            title={task.archived ? "Desarquivar nota" : "Arquivar nota"}
            aria-label={task.archived ? "Desarquivar nota" : "Arquivar nota"}
            onClick={() => onToggleArchive(task.id)}
          >
            <ArchiveIcon archived={task.archived === true} />
          </button>
        )}
        <button
          className="remove"
          type="button"
          title="Remover"
          aria-label="Remover nota"
          onClick={() => onRemove(task.id)}
        >
          <CloseIcon />
        </button>
      </div>
    </li>
  );
}
