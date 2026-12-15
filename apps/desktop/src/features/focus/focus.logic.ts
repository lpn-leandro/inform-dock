export type FocusPhase = "focus" | "break";

export const FOCUS_SECONDS = 25 * 60;
export const BREAK_SECONDS = 5 * 60;

export function durationFor(phase: FocusPhase): number {
  return phase === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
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
): { phase: FocusPhase; remaining: number; completed: boolean } {
  if (remaining > 1) {
    return { phase, remaining: remaining - 1, completed: false };
  }
  const next = nextPhase(phase);
  return { phase: next, remaining: durationFor(next), completed: phase === "focus" };
}
