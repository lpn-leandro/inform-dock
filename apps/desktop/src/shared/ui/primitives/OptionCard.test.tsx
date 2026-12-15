import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OptionCard } from "./OptionCard";

describe("OptionCard", () => {
  it("mostra rótulo, dica e selo, e informa a seleção", () => {
    render(
      <OptionCard label="Tela 1" hint="1920 × 1080" badge="principal" active onClick={vi.fn()} />,
    );

    const card = screen.getByRole("button", { name: /Tela 1/ });

    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1920 × 1080")).toBeInTheDocument();
    expect(screen.getByText("principal")).toBeInTheDocument();
  });

  it("avisa quando a opção é escolhida", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <OptionCard
        label="Seguir o cursor"
        hint="acompanha o monitor"
        active={false}
        onClick={onClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Seguir o cursor/ }));

    expect(onClick).toHaveBeenCalledOnce();
  });
});
