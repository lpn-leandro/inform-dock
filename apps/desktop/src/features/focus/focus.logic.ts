export type FocusPhase = "focus" | "break";

export type FocusPresetId = "15-3" | "25-5" | "50-10" | "90-20";

export type FocusPreset = {
  id: FocusPresetId;
  label: string;
  focusMinutes: number;
  breakMinutes: number;
};

export const FOCUS_PRESETS: readonly FocusPreset[] = [
  { id: "15-3", label: "15/3", focusMinutes: 15, breakMinutes: 3 },
  { id: "25-5", label: "25/5", focusMinutes: 25, breakMinutes: 5 },
  { id: "50-10", label: "50/10", focusMinutes: 50, breakMinutes: 10 },
  { id: "90-20", label: "90/20", focusMinutes: 90, breakMinutes: 20 },
];

export const DEFAULT_FOCUS_PRESET: FocusPresetId = "25-5";
export const FOCUS_SECONDS = 25 * 60;
export const BREAK_SECONDS = 5 * 60;

export function getPreset(presetId: FocusPresetId = DEFAULT_FOCUS_PRESET): FocusPreset {
  return FOCUS_PRESETS.find((preset) => preset.id === presetId) ?? FOCUS_PRESETS[1];
}

export function durationFor(
  phase: FocusPhase,
  presetId: FocusPresetId = DEFAULT_FOCUS_PRESET,
): number {
  const preset = getPreset(presetId);
  return (phase === "focus" ? preset.focusMinutes : preset.breakMinutes) * 60;
}

export function phaseLabel(phase: FocusPhase): string {
  return phase === "focus" ? "Foco" : "Pausa";
}

/** Formata segundos como `mm:ss`, arredondando para baixo e sem valores negativos. */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

/** Alterna entre foco e pausa. */
export function nextPhase(phase: FocusPhase): FocusPhase {
  return phase === "focus" ? "break" : "focus";
}

/** Avança um segundo; ao chegar a zero troca de fase e reinicia o relógio. */
export function tick(
  phase: FocusPhase,
  remaining: number,
  presetId: FocusPresetId = DEFAULT_FOCUS_PRESET,
): { phase: FocusPhase; remaining: number; completed: boolean } {
  if (remaining > 1) {
    return { phase, remaining: remaining - 1, completed: false };
  }
  const next = nextPhase(phase);
  return { phase: next, remaining: durationFor(next, presetId), completed: phase === "focus" };
}
