import { ChevronRightIcon, GearIcon, PlusIcon } from "../../shared/ui/icons";
import type { SettingsTab } from "../settings/settings.types";

type ModuleDisabledScreenProps = {
  onOpenSettings: (tab?: SettingsTab) => void;
  onClose: () => void;
};

/**
 * Tela exibida quando nenhum módulo está ativo. Mantém o acesso aos Ajustes
 * para que o usuário possa reativar um módulo sem reiniciar o app.
 */
export function ModuleDisabledScreen({ onOpenSettings, onClose }: ModuleDisabledScreenProps) {
  return (
    <>
      <header className="topbar">
        <div className="brand">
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
            onClick={() => onOpenSettings("modules")}
          >
            <GearIcon />
          </button>
          <button
            className="icon-button collapse"
            type="button"
            title="Recolher (Esc)"
            onClick={onClose}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Módulos">
        <button className="tab" type="button" disabled>
          Notas
        </button>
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
