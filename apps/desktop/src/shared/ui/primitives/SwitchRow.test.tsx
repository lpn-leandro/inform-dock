import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SwitchRow } from "./SwitchRow";

describe("SwitchRow", () => {
  it("expõe o estado como switch e alterna", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    render(
      <SwitchRow
        label="Iniciar com o Windows"
        hint="abre ao entrar"
        checked={false}
        onToggle={onToggle}
      />,
    );

    const toggle = screen.getByRole("switch", { name: /Iniciar com o Windows/ });

    expect(toggle).toHaveAttribute("aria-checked", "false");

    await user.click(toggle);

    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it("reflete o estado ligado", () => {
    render(<SwitchRow label="Notas" hint="tarefas" checked onToggle={vi.fn()} />);

    expect(screen.getByRole("switch", { name: /Notas/ })).toHaveAttribute("aria-checked", "true");
  });
});
