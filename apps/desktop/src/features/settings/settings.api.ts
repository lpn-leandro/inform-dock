import { invoke } from "@tauri-apps/api/core";
import type { ModuleId } from "../modules/modules.types";
import { settingsSchema } from "./settings.schema";
import type {
  Align,
  MonitorChoice,
  PanelHeight,
  PanelState,
  Settings,
  ShortcutChoice,
  Side,
  Theme,
} from "./settings.types";

export const settingsApi = {
  async get(): Promise<Settings> {
    const raw = await invoke<unknown>("get_settings");
    return settingsSchema.parse(raw);
  },

  state(): Promise<PanelState> {
    return invoke<PanelState>("panel_state");
  },

  open(): Promise<void> {
    return invoke("panel_open");
  },

  toggle(): Promise<void> {
    return invoke("panel_toggle");
  },

  close(): Promise<void> {
    return invoke("panel_close");
  },

  setPlacement(side: Side, monitor: MonitorChoice): Promise<void> {
    return invoke("set_settings", { side, monitor });
  },

  setHeight(height: number | null, align: Align, persist: boolean): Promise<void> {
    return invoke("set_panel_height", { height, align, persist });
  },

  setThickness(thickness: number | null, persist: boolean): Promise<void> {
    return invoke("set_panel_thickness", { thickness, persist });
  },

  setSpan(width: number | null, offset: number | null, persist: boolean): Promise<void> {
    return invoke("set_panel_span", { width, offset, persist });
  },

  setOpacity(opacity: number, persist: boolean): Promise<void> {
    return invoke("set_panel_opacity", { opacity, persist });
  },

  setTheme(theme: Theme): Promise<void> {
    return invoke("set_theme", { theme });
  },

  setShortcut(shortcut: ShortcutChoice): Promise<void> {
    return invoke("set_shortcut", { shortcut });
  },

  setModuleEnabled(module: ModuleId, enabled: boolean): Promise<void> {
    return invoke("set_module_enabled", { module, enabled });
  },

  setUpdateRepo(repo: string): Promise<void> {
    return invoke("set_update_repo", { repo });
  },

  setAutostart(enabled: boolean): Promise<boolean> {
    return invoke<boolean>("set_autostart", { enabled });
  },

  quit(): Promise<void> {
    return invoke("app_quit");
  },
};

export type {
  Align,
  MonitorChoice,
  PanelHeight,
  PanelState,
  Settings,
  ShortcutChoice,
  Side,
  Theme,
};
