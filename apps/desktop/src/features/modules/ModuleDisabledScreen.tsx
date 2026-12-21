import { ChevronRightIcon, GearIcon } from "../../shared/ui/icons";
import type { SettingsTab } from "../settings/settings.types";
import { ModuleTabs } from "./ModuleTabs";
import type { ModuleSettings } from "./modules.types";

type ModuleDisabledScreenProps = {
  modules: ModuleSettings | undefined;
  onOpenSettings: (tab?: SettingsTab) => void;
  onClose: () => void;
};

/**
 * Tela exibida quando nenhum módulo está ativo. Mantém o acesso aos Ajustes
 * para que o usuário possa reativar um módulo sem reiniciar o app.
 */
export function ModuleDisabledScreen({
  modules,
  onOpenSettings,
  onClose,
}: ModuleDisabledScreenProps) {
  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          <div>
            <h1>Módulos</h1>
            <p>Nenhum módulo ativo</p>
          </div>
        </div>
        <div className="topbar-actions">
          <button
            className="icon-button"
            type="button"
            title="Ajustes"
            aria-label="Ajustes"
            onClick={() => onOpenSettings("modules")}
          >
            <GearIcon />
          </button>
          <button
            className="icon-button collapse"
            type="button"
            title="Recolher (Esc)"
            aria-label="Recolher (Esc)"
            onClick={onClose}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </header>

      <ModuleTabs
        modules={modules}
        active={null}
        onSelect={() => onOpenSettings("modules")}
        onOpenSettings={onOpenSettings}
      />

      <div className="empty">
        <span className="empty-ring" />
        <p>Nenhum módulo ativo</p>
        <span>Ative um módulo em Ajustes → Módulos</span>
        <button
          className="ghost-button module-empty-action"
          type="button"
          onClick={() => onOpenSettings("modules")}
        >
          Gerenciar módulos
        </button>
      </div>
    </>
  );
}
