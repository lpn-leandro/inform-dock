import { useEffect } from "react";
import { ChevronRightIcon, GearIcon } from "../../shared/ui/icons";
import { ModuleTabs } from "../modules/ModuleTabs";
import type { ModuleId, ModuleSettings } from "../modules/modules.types";
import type { SettingsTab } from "../settings/settings.types";
import { FOCUS_PRESETS, formatClock, getPreset, phaseLabel } from "./focus.logic";
import type { FocusController } from "./useFocusTimer";

type FocusScreenProps = {
  active: boolean;
  modules: ModuleSettings | undefined;
  focus: FocusController;
  onSelectModule: (module: ModuleId) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onClose: () => void;
};

export function FocusScreen({
  active,
  modules,
  focus,
  onSelectModule,
  onOpenSettings,
  onClose,
}: FocusScreenProps) {
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);

  const phase = phaseLabel(focus.phase);
  const activePreset = getPreset(focus.preset);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <div>
            <h1>
              InformDock<span className="tm">™</span>
            </h1>
            <p>Um bloco de cada vez</p>
          </div>
        </div>
        <div className="topbar-actions">
          <button
            className="icon-button"
            type="button"
            title="Ajustes"
            onClick={() => onOpenSettings()}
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

      <ModuleTabs
        modules={modules}
        active="focus"
        onSelect={onSelectModule}
        onOpenSettings={onOpenSettings}
      />

      <div className="focus" data-phase={focus.phase}>
        <fieldset className="focus-presets" aria-label="Ciclo Pomodoro">
          {FOCUS_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="focus-preset"
              data-active={focus.preset === preset.id}
              aria-pressed={focus.preset === preset.id}
              title={`${preset.focusMinutes} min de foco e ${preset.breakMinutes} min de pausa`}
              onClick={() => focus.selectPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </fieldset>

        <div className="focus-dial">
          <span className="focus-dial-fill" data-running={focus.running} aria-hidden="true" />
          <p className="focus-phase">{phase}</p>
          <time className="focus-clock" aria-live="off">
            {formatClock(focus.remaining)}
          </time>
        </div>
        <p className="focus-hint">
          {focus.phase === "focus"
            ? `${activePreset.focusMinutes} minutos de concentração, sem trocar de janela.`
            : `${activePreset.breakMinutes} minutos para levantar, beber água e descansar os olhos.`}
        </p>

        <div className="focus-actions">
          <button className="ghost-button focus-primary" type="button" onClick={focus.toggle}>
            {focus.running ? "Pausar" : "Iniciar"}
          </button>
          <button className="ghost-button" type="button" onClick={focus.reset}>
            Reiniciar
          </button>
          <button className="ghost-button" type="button" onClick={focus.skip}>
            {focus.phase === "focus" ? "Ir para pausa" : "Voltar ao foco"}
          </button>
        </div>

        <p className="focus-count" aria-live="polite">
          {focus.completed === 0
            ? "Nenhuma sessão concluída ainda."
            : `${focus.completed} sessão(ões) concluída(s) hoje.`}
        </p>
      </div>
    </>
  );
}
