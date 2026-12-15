import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "../../test/a11y";
import { GiveawaysScreen } from "./GiveawaysScreen";
import type { Giveaway } from "./giveaways.types";
import type { GiveawaysController } from "./useGiveaways";

const items: Giveaway[] = [
  {
    id: "epic:zi",
    title: "Zi",
    store: "epic",
    kind: "game",
    url: "https://store.epicgames.com/pt-BR/p/zi",
    ends_at: "2026-12-14T16:00",
    worth: null,
    description: null,
    image: null,
  },
  {
    id: "gp:dlc",
    title: "Legacy Costume Pack",
    store: "steam",
    kind: "dlc",
    url: "https://example.com/pack",
    ends_at: null,
    worth: "R$ 19,99",
    description: null,
    image: null,
  },
];

function controller(overrides: Partial<GiveawaysController> = {}): GiveawaysController {
  return {
    items,
    phase: "ready",
    error: null,
    warnings: [],
    claimed: new Set<string>(),
    claimedCount: 0,
    newCount: 0,
    refresh: vi.fn(),
    toggleClaimed: vi.fn(),
    markSeen: vi.fn(),
    openLink: vi.fn(),
    ...overrides,
  };
}

function renderScreen(overrides: Partial<React.ComponentProps<typeof GiveawaysScreen>> = {}) {
  const giveaways = controller();
  render(
    <GiveawaysScreen
      active
      modules={{ notes: true, giveaways: true, focus: true }}
      giveaways={giveaways}
      onSelectModule={vi.fn()}
      onOpenSettings={vi.fn()}
      onClose={vi.fn()}
      {...overrides}
    />,
  );
  return giveaways;
}

describe("GiveawaysScreen", () => {
  it("não tem violações de acessibilidade", async () => {
    renderScreen();
    await expectNoA11yViolations();
  });

  it("lista ofertas disponíveis com loja, tipo, prazo e link", () => {
    renderScreen();

    expect(screen.getByText("Zi")).toBeInTheDocument();
    expect(screen.getAllByText("Epic")).toHaveLength(2);
    expect(screen.getByText("DLC")).toBeInTheDocument();
    expect(screen.getByText("R$ 19,99")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Resgatar" })).toHaveLength(2);
  });

  it("marca uma oferta como resgatada", async () => {
    const user = userEvent.setup();
    const giveaways = renderScreen();

    await user.click(screen.getByRole("checkbox", { name: /Zi/ }));

    expect(giveaways.toggleClaimed).toHaveBeenCalledWith("epic:zi");
  });

  it("abre o link de resgate", async () => {
    const user = userEvent.setup();
    const giveaways = renderScreen();

    await user.click(screen.getAllByRole("button", { name: "Resgatar" })[0]);

    expect(giveaways.openLink).toHaveBeenCalledWith("https://store.epicgames.com/pt-BR/p/zi");
  });

  it("oculta resgatados do filtro de disponíveis", async () => {
    const user = userEvent.setup();
    renderScreen({ giveaways: controller({ claimed: new Set(["epic:zi"]), claimedCount: 1 }) });

    expect(screen.queryByText("Zi")).not.toBeInTheDocument();
    expect(screen.getByText("Legacy Costume Pack")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Resgatados/ }));
    expect(screen.getByText("Zi")).toBeInTheDocument();
    expect(screen.queryByText("Legacy Costume Pack")).not.toBeInTheDocument();
  });

  it("filtra por loja", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByText("Zi")).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por loja" }), "steam");

    expect(screen.queryByText("Zi")).not.toBeInTheDocument();
    expect(screen.getByText("Legacy Costume Pack")).toBeInTheDocument();
  });

  it("marca as ofertas como vistas ao abrir a aba", () => {
    const giveaways = controller();
    renderScreen({ giveaways });

    expect(giveaways.markSeen).toHaveBeenCalled();
  });

  it("atualiza as ofertas pelo botão de recarregar", async () => {
    const user = userEvent.setup();
    const giveaways = renderScreen();

    await user.click(screen.getByRole("button", { name: "Atualizar ofertas" }));

    expect(giveaways.refresh).toHaveBeenCalledOnce();
  });

  it("mostra erro com opção de tentar de novo", async () => {
    const user = userEvent.setup();
    const giveaways = controller({ items: [], phase: "error", error: "sem rede" });
    renderScreen({ giveaways });

    expect(screen.getByText(/sem rede/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(giveaways.refresh).toHaveBeenCalledOnce();
  });
});
