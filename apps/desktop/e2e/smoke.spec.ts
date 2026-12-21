import { expect, test } from "@playwright/test";

const settings = {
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
  update_mode: "dev",
  update_repo: "",
};

const snapshot = {
  notes: [
    {
      id: "n1",
      title: "Revisar o pull request",
      done: false,
      createdAt: 1_700_000_000_000,
      markerId: null,
      archived: false,
    },
  ],
  markers: [],
  initialized: true,
  claims: [],
};

const giveaways = {
  items: [
    {
      id: "epic:zi",
      title: "Zi",
      store: "epic",
      kind: "game",
      url: "https://store.epicgames.com/pt-BR/p/zi",
      ends_at: null,
      worth: null,
      description: null,
      image: null,
    },
  ],
  sources: { epic: true, gamerpower: false },
  warnings: [],
};

/**
 * A UI real roda no Vite, sem o backend do Tauri. Este mock cobre os comandos
 * usados na inicialização para o smoke test exercitar os módulos de verdade.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ settings, snapshot, giveaways }) => {
      const state = {
        settings: { ...settings },
        snapshot: {
          ...snapshot,
          notes: snapshot.notes.map((note) => ({ ...note })),
        },
      };

      const internals = {
        transformCallback: () => 1,
        unregisterCallback: () => undefined,
        convertFileSrc: (path: string) => path,
        invoke: async (command: string, args?: Record<string, unknown>) => {
          switch (command) {
            case "panel_state":
              return { open: true, side: state.settings.side };
            case "get_settings":
              return state.settings;
            case "storage_load":
              return state.snapshot;
            case "storage_save": {
              const next = args?.snapshot as typeof state.snapshot | undefined;
              if (next) state.snapshot = { ...state.snapshot, ...next };
              return null;
            }
            case "giveaways_claimed_load":
              return [];
            case "giveaways_claimed_save":
              return null;
            case "giveaways_fetch":
              return giveaways;
            case "set_panel_thickness":
              state.settings.custom_thickness = (args?.thickness as number | null) ?? null;
              return null;
            case "check_update":
              return {
                mode: "release",
                current_version: "0.1.0",
                available: null,
                message: "Você já está na versão mais recente.",
                repo: "",
              };
            case "plugin:event|listen":
              return 1;
            case "plugin:event|unlisten":
              return undefined;
            default:
              return null;
          }
        },
      };
      (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = internals;
      (window as unknown as Record<string, unknown>).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
        unregisterListener: () => undefined,
      };
    },
    { settings, snapshot, giveaways },
  );
});

test("abre o painel e percorre notas, ofertas e foco", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /InformDock/ })).toBeVisible();
  await expect(page.getByText("Revisar o pull request")).toBeVisible();

  await page.getByRole("button", { name: /Grátis/ }).click();
  await expect(page.getByText("Zi")).toBeVisible();

  await page.getByRole("button", { name: /Foco/ }).click();
  await expect(page.getByText("25:00")).toBeVisible();
  await page.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pausar", exact: true })).toBeVisible();
});

test("personaliza a largura do painel em Ajustes", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Ajustes" }).click();
  await expect(page.getByText("Largura do painel")).toBeVisible();

  const widthGroup = page.getByRole("group", { name: "Largura do painel" });
  await widthGroup.getByRole("button", { name: "Personalizada" }).click();
  await expect(page.getByText(/de largura/)).toBeVisible();
});
