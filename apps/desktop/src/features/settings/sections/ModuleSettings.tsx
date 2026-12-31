import {
  ActivityIcon,
  BellIcon,
  ChecklistIcon,
  GiftIcon,
  MusicIcon,
  TimerIcon,
  WrenchIcon,
} from "../../../shared/ui/icons";
import { SwitchRow } from "../../../shared/ui/primitives/SwitchRow";
import { MODULE_DEFINITIONS, PLANNED_MODULES } from "../../modules/modules.registry";
import type {
  ModuleId,
  ModuleSettings as ModuleSettingsState,
  PlannedModuleId,
} from "../../modules/modules.types";

type ModuleSettingsProps = {
  modules: ModuleSettingsState | undefined;
  onApplyModule: (module: ModuleId, enabled: boolean) => void;
};

function ModuleIcon({ id }: { id: ModuleId | PlannedModuleId }) {
  switch (id) {
    case "notes":
      return <ChecklistIcon size={17} className="module-icon module-icon-notes" />;
    case "giveaways":
      return <GiftIcon size={17} className="module-icon module-icon-giveaways" />;
    case "focus":
      return <TimerIcon size={17} className="module-icon module-icon-focus" />;
    case "reminders":
      return <BellIcon size={17} className="module-icon module-icon-planned" />;
    case "system":
      return <ActivityIcon size={17} className="module-icon module-icon-planned" />;
    case "media":
      return <MusicIcon size={17} className="module-icon module-icon-planned" />;
    case "tools":
      return <WrenchIcon size={17} className="module-icon module-icon-planned" />;
  }
}

/** Aba **Módulos**: liga/desliga módulos e mostra os planejados. */
export function ModuleSettings({ modules, onApplyModule }: ModuleSettingsProps) {
  const activeCount = MODULE_DEFINITIONS.filter((module) => modules?.[module.id] ?? true).length;

  return (
    <>
      <div className="section-head">
        <h2>Módulos ativos</h2>
        <span className="section-count">
          {activeCount} de {MODULE_DEFINITIONS.length}
        </span>
      </div>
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
              <div className="module-row-inner">
                <ModuleIcon id={module.id} />
                <SwitchRow
                  label={module.name}
                  hint={module.description}
                  checked={enabled}
                  onToggle={(checked) => onApplyModule(module.id, checked)}
                />
              </div>
            </div>
          );
        })}
      </div>

      <h2>Próximos módulos</h2>
      <div className="module-planned-list">
        {PLANNED_MODULES.map((module, index) => (
          <div
            key={module.id}
            className="module-planned"
            data-index={String(MODULE_DEFINITIONS.length + index + 1).padStart(2, "0")}
          >
            <ModuleIcon id={module.id} />
            <span className="monitor-main">
              <span className="monitor-label">
                <span>{module.name}</span>
                <span className="module-badge">planejado</span>
              </span>
              <span className="monitor-size">{module.description}</span>
            </span>
          </div>
        ))}
      </div>
      <p className="note module-footnote">
        Novos módulos serão registrados aqui e poderão ser ligados sem reinstalar o app.
      </p>
    </>
  );
}
