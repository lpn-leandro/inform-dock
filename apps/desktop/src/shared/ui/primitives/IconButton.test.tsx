import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CheckIcon } from "../icons";
import { IconButton } from "./IconButton";

describe("IconButton", () => {
  it("tem nome acessível e dispara a ação", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <IconButton label="Voltar" className="back" onClick={onClick}>
        <CheckIcon />
      </IconButton>,
    );

    const button = screen.getByRole("button", { name: "Voltar" });

    expect(button).toHaveAttribute("title", "Voltar");
    expect(button).toHaveClass("icon-button", "back");

    await user.click(button);

    expect(onClick).toHaveBeenCalledOnce();
  });
});
