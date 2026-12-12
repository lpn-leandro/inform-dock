import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SettingsScreen } from "./SettingsScreen";
import type { Settings } from "./settings.types";

const settings: Settings = {
  side: "right",
  monitor: "primary",
  active_index: 0,
  monitors: [{ index: 0, label: "Tela 1", width: 1920, height: 1080, primary: true }],
  height: "full",
  align: "top",
  available_height: 1080,
  thickness: 380,
  width: "full",
  offset: 0,
  available_width: 1920,
  length: 1080,
  scale: 1,
  autostart: false,
  opacity: 0.94,
  theme: "editorial",
};

function renderScreen(overrides: Partial<React.ComponentProps<typeof SettingsScreen>> = {}) {
  const handlers = {
    onBack: vi.fn(),
    onClose: vi.fn(),
    onApplySettings: vi.fn(),
    onApplyHeight: vi.fn(),
    onApplyWidth: vi.fn(),
    onApplyOpacity: vi.fn(),
    onApplyTheme: vi.fn(),
    onToggleAutostart: vi.fn(),
    onAddMarker: vi.fn(() => ({
      ok: true as const,
      marker: { id: "m1", name: "Casa", color: "#ff0000" },
    })),
    onUpdateMarker: vi.fn(() => ({
      ok: true as const,
      marker: { id: "m1", name: "Casa", color: "#ff0000" },
    })),
    onRemoveMarker: vi.fn(),
    onExportData: vi.fn(async () => "C:\\backup.json"),
    onImportData: vi.fn(async () => ({ notes: 2, markers: 1 })),
    ...overrides,
  };

  render(
    <SettingsScreen
      settings={settings}
      side="right"
      horizontal={false}
      customHeight={null}
      customWidth={null}
      theme="editorial"
      initialTab="general"
      markers={[]}
      {...handlers}
    />,
  );

  return handlers;
}

describe("SettingsScreen", () => {
  it("troca entre as abas Geral e Notas", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByText("Posição")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Notas" }));

    expect(screen.getByText("Marcadores")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Nome do marcador")).toBeInTheDocument();
  });

  it("aplica o tema escolhido", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: /Vidro escuro/ }));

    expect(handlers.onApplyTheme).toHaveBeenCalledWith("glass");
  });

  it("exporta o backup e mostra o caminho", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: "Exportar backup" }));

    expect(handlers.onExportData).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("backup.json");
  });

  it("confirma a importação e mostra o resumo", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: "Importar backup" }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(handlers.onImportData).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("2 nota(s) e 1 marcador(es)");
    confirm.mockRestore();
  });

  it("não importa quando o usuário cancela", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: "Importar backup" }));

    expect(handlers.onImportData).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
});
