import { Fragment } from "react";
import type { ShortcutChoice } from "../../features/settings/settings.types";

type PanelFooterProps = {
  shortcut?: ShortcutChoice;
  onQuit?: () => void;
};

const SHORTCUT_KEYS: Record<ShortcutChoice, string[] | null> = {
  ctrl_space: ["Ctrl", "Space"],
  ctrl_shift_space: ["Ctrl", "Shift", "Space"],
  ctrl_alt_space: ["Ctrl", "Alt", "Space"],
  disabled: null,
};

/** Rodapé global consistente em todas as telas do painel. */
export function PanelFooter({ shortcut = "ctrl_space", onQuit }: PanelFooterProps) {
  const keys = SHORTCUT_KEYS[shortcut];

  return (
    <footer className="footer">
      <span className="hint">
        {keys ? (
          <>
            {keys.map((key, index) => (
              <Fragment key={key}>
                {index > 0 && <span className="hint-sep">+</span>}
                <kbd>{key}</kbd>
              </Fragment>
            ))}
            <span className="hint-label">abre e fecha</span>
          </>
        ) : (
          <span className="hint-label">Atalho global desativado</span>
        )}
      </span>
      {onQuit && (
        <button className="quit" type="button" onClick={onQuit}>
          Sair
        </button>
      )}
    </footer>
  );
}
