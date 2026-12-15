import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "./SegmentedControl";

describe("SegmentedControl", () => {
  it("marca a opção ativa e avisa a escolha", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <SegmentedControl
        label="Posição"
        value="right"
        options={[
          { id: "top", label: "Topo" },
          { id: "right", label: "Direita" },
        ]}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole("group", { name: "Posição" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Direita" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Topo" })).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: "Topo" }));

    expect(onSelect).toHaveBeenCalledWith("top");
  });

  it("não dispara opções desativadas", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <SegmentedControl
        label="Tamanho"
        value={null}
        options={[{ id: "custom", label: "Personalizada", disabled: true }]}
        onSelect={onSelect}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Personalizada" }));

    expect(onSelect).not.toHaveBeenCalled();
  });
});
