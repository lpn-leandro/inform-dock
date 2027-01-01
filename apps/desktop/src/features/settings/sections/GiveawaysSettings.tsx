import {
  GIVEAWAYS_REFRESH_OPTIONS,
  type GiveawaysPrefs,
  type GiveawaysRefreshInterval,
} from "../../giveaways/giveaways.prefs";

type GiveawaysSettingsProps = {
  prefs: GiveawaysPrefs;
  onUpdatePrefs: (patch: Partial<GiveawaysPrefs>) => void;
};

/**
 * Aba **Grátis**: preferências de atualização automática das ofertas.
 */
export function GiveawaysSettings({ prefs, onUpdatePrefs }: GiveawaysSettingsProps) {
  return (
    <>
      <div className="section-head">
        <h2>Atualização automática</h2>
      </div>
      <label className="setting-select">
        <span className="setting-select-label">Intervalo de atualização</span>
        <select
          className="marker-input"
          value={prefs.autoRefreshMinutes}
          onChange={(event) =>
            onUpdatePrefs({
              autoRefreshMinutes: Number(event.target.value) as GiveawaysRefreshInterval,
            })
          }
        >
          {GIVEAWAYS_REFRESH_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <p className="note">
        {prefs.autoRefreshMinutes === 0
          ? "As ofertas só serão atualizadas ao abrir o app ou clicar em Atualizar."
          : "As lojas são consultadas automaticamente enquanto o módulo de jogos grátis estiver ativo."}
      </p>
    </>
  );
}
