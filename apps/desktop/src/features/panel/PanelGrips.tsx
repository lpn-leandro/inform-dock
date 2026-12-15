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
  return (
    <>
      {!horizontal && customThickness !== null && (
        <>
          {side === "right" && (
            <div
              className="grip grip-left"
              onPointerDown={beginSize("thickness", "left")}
              onPointerMove={moveSize}
              onPointerUp={endSize}
              onPointerCancel={endSize}
            />
          )}
          {side === "left" && (
            <div
              className="grip grip-right"
              onPointerDown={beginSize("thickness", "right")}
              onPointerMove={moveSize}
              onPointerUp={endSize}
              onPointerCancel={endSize}
            />
          )}
        </>
      )}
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
    </>
  );
}
