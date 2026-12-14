import { PlusIcon } from "../../shared/ui/icons";
import type { SettingsTab } from "../settings/settings.types";
import { isModuleEnabled, MODULE_DEFINITIONS } from "./modules.registry";
import type { ModuleId, ModuleSettings } from "./modules.types";

type ModuleTabsProps = {
  modules: ModuleSettings | undefined;
  active: ModuleId | null;
  onSelect: (module: ModuleId) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
};

/** Navegação entre os módulos de topo. Módulos desligados aparecem desabilitados. */
export function ModuleTabs({ modules, active, onSelect, onOpenSettings }: ModuleTabsProps) {
  return (
    <nav className="tabs" aria-label="Módulos">
      {MODULE_DEFINITIONS.map((module) => {
        const enabled = isModuleEnabled(modules, module.id);
        return (
          <button
            key={module.id}
            className="tab"
            type="button"
            data-active={active === module.id}
            aria-current={active === module.id ? "page" : undefined}
            disabled={!enabled}
            title={enabled ? module.description : "Ative este módulo em Ajustes → Módulos"}
            onClick={() => onSelect(module.id)}
          >
            {module.name}
          </button>
        );
      })}
      <button className="tab" type="button" disabled title="Em breve">
        Em breve
      </button>
      <button
        className="tab-add"
        type="button"
        title="Gerenciar módulos"
        aria-label="Gerenciar módulos"
        onClick={() => onOpenSettings("modules")}
      >
        <PlusIcon />
      </button>
    </nav>
  );
}
