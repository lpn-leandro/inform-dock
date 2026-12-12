import { CloseIcon } from "../../../shared/ui/icons";
import type { Marker } from "../../markers/markers.types";

type MarkerPickerProps = {
  mode: "task" | "bulk";
  selectedCount: number;
  markers: Marker[];
  activeMarkerId: string | null | undefined;
  onPick: (markerId: string | null) => void;
  onClose: () => void;
  onManage: () => void;
};

export function MarkerPicker({
  mode,
  selectedCount,
  markers,
  activeMarkerId,
  onPick,
  onClose,
  onManage,
}: MarkerPickerProps) {
  return (
    <div className="picker-backdrop">
      <button
        className="picker-scrim"
        type="button"
        aria-label="Fechar seleção de marcador"
        onClick={onClose}
      />
      <div className="picker" role="dialog" aria-modal="true" aria-label="Escolher marcador">
        <div className="picker-head">
          <span className="picker-title">
            {mode === "bulk"
              ? `Marcador para ${selectedCount} nota${selectedCount > 1 ? "s" : ""}`
              : "Marcador da nota"}
          </span>
          <button
            className="picker-close"
            type="button"
            title="Fechar"
            aria-label="Fechar"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="picker-list">
          <button
            className="picker-option"
            type="button"
            data-active={activeMarkerId === null}
            onClick={() => onPick(null)}
          >
            <span className="marker-swatch marker-swatch-empty" />
            Sem marcador
          </button>
          {markers.map((marker) => (
            <button
              key={marker.id}
              className="picker-option"
              type="button"
              data-active={activeMarkerId === marker.id}
              onClick={() => onPick(marker.id)}
            >
              <span className="marker-swatch" style={{ background: marker.color }} />
              {marker.name}
            </button>
          ))}
        </div>
        {markers.length === 0 && <p className="picker-empty">Nenhum marcador criado ainda.</p>}
        <button className="picker-manage" type="button" onClick={onManage}>
          Gerenciar marcadores
        </button>
      </div>
    </div>
  );
}
