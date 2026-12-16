import { useCallback, useEffect, useRef, useState } from "react";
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

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;

  const targetEndRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      targetEndRef.current = null;
      return;
    }

    targetEndRef.current = Date.now() + remainingRef.current * 1000;

    const timer = window.setInterval(() => {
      const targetEnd = targetEndRef.current;
      if (targetEnd === null) return;

      const secondsLeft = Math.max(0, Math.round((targetEnd - Date.now()) / 1000));
      if (secondsLeft > 0) {
        remainingRef.current = secondsLeft;
        setRemaining(secondsLeft);
        return;
      }

      const next = tick(phaseRef.current, 1);
      phaseRef.current = next.phase;
      remainingRef.current = next.remaining;
      targetEndRef.current = Date.now() + next.remaining * 1000;
      setPhase(next.phase);
      setRemaining(next.remaining);
      if (next.completed) setCompleted((value) => value + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [running]);

  const start = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);
  const toggle = useCallback(() => setRunning((current) => !current), []);

  const reset = useCallback(() => {
    setRunning(false);
    const fresh = durationFor(phase);
    remainingRef.current = fresh;
    setRemaining(fresh);
  }, [phase]);

  const skip = useCallback(() => {
    setRunning(false);
    const next = nextPhase(phase);
    const fresh = next === "break" ? BREAK_SECONDS : FOCUS_SECONDS;
    phaseRef.current = next;
    remainingRef.current = fresh;
    setPhase(next);
    setRemaining(fresh);
  }, [phase]);

  return { phase, remaining, running, completed, start, pause, toggle, reset, skip };
}
