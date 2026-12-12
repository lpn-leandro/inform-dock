import { CheckIcon, CloseIcon } from "../../../shared/ui/icons";

type BulkBarProps = {
  selectedCount: number;
  allVisibleSelected: boolean;
  allSelectedDone: boolean;
  allSelectedArchived: boolean;
  confirmDelete: boolean;
  onToggleAll: () => void;
  onToggleDone: () => void;
  onToggleArchive: () => void;
  onOpenMarker: () => void;
  onDelete: () => void;
  onClear: () => void;
};

export function BulkBar({
  selectedCount,
  allVisibleSelected,
  allSelectedDone,
  allSelectedArchived,
  confirmDelete,
  onToggleAll,
  onToggleDone,
  onToggleArchive,
  onOpenMarker,
  onDelete,
  onClear,
}: BulkBarProps) {
  return (
    <div className="bulk-bar">
      {/* biome-ignore lint/a11y/useSemanticElements: checkbox estilizado como botão para manter o visual do painel */}
      <button
        className="bulk-master"
        type="button"
        role="checkbox"
        aria-checked={allVisibleSelected}
        aria-label="Selecionar todas as notas visíveis"
        data-checked={allVisibleSelected}
        onClick={onToggleAll}
      >
        {allVisibleSelected && <CheckIcon size={10} strokeWidth={2.6} />}
      </button>
      <span className="bulk-count">
        {selectedCount} selecionada{selectedCount > 1 ? "s" : ""}
      </span>
      <div className="bulk-actions">
        <button className="bulk-action" type="button" onClick={onToggleDone}>
          {allSelectedDone ? "Reabrir" : "Concluir"}
        </button>
        <button className="bulk-action" type="button" onClick={onToggleArchive}>
          {allSelectedArchived ? "Desarquivar" : "Arquivar"}
        </button>
        <button className="bulk-action" type="button" onClick={onOpenMarker}>
          Marcador
        </button>
        <button
          className="bulk-action bulk-danger"
          type="button"
          data-confirm={confirmDelete}
          onClick={onDelete}
        >
          {confirmDelete ? "Confirmar" : "Excluir"}
        </button>
        <button
          className="bulk-clear"
          type="button"
          title="Limpar seleção"
          aria-label="Limpar seleção"
          onClick={onClear}
        >
          <CloseIcon size={12} />
        </button>
      </div>
    </div>
  );
}
