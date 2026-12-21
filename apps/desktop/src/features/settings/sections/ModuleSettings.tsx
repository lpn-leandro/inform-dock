import { SwitchRow } from "../../../shared/ui/primitives/SwitchRow";
import { MODULE_DEFINITIONS, PLANNED_MODULES } from "../../modules/modules.registry";
import type { ModuleId, ModuleSettings as ModuleSettingsState } from "../../modules/modules.types";

type ModuleSettingsProps = {
  modules: ModuleSettingsState | undefined;
  onApplyModule: (module: ModuleId, enabled: boolean) => void;
};

/** Aba **Módulos**: liga/desliga módulos e mostra os planejados. */
export function ModuleSettings({ modules, onApplyModule }: ModuleSettingsProps) {
  return (
    <>
      <h2>Módulos ativos</h2>
      <p className="note">
        Ative apenas os módulos que você usa. Desativar um módulo não apaga os dados; eles continuam
        salvos e voltam ao reativar.
      </p>

      <div className="module-list">
        {MODULE_DEFINITIONS.map((module, index) => {
          const enabled = modules?.[module.id] ?? true;
          return (
            <div
              key={module.id}
              className="module-row"
              data-index={String(index + 1).padStart(2, "0")}
            >
              <SwitchRow
                label={module.name}
                hint={module.description}
                checked={enabled}
                onToggle={(checked) => onApplyModule(module.id, checked)}
              />
            </div>
          );
        })}
      </div>

      <h2>Próximos módulos</h2>
      {PLANNED_MODULES.map((module, index) => (
        <div
          key={module.id}
          className="module-planned"
          data-index={String(MODULE_DEFINITIONS.length + index + 1).padStart(2, "0")}
        >
          <span className="monitor-main">
            <span className="monitor-label">
              {module.name}
              <span className="module-badge">planejado</span>
            </span>
            <span className="monitor-size">{module.description}</span>
          </span>
        </div>
      ))}
      <p className="note">
        Novos módulos serão registrados aqui e poderão ser ligados sem reinstalar o app.
      </p>
    </>
  );
}
