import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "../../test/a11y";
import { FocusScreen } from "./FocusScreen";
import type { FocusController } from "./useFocusTimer";

function controller(overrides: Partial<FocusController> = {}): FocusController {
  return {
    phase: "focus",
    preset: "25-5",
    remaining: 25 * 60,
    running: false,
    completed: 0,
    start: vi.fn(),
    pause: vi.fn(),
    toggle: vi.fn(),
    reset: vi.fn(),
    skip: vi.fn(),
    selectPreset: vi.fn(),
    ...overrides,
  };
}

function renderScreen(focus: FocusController = controller()) {
  render(
    <FocusScreen
      active
      modules={{ notes: true, giveaways: true, focus: true }}
      focus={focus}
      onSelectModule={vi.fn()}
      onOpenSettings={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  return focus;
}

describe("FocusScreen", () => {
  it("não tem violações de acessibilidade", async () => {
    renderScreen();
    await expectNoA11yViolations();
  });

  it("mostra o relógio e alterna iniciar/pausar", async () => {
    const user = userEvent.setup();
    const focus = renderScreen();

    expect(screen.getByText("25:00")).toBeInTheDocument();
    expect(screen.getAllByText("Foco")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Iniciar" }));

    expect(focus.toggle).toHaveBeenCalledOnce();
  });

  it("mostra o estado em andamento", () => {
    renderScreen(controller({ running: true, remaining: 60, completed: 2 }));

    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(screen.getByText("01:00")).toBeInTheDocument();
    expect(screen.getByText("2 sessão(ões) concluída(s) hoje.")).toBeInTheDocument();
  });

  it("reinicia e pula de fase", async () => {
    const user = userEvent.setup();
    const focus = renderScreen(controller({ phase: "break", remaining: 120 }));

    expect(screen.getByText("Pausa")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reiniciar" }));
    await user.click(screen.getByRole("button", { name: "Voltar ao foco" }));

    expect(focus.reset).toHaveBeenCalledOnce();
    expect(focus.skip).toHaveBeenCalledOnce();
  });

  it("permite trocar o ciclo do pomodoro", async () => {
    const user = userEvent.setup();
    const focus = renderScreen();

    expect(screen.getByRole("button", { name: "25/5" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "50/10" }));

    expect(focus.selectPreset).toHaveBeenCalledWith("50-10");
  });
});
