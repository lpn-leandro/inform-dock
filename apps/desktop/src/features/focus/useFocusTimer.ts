import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_FOCUS_PRESET,
  durationFor,
  FOCUS_SECONDS,
  type FocusPhase,
  type FocusPresetId,
  nextPhase,
  tick,
} from "./focus.logic";
import { playFocusFinish, playFocusStart } from "./focus.sound";

export type FocusController = {
  phase: FocusPhase;
  preset: FocusPresetId;
  remaining: number;
  running: boolean;
  completed: number;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  selectPreset: (preset: FocusPresetId) => void;
};

type UseFocusTimerOptions = {
  onPhaseComplete?: (completedPhase: FocusPhase) => void;
};

export function useFocusTimer(options?: UseFocusTimerOptions): FocusController {
  const [phase, setPhase] = useState<FocusPhase>("focus");
  const [preset, setPreset] = useState<FocusPresetId>(DEFAULT_FOCUS_PRESET);
  const [remaining, setRemaining] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const presetRef = useRef(preset);
  presetRef.current = preset;

  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;

  const runningRef = useRef(running);
  runningRef.current = running;

  const onPhaseCompleteRef = useRef(options?.onPhaseComplete);
  onPhaseCompleteRef.current = options?.onPhaseComplete;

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

      const finishedPhase = phaseRef.current;
      const next = tick(finishedPhase, 1, presetRef.current);
      phaseRef.current = next.phase;
      remainingRef.current = next.remaining;
      targetEndRef.current = Date.now() + next.remaining * 1000;
      setPhase(next.phase);
      setRemaining(next.remaining);
      if (next.completed) setCompleted((value) => value + 1);
      playFocusFinish();
      onPhaseCompleteRef.current?.(finishedPhase);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [running]);

  const start = useCallback(() => {
    if (!runningRef.current) {
      runningRef.current = true;
      playFocusStart();
      setRunning(true);
    }
  }, []);

  const pause = useCallback(() => {
    runningRef.current = false;
    setRunning(false);
  }, []);

  const toggle = useCallback(() => {
    const next = !runningRef.current;
    runningRef.current = next;
    if (next) playFocusStart();
    setRunning(next);
  }, []);

  const reset = useCallback(() => {
    runningRef.current = false;
    setRunning(false);
    const fresh = durationFor(phaseRef.current, presetRef.current);
    remainingRef.current = fresh;
    setRemaining(fresh);
  }, []);

  const skip = useCallback(() => {
    runningRef.current = false;
    setRunning(false);
    const next = nextPhase(phaseRef.current);
    const fresh = durationFor(next, presetRef.current);
    phaseRef.current = next;
    remainingRef.current = fresh;
    setPhase(next);
    setRemaining(fresh);
  }, []);

  const selectPreset = useCallback((nextPreset: FocusPresetId) => {
    runningRef.current = false;
    setRunning(false);
    presetRef.current = nextPreset;
    phaseRef.current = "focus";
    const fresh = durationFor("focus", nextPreset);
    remainingRef.current = fresh;
    setPreset(nextPreset);
    setPhase("focus");
    setRemaining(fresh);
  }, []);

  return {
    phase,
    preset,
    remaining,
    running,
    completed,
    start,
    pause,
    toggle,
    reset,
    skip,
    selectPreset,
  };
}
