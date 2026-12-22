import { useEffect } from "react";
import { ChevronRightIcon, GearIcon, PauseIcon, PlayIcon } from "../../shared/ui/icons";
import { PanelFooter } from "../../shared/ui/PanelFooter";
import { ModuleTabs } from "../modules/ModuleTabs";
import type { ModuleId, ModuleSettings } from "../modules/modules.types";
import type { SettingsTab, ShortcutChoice } from "../settings/settings.types";
import { durationFor, FOCUS_PRESETS, formatClock, getPreset, phaseLabel } from "./focus.logic";
import type { FocusController } from "./useFocusTimer";

const RING_RADIUS = 96;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type FocusScreenProps = {
  active: boolean;
  modules: ModuleSettings | undefined;
  focus: FocusController;
  shortcut?: ShortcutChoice;
  onSelectModule: (module: ModuleId) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onClose: () => void;
  onQuit?: () => void;
};

export function FocusScreen({
  active,
  modules,
  focus,
  shortcut,
  onSelectModule,
  onOpenSettings,
  onClose,
  onQuit,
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
  const totalSeconds = durationFor(focus.phase, focus.preset);
  const fraction = totalSeconds > 0 ? Math.min(1, Math.max(0, focus.remaining / totalSeconds)) : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - fraction);

  return (
    <>
      <div className="shell-header">
        <header className="topbar">
          <div className="brand">
            <span className="brand-dot" aria-hidden="true" />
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
              aria-label="Ajustes"
              onClick={() => onOpenSettings()}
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
          active="focus"
          onSelect={onSelectModule}
          onOpenSettings={onOpenSettings}
        />
      </div>

      <div className="focus" data-phase={focus.phase} data-running={focus.running}>
        <div className="focus-dial">
          <svg className="focus-ring" viewBox="0 0 208 208" aria-hidden="true">
            <circle className="focus-ring-track" cx="104" cy="104" r={RING_RADIUS} fill="none" />
            <circle
              className="focus-ring-progress"
              cx="104"
              cy="104"
              r={RING_RADIUS}
              fill="none"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div className="focus-dial-inner">
            <p className="focus-phase">{phase}</p>
            <time className="focus-clock" aria-live="off">
              {formatClock(focus.remaining)}
            </time>
          </div>
        </div>

        <div className="focus-panel">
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

          <p className="focus-hint">
            {focus.phase === "focus"
              ? `${activePreset.focusMinutes} minutos de concentração, sem trocar de janela.`
              : `${activePreset.breakMinutes} minutos para levantar, beber água e descansar os olhos.`}
          </p>

          <div className="focus-actions">
            <button className="ghost-button focus-primary" type="button" onClick={focus.toggle}>
              {focus.running ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
              <span>{focus.running ? "Pausar" : "Iniciar"}</span>
            </button>
            <div className="focus-secondary">
              <button className="ghost-button" type="button" onClick={focus.reset}>
                Reiniciar
              </button>
              <button className="ghost-button" type="button" onClick={focus.skip}>
                {focus.phase === "focus" ? "Ir para pausa" : "Voltar ao foco"}
              </button>
            </div>
          </div>

          <p className="focus-auto-note">Abre automaticamente ao concluir o bloco</p>

          <p className="focus-count" aria-live="polite">
            {focus.completed === 0
              ? "Nenhuma sessão concluída ainda."
              : `${focus.completed} sessão(ões) concluída(s) hoje.`}
          </p>
        </div>
      </div>

      <PanelFooter shortcut={shortcut} onQuit={onQuit} />
    </>
  );
}
