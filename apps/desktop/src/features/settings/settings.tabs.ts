import type { SettingsTab } from "./settings.types";

type SettingsTabDefinition = {
  id: SettingsTab;
  label: string;
  subtitle: string;
};

export const SETTINGS_TABS: SettingsTabDefinition[] = [
  { id: "general", label: "Geral", subtitle: "Posição, tema e sistema" },
  { id: "notes", label: "Notas", subtitle: "Marcadores das notas" },
  { id: "giveaways", label: "Grátis", subtitle: "Atualização das ofertas" },
  { id: "modules", label: "Módulos", subtitle: "Ativar e desativar módulos" },
];

export function settingsTabSubtitle(tab: SettingsTab): string {
  return SETTINGS_TABS.find((item) => item.id === tab)?.subtitle ?? "";
}
