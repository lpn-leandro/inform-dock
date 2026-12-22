import type { PointerEvent as ReactPointerEvent } from "react";
import type { Side } from "../settings/settings.types";

type SizeAxis = "x" | "y" | "thickness";
type SizeMode = "up" | "down" | "left" | "right";

type PanelGripsProps = {
  side: Side;
  horizontal: boolean;
  customHeight: number | null;
  customWidth: number | null;
  customThickness: number | null;
  beginSize: (axis: SizeAxis, mode: SizeMode) => (event: ReactPointerEvent<HTMLDivElement>) => void;
  moveSize: (event: ReactPointerEvent<HTMLDivElement>) => void;
  endSize: () => void;
  beginMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  moveMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  endMove: () => void;
};

export function PanelGrips({
  side,
  horizontal,
  customHeight,
  customWidth,
  customThickness,
  beginSize,
  moveSize,
  endSize,
  beginMove,
  moveMove,
  endMove,
}: PanelGripsProps) {
  const thicknessLabel = customThickness !== null ? `${Math.round(customThickness)} px` : "380 px";
  const horizontalLabel =
    customWidth !== null || customHeight !== null
      ? `${customWidth !== null ? Math.round(customWidth) : 1080} × ${customHeight !== null ? Math.round(customHeight) : 380} px`
      : null;

  return (
    <>
      {!horizontal && side === "right" && (
        <div
          className="grip grip-left"
          data-resizable={customThickness !== null}
          title={
            customThickness !== null
              ? `Arraste para redimensionar (${thicknessLabel})`
              : "Borda interna do painel"
          }
          onPointerDown={customThickness !== null ? beginSize("thickness", "left") : undefined}
          onPointerMove={customThickness !== null ? moveSize : undefined}
          onPointerUp={customThickness !== null ? endSize : undefined}
          onPointerCancel={customThickness !== null ? endSize : undefined}
        >
          {customThickness !== null && <span className="grip-badge">{thicknessLabel}</span>}
        </div>
      )}
      {!horizontal && side === "left" && (
        <div
          className="grip grip-right"
          data-resizable={customThickness !== null}
          title={
            customThickness !== null
              ? `Arraste para redimensionar (${thicknessLabel})`
              : "Borda interna do painel"
          }
          onPointerDown={customThickness !== null ? beginSize("thickness", "right") : undefined}
          onPointerMove={customThickness !== null ? moveSize : undefined}
          onPointerUp={customThickness !== null ? endSize : undefined}
          onPointerCancel={customThickness !== null ? endSize : undefined}
        >
          {customThickness !== null && <span className="grip-badge">{thicknessLabel}</span>}
        </div>
      )}
      {customHeight !== null && (
        <>
          {!(horizontal && side === "top") && (
            <div
              className="grip grip-top"
              data-resizable="true"
              onPointerDown={beginSize("y", "up")}
              onPointerMove={moveSize}
              onPointerUp={endSize}
              onPointerCancel={endSize}
            />
          )}
          {!(horizontal && side === "bottom") && (
            <div
              className="grip grip-bottom"
              data-resizable="true"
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
            data-resizable="true"
            onPointerDown={beginSize("x", "left")}
            onPointerMove={moveSize}
            onPointerUp={endSize}
            onPointerCancel={endSize}
          />
          <div
            className="grip grip-right"
            data-resizable="true"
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
        >
          {horizontalLabel && <span className="move-grip-meta">{horizontalLabel}</span>}
        </div>
      )}
    </>
  );
}
