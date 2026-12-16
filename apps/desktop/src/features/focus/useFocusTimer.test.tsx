import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BREAK_SECONDS, FOCUS_SECONDS } from "./focus.logic";
import { useFocusTimer } from "./useFocusTimer";

afterEach(() => {
  vi.useRealTimers();
});

describe("useFocusTimer", () => {
  it("começa parado no foco de 25 minutos", () => {
    const { result } = renderHook(() => useFocusTimer());
    expect(result.current.phase).toBe("focus");
    expect(result.current.remaining).toBe(FOCUS_SECONDS);
    expect(result.current.running).toBe(false);
  });

  it("conta o tempo enquanto está rodando", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFocusTimer());

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(1000));

    expect(result.current.remaining).toBe(FOCUS_SECONDS - 1);
    expect(result.current.running).toBe(true);
  });

  it("troca para a pausa ao terminar o foco e conta a sessão", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFocusTimer());

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(FOCUS_SECONDS * 1000));

    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(BREAK_SECONDS);
    expect(result.current.completed).toBe(1);
  });

  it("reinicia a fase atual e pula para a próxima", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFocusTimer());

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(3000));
    act(() => result.current.reset());
    expect(result.current.remaining).toBe(FOCUS_SECONDS);
    expect(result.current.running).toBe(false);

    act(() => result.current.skip());
    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(BREAK_SECONDS);
  });

  it("recupera o tempo real quando o relógio avança mais rápido que os ticks", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useFocusTimer());

    act(() => result.current.start());
    const now = Date.now();
    vi.setSystemTime(now + 10_000);
    act(() => vi.advanceTimersByTime(1000));

    expect(result.current.remaining).toBe(FOCUS_SECONDS - 11);
  });

  it("troca de ciclo mantendo 25/5 como padrão e chama onPhaseComplete ao terminar", () => {
    vi.useFakeTimers();
    const onPhaseComplete = vi.fn();
    const { result } = renderHook(() => useFocusTimer({ onPhaseComplete }));

    expect(result.current.preset).toBe("25-5");

    act(() => result.current.selectPreset("15-3"));
    expect(result.current.preset).toBe("15-3");
    expect(result.current.remaining).toBe(15 * 60);

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(15 * 60 * 1000));

    expect(onPhaseComplete).toHaveBeenCalledWith("focus");
    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(3 * 60);
  });
});
