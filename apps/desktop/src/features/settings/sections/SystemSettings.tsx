import { SwitchRow } from "../../../shared/ui/primitives/SwitchRow";
import type { Settings, ShortcutChoice } from "../settings.types";

type SystemSettingsProps = {
  settings: Settings | null;
  onToggleAutostart: (enabled: boolean) => void;
  onApplyShortcut: (shortcut: ShortcutChoice) => void;
};

/** Aba **Geral**: integração com o Windows (autostart e atalho global). */
export function SystemSettings({
  settings,
  onToggleAutostart,
  onApplyShortcut,
}: SystemSettingsProps) {
  return (
    <>
      <h2>Sistema</h2>
      <SwitchRow
        label="Iniciar com o Windows"
        hint="abre automaticamente ao entrar no Windows"
        checked={settings?.autostart ?? false}
        onToggle={(checked) => {
          if (!settings) return;
          onToggleAutostart(checked);
        }}
      />

      <h2>Atalho global</h2>
      <label className="setting-select">
        <span className="setting-select-label">Abrir e fechar o painel</span>
        <select
          className="marker-input"
          value={settings?.shortcut ?? "ctrl_space"}
          onChange={(event) => onApplyShortcut(event.target.value as ShortcutChoice)}
        >
          <option value="ctrl_space">Ctrl + Espaço</option>
          <option value="ctrl_shift_space">Ctrl + Shift + Espaço</option>
          <option value="ctrl_alt_space">Ctrl + Alt + Espaço</option>
          <option value="disabled">Desativado</option>
        </select>
      </label>
      <p className="note">
        Se outro programa já usa o atalho, escolha outra combinação. O painel continua abrindo ao
        encostar o mouse na borda.
      </p>
    </>
  );
}
