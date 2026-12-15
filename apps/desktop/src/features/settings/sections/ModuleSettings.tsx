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

      {MODULE_DEFINITIONS.map((module) => {
        const enabled = modules?.[module.id] ?? true;
        return (
          <SwitchRow
            key={module.id}
            label={module.name}
            hint={module.description}
            checked={enabled}
            onToggle={(checked) => onApplyModule(module.id, checked)}
          />
        );
      })}

      <h2>Próximos módulos</h2>
      {PLANNED_MODULES.map((module) => (
        <div key={module.id} className="module-planned">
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
