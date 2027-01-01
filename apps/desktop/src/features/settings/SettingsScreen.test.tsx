import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "../../test/a11y";
import type { UpdatesController } from "../updates/useUpdates";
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
  custom_thickness: null,
  width: "full",
  offset: 0,
  available_width: 1920,
  length: 1080,
  scale: 1,
  autostart: false,
  opacity: 0.94,
  theme: "editorial",
  shortcut: "ctrl_space",
  modules: { notes: true, giveaways: true, focus: true },
  version: "0.1.0",
  update_mode: "release",
  update_repo: "panic/info-desk",
};

function renderScreen(overrides: Partial<React.ComponentProps<typeof SettingsScreen>> = {}) {
  const updates: UpdatesController = {
    phase: "idle",
    check: null,
    progress: null,
    error: null,
    checkForUpdates: vi.fn(),
    install: vi.fn(),
    rebuild: vi.fn(),
    reset: vi.fn(),
  };
  const handlers = {
    onBack: vi.fn(),
    onClose: vi.fn(),
    onApplySettings: vi.fn(),
    onApplyHeight: vi.fn(),
    onApplyThickness: vi.fn(),
    onApplyWidth: vi.fn(),
    onApplyOpacity: vi.fn(),
    onApplyTheme: vi.fn(),
    onApplyShortcut: vi.fn(),
    onToggleAutostart: vi.fn(),
    onApplyModule: vi.fn(),
    onApplyUpdateRepo: vi.fn(),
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
    onImportData: vi.fn(async () => ({ notes: 2, markers: 1, backup: null })),
    onRestoreData: vi.fn(async () => null),
    onLoadDiagnostics: vi.fn(async () => null),
    onOpenDataFolder: vi.fn(async () => "C:\\dados"),
    onConfirmAction: vi.fn(async () => true),
    updates,
    ...overrides,
  };

  render(
    <SettingsScreen
      settings={settings}
      side="right"
      horizontal={false}
      customHeight={null}
      customWidth={null}
      customThickness={null}
      theme="editorial"
      initialTab="general"
      markers={[]}
      {...handlers}
    />,
  );

  return handlers;
}

describe("SettingsScreen", () => {
  it("não tem violações de acessibilidade", async () => {
    renderScreen();
    await expectNoA11yViolations();
  });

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

  it("lista módulos e alterna o módulo de notas", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: "Módulos" }));

    const toggle = screen.getByRole("switch", { name: /Notas/ });
    expect(toggle).toHaveAttribute("aria-checked", "true");

    await user.click(toggle);

    expect(handlers.onApplyModule).toHaveBeenCalledWith("notes", false);
  });

  it("exibe os próximos módulos planejados sem Clima e sem violações de acessibilidade", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Módulos" }));

    expect(screen.getByText("Lembretes & Prazos")).toBeInTheDocument();
    expect(screen.getByText("Monitor do Sistema")).toBeInTheDocument();
    expect(screen.getByText("Mídia & Áudio")).toBeInTheDocument();
    expect(screen.getByText("Utilitários")).toBeInTheDocument();
    expect(screen.queryByText("Clima")).not.toBeInTheDocument();

    await expectNoA11yViolations();
  });

  it("verifica atualizações no ambiente instalado", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: "Verificar atualizações" }));

    expect(handlers.updates.checkForUpdates).toHaveBeenCalledOnce();
  });

  it("recompila no ambiente de desenvolvimento", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen({
      settings: { ...settings, update_mode: "dev", update_repo: "" },
    });

    await user.click(screen.getByRole("button", { name: "Recompilar e reiniciar" }));

    expect(handlers.updates.rebuild).toHaveBeenCalledOnce();
  });

  it("salva o repositório de atualizações normalizado", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    const input = screen.getByLabelText("Repositório GitHub");
    await user.clear(input);
    await user.type(input, "https://github.com/panic/outro.git");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(handlers.onApplyUpdateRepo).toHaveBeenCalledWith("panic/outro");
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
    const handlers = renderScreen();

    await user.click(screen.getByRole("button", { name: "Importar backup" }));

    expect(handlers.onConfirmAction).toHaveBeenCalledOnce();
    expect(handlers.onImportData).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("2 nota(s) e 1 marcador(es)");
  });

  it("não importa quando o usuário cancela", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen({ onConfirmAction: vi.fn(async () => false) });

    await user.click(screen.getByRole("button", { name: "Importar backup" }));

    expect(handlers.onImportData).not.toHaveBeenCalled();
  });

  it("diagnostica o armazenamento", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen({
      onLoadDiagnostics: vi.fn(async () => ({
        path: "C:\\dados\\info-desk.sqlite",
        exists: true,
        size: 4096,
        schemaVersion: 1,
        notes: 3,
        markers: 1,
        integrity: "ok",
        backups: [],
        error: null,
      })),
    });

    await user.click(screen.getByRole("button", { name: "Diagnosticar dados" }));

    expect(handlers.onLoadDiagnostics).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("ok");
    expect(screen.getByRole("status")).toHaveTextContent("3 nota(s)");
  });

  it("restaura o backup mais recente após confirmação", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen({
      onRestoreData: vi.fn(async () => ({
        notes: 4,
        markers: 2,
        restoredFrom: "info-desk.pre-import-1.sqlite",
        safetyBackup: null,
      })),
    });

    await user.click(screen.getByRole("button", { name: "Restaurar backup anterior" }));

    expect(handlers.onConfirmAction).toHaveBeenCalledOnce();
    expect(handlers.onRestoreData).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("4 nota(s) e 2 marcador(es)");
  });

  it("permite personalizar a largura do painel lateral", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    await user.click(screen.getAllByRole("button", { name: "Personalizada" })[0]);

    expect(handlers.onApplyThickness).toHaveBeenCalledOnce();
  });

  it("cancela a edição do marcador com Esc sem sair dos Ajustes", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen({
      markers: [{ id: "m1", name: "Casa", color: "#ff0000" }],
    });

    await user.click(screen.getByRole("button", { name: "Notas" }));
    await user.click(screen.getByRole("button", { name: "Editar marcador Casa" }));

    const input = screen.getByLabelText("Editar nome do marcador Casa");
    await user.click(input);
    await user.keyboard("{Escape}");

    expect(screen.queryByLabelText("Editar nome do marcador Casa")).not.toBeInTheDocument();
    expect(handlers.onBack).not.toHaveBeenCalled();
  });

  it("cancela a edição do marcador com Esc mesmo fora do campo de nome", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen({
      markers: [{ id: "m1", name: "Casa", color: "#ff0000" }],
    });

    await user.click(screen.getByRole("button", { name: "Notas" }));
    await user.click(screen.getByRole("button", { name: "Editar marcador Casa" }));
    await user.click(screen.getAllByLabelText("Cor do marcador")[0]);
    await user.keyboard("{Escape}");

    expect(screen.queryByLabelText("Editar nome do marcador Casa")).not.toBeInTheDocument();
    expect(handlers.onBack).not.toHaveBeenCalled();
  });

  it("volta ao pressionar Esc fora da edição", async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    await user.keyboard("{Escape}");

    expect(handlers.onBack).toHaveBeenCalledOnce();
  });

  it("permite configurar o intervalo de atualização automática na aba Grátis", async () => {
    const user = userEvent.setup();
    const onUpdateGiveawaysPrefs = vi.fn();
    renderScreen({
      giveawaysPrefs: { autoRefreshMinutes: 60 },
      onUpdateGiveawaysPrefs,
    });

    await user.click(screen.getByRole("button", { name: "Grátis" }));

    const select = screen.getByRole("combobox", { name: "Intervalo de atualização" });
    expect(select).toHaveValue("60");

    await user.selectOptions(select, "30");
    expect(onUpdateGiveawaysPrefs).toHaveBeenCalledWith({ autoRefreshMinutes: 30 });
  });
});
