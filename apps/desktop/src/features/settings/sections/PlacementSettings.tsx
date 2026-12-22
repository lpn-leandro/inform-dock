import { DesktopIcon } from "../../../shared/ui/icons";
import { OptionCard } from "../../../shared/ui/primitives/OptionCard";
import { SegmentedControl } from "../../../shared/ui/primitives/SegmentedControl";
import type { Settings, Side } from "../settings.types";

type PlacementSettingsProps = {
  settings: Settings | null;
  side: Side;
  horizontal: boolean;
  customHeight: number | null;
  customWidth: number | null;
  customThickness: number | null;
  onApplySettings: (side: Side, monitor: Settings["monitor"]) => void;
  onApplyHeight: (height: number | null) => void;
  onApplyWidth: (width: number | null) => void;
  onApplyThickness: (thickness: number | null) => void;
};

/** Aba **Geral**: borda (grade 3×3), monitor e tamanho do painel. */
export function PlacementSettings({
  settings,
  side,
  horizontal,
  customHeight,
  customWidth,
  customThickness,
  onApplySettings,
  onApplyHeight,
  onApplyWidth,
  onApplyThickness,
}: PlacementSettingsProps) {
  const monitor = settings?.monitor ?? "primary";
  const followCursor = monitor === "cursor";

  return (
    <>
      <h2>Posição</h2>
      {/* biome-ignore lint/a11y/useSemanticElements: grade visual 3x3 de bordas da tela */}
      <div className="edge-picker" role="group" aria-label="Posição do painel">
        <div className="edge-spacer" aria-hidden="true" />
        <button
          type="button"
          className="edge-btn"
          data-active={side === "top"}
          aria-pressed={side === "top"}
          onClick={() => onApplySettings("top", monitor)}
        >
          Topo
        </button>
        <div className="edge-spacer" aria-hidden="true" />

        <button
          type="button"
          className="edge-btn"
          data-active={side === "left"}
          aria-pressed={side === "left"}
          onClick={() => onApplySettings("left", monitor)}
        >
          Esquerda
        </button>
        <div className="edge-center" aria-hidden="true">
          <DesktopIcon size={16} />
        </div>
        <button
          type="button"
          className="edge-btn"
          data-active={side === "right"}
          aria-pressed={side === "right"}
          onClick={() => onApplySettings("right", monitor)}
        >
          Direita
        </button>

        <div className="edge-spacer" aria-hidden="true" />
        <button
          type="button"
          className="edge-btn"
          data-active={side === "bottom"}
          aria-pressed={side === "bottom"}
          onClick={() => onApplySettings("bottom", monitor)}
        >
          Base
        </button>
        <div className="edge-spacer" aria-hidden="true" />
      </div>

      <h2>Monitor</h2>
      <div className="monitors">
        {settings?.monitors.map((item) => (
          <OptionCard
            key={item.index}
            label={item.label}
            hint={`${item.width} × ${item.height}`}
            badge={item.primary ? "principal" : undefined}
            active={!followCursor && settings.active_index === item.index}
            onClick={() => onApplySettings(side, item.index)}
          />
        ))}
        <OptionCard
          label="Seguir o cursor"
          hint="o painel acompanha o monitor em uso"
          active={followCursor}
          onClick={() => onApplySettings(side, "cursor")}
        />
      </div>

      {horizontal ? (
        <>
          <h2>Largura</h2>
          <SegmentedControl
            label="Largura"
            value={customWidth === null ? "full" : "custom"}
            options={[
              { id: "full", label: "Tela inteira" },
              { id: "custom", label: "Personalizada" },
            ]}
            onSelect={(choice) =>
              onApplyWidth(
                choice === "full"
                  ? null
                  : (customWidth ??
                      Math.round((settings?.length ?? settings?.available_width ?? 1920) * 0.62)),
              )
            }
          />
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
          <SegmentedControl
            label="Espessura"
            value={customHeight === null ? "default" : "custom"}
            options={[
              { id: "default", label: "Padrão" },
              { id: "custom", label: "Personalizada" },
            ]}
            onSelect={(choice) =>
              onApplyHeight(
                choice === "default"
                  ? null
                  : (customHeight ?? Math.round(settings?.thickness ?? 380)),
              )
            }
          />
          {customHeight !== null && (
            <p className="note">
              <strong>{Math.round(customHeight)} px</strong> de espessura — arraste a alça na borda
              interna do painel.
            </p>
          )}
        </>
      ) : (
        <>
          <h2>Largura do painel</h2>
          <SegmentedControl
            label="Largura do painel"
            value={customThickness === null ? "default" : "custom"}
            options={[
              { id: "default", label: "Padrão" },
              { id: "custom", label: "Personalizada" },
            ]}
            onSelect={(choice) =>
              onApplyThickness(
                choice === "default"
                  ? null
                  : (customThickness ?? Math.round(settings?.thickness ?? 380)),
              )
            }
          />
          {customThickness !== null && (
            <p className="note">
              <strong>{Math.round(customThickness)} px</strong> de largura — arraste a alça na borda
              interna do painel.
            </p>
          )}

          <h2>Altura</h2>
          <SegmentedControl
            label="Altura"
            value={customHeight === null ? "full" : "custom"}
            options={[
              { id: "full", label: "Tela inteira" },
              { id: "custom", label: "Personalizada" },
            ]}
            onSelect={(choice) =>
              onApplyHeight(
                choice === "full"
                  ? null
                  : (customHeight ?? Math.round((settings?.available_height ?? 1080) * 0.72)),
              )
            }
          />
          {customHeight !== null && (
            <p className="note">
              <strong>{Math.round(customHeight)} px</strong> de altura — arraste as alças no topo ou
              na base do painel.
            </p>
          )}
        </>
      )}
    </>
  );
}
