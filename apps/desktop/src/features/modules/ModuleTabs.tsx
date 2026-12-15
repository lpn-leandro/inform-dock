import { PlusIcon } from "../../shared/ui/icons";
import type { SettingsTab } from "../settings/settings.types";
import { isModuleEnabled, MODULE_DEFINITIONS } from "./modules.registry";
import type { ModuleId, ModuleSettings } from "./modules.types";

type ModuleTabsProps = {
  modules: ModuleSettings | undefined;
  active: ModuleId | null;
  /** Contadores exibidos ao lado do nome do módulo (ex.: ofertas novas). */
  badges?: Partial<Record<ModuleId, number>>;
  onSelect: (module: ModuleId) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
};

/** Navegação entre os módulos de topo. Módulos desligados aparecem desabilitados. */
export function ModuleTabs({ modules, active, badges, onSelect, onOpenSettings }: ModuleTabsProps) {
  return (
    <nav className="tabs" aria-label="Módulos">
      {MODULE_DEFINITIONS.map((module) => {
        const enabled = isModuleEnabled(modules, module.id);
        const badge = badges?.[module.id] ?? 0;
        return (
          <button
            key={module.id}
            className="tab"
            type="button"
            data-active={active === module.id}
            aria-current={active === module.id ? "page" : undefined}
            aria-label={
              enabled
                ? badge > 0
                  ? `${module.name}, ${badge} nova(s) oferta(s)`
                  : module.name
                : `${module.name} (desativado)`
            }
            disabled={!enabled}
            title={enabled ? module.description : "Ative este módulo em Ajustes → Módulos"}
            onClick={() => onSelect(module.id)}
          >
            {module.name}
            {badge > 0 && (
              <span className="tab-badge" aria-hidden="true">
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </button>
        );
      })}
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
