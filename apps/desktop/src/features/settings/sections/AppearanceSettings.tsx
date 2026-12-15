type AppearanceSettingsProps = {
  opacity: number;
  onApplyOpacity: (value: number, persist: boolean) => void;
};

/** Aba **Geral**: opacidade do painel. */
export function AppearanceSettings({ opacity, onApplyOpacity }: AppearanceSettingsProps) {
  const percent = Math.round(opacity * 100);

  return (
    <>
      <h2>Aparência</h2>
      <div className="range-row">
        <label htmlFor="panel-opacity">Opacidade do painel</label>
        <span className="range-value">{percent}%</span>
      </div>
      <input
        id="panel-opacity"
        className="range"
        type="range"
        min={40}
        max={100}
        step={1}
        value={percent}
        onChange={(event) => onApplyOpacity(Number(event.target.value) / 100, false)}
        onPointerUp={(event) => onApplyOpacity(Number(event.currentTarget.value) / 100, true)}
        onKeyUp={(event) => onApplyOpacity(Number(event.currentTarget.value) / 100, true)}
        onBlur={(event) => onApplyOpacity(Number(event.currentTarget.value) / 100, true)}
      />
    </>
  );
}
