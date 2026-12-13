import { useEffect, useRef } from "react";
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

const FOCUSABLE =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function MarkerPicker({
  mode,
  selectedCount,
  markers,
  activeMarkerId,
  onPick,
  onClose,
  onManage,
}: MarkerPickerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusFirst = () => {
      const first = dialog?.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    };
    focusFirst();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (item) => item.offsetParent !== null,
      );
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !dialog.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !dialog.contains(current))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, []);

  return (
    <div className="picker-backdrop">
      <button
        className="picker-scrim"
        type="button"
        aria-label="Fechar seleção de marcador"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        className="picker"
        role="dialog"
        aria-modal="true"
        aria-label="Escolher marcador"
        tabIndex={-1}
      >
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
