import { describe, expect, it } from "vitest";
import {
  BREAK_SECONDS,
  durationFor,
  FOCUS_SECONDS,
  formatClock,
  nextPhase,
  phaseLabel,
  tick,
} from "./focus.logic";

describe("focus.logic", () => {
  it("formata o relógio em mm:ss", () => {
    expect(formatClock(FOCUS_SECONDS)).toBe("25:00");
    expect(formatClock(65)).toBe("01:05");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-5)).toBe("00:00");
    expect(formatClock(59.9)).toBe("00:59");
  });

  it("define a duração de cada fase", () => {
    expect(durationFor("focus")).toBe(25 * 60);
    expect(durationFor("break")).toBe(5 * 60);
    expect(phaseLabel("focus")).toBe("Foco");
    expect(phaseLabel("break")).toBe("Pausa");
  });

  it("alterna entre foco e pausa", () => {
    expect(nextPhase("focus")).toBe("break");
    expect(nextPhase("break")).toBe("focus");
  });

  it("desconta um segundo e troca de fase ao zerar", () => {
    expect(tick("focus", 100)).toEqual({ phase: "focus", remaining: 99, completed: false });
    expect(tick("focus", 1)).toEqual({
      phase: "break",
      remaining: BREAK_SECONDS,
      completed: true,
    });
    expect(tick("break", 1)).toEqual({
      phase: "focus",
      remaining: FOCUS_SECONDS,
      completed: false,
    });
  });
});
