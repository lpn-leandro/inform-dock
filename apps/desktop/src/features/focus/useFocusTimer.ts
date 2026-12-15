import { useCallback, useEffect, useState } from "react";
import {
  BREAK_SECONDS,
  durationFor,
  FOCUS_SECONDS,
  type FocusPhase,
  nextPhase,
  tick,
} from "./focus.logic";

export type FocusController = {
  phase: FocusPhase;
  remaining: number;
  running: boolean;
  completed: number;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
};

export function useFocusTimer(): FocusController {
  const [phase, setPhase] = useState<FocusPhase>("focus");
  const [remaining, setRemaining] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((current) => {
        const next = tick(phase, current);
        if (next.phase !== phase) setPhase(next.phase);
        if (next.completed) setCompleted((value) => value + 1);
        return next.remaining;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, phase]);

  const start = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);
  const toggle = useCallback(() => setRunning((current) => !current), []);

  const reset = useCallback(() => {
    setRunning(false);
    setRemaining(durationFor(phase));
  }, [phase]);

  const skip = useCallback(() => {
    setRunning(false);
    const next = nextPhase(phase);
    setPhase(next);
    setRemaining(next === "break" ? BREAK_SECONDS : FOCUS_SECONDS);
  }, [phase]);

  return { phase, remaining, running, completed, start, pause, toggle, reset, skip };
}
