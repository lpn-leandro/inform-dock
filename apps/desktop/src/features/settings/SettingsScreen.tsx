import { useEffect, useState } from "react";
import type { StorageDiagnostics } from "../../shared/storage/snapshot.repository";
import { ChevronLeftIcon, ChevronRightIcon } from "../../shared/ui/icons";
import { IconButton } from "../../shared/ui/primitives/IconButton";
import type { Marker } from "../markers/markers.types";
import type { ModuleId } from "../modules/modules.types";
import type { ImportResult, MarkerMutationResult, RestoreResult } from "../notes/useNotesData";
import type { UpdatesController } from "../updates/useUpdates";
import { AppearanceSettings } from "./sections/AppearanceSettings";
import { DataSettings } from "./sections/DataSettings";
import { MarkerSettings } from "./sections/MarkerSettings";
import { ModuleSettings } from "./sections/ModuleSettings";
import { PlacementSettings } from "./sections/PlacementSettings";
import { SystemSettings } from "./sections/SystemSettings";
import { ThemeSettings } from "./sections/ThemeSettings";
import { UpdateSettings } from "./sections/UpdateSettings";
import { SETTINGS_TABS, settingsTabSubtitle } from "./settings.tabs";
import type { Settings, SettingsTab, ShortcutChoice, Side, Theme } from "./settings.types";

type SettingsScreenProps = {
  active?: boolean;
  settings: Settings | null;
  side: Side;
  horizontal: boolean;
  customHeight: number | null;
  customWidth: number | null;
  customThickness: number | null;
  theme: Theme;
  initialTab: SettingsTab;
  markers: Marker[];
  updates: UpdatesController;
  onBack: () => void;
  onClose: () => void;
  onApplySettings: (side: Side, monitor: Settings["monitor"]) => void;
  onApplyHeight: (height: number | null) => void;
  onApplyThickness: (thickness: number | null) => void;
  onApplyWidth: (width: number | null) => void;
  onApplyOpacity: (value: number, persist: boolean) => void;
  onApplyTheme: (theme: Theme) => void;
  onApplyShortcut: (shortcut: ShortcutChoice) => void;
  onToggleAutostart: (enabled: boolean) => void;
  onApplyModule: (module: ModuleId, enabled: boolean) => void;
  onApplyUpdateRepo: (repo: string) => void;
  onAddMarker: (name: string, color: string) => MarkerMutationResult;
  onUpdateMarker: (id: string, name: string, color: string) => MarkerMutationResult;
  onRemoveMarker: (id: string) => void;
  onExportData: () => Promise<string | null>;
  onImportData: () => Promise<ImportResult | null>;
  onRestoreData: () => Promise<RestoreResult | null>;
  onLoadDiagnostics: () => Promise<StorageDiagnostics | null>;
  onOpenDataFolder: () => Promise<string>;
  onConfirmAction: (title: string, message: string) => Promise<boolean>;
};

/**
 * Casca dos Ajustes: cabeçalho, abas e composição das seções. Cada seção cuida
 * do próprio estado e recebe apenas as props de que precisa.
 */
export function SettingsScreen({
  active = true,
  settings,
  side,
  horizontal,
  customHeight,
  customWidth,
  customThickness,
  theme,
  initialTab,
  markers,
  updates,
  onBack,
  onClose,
  onApplySettings,
  onApplyHeight,
  onApplyThickness,
  onApplyWidth,
  onApplyOpacity,
  onApplyTheme,
  onApplyShortcut,
  onToggleAutostart,
  onApplyModule,
  onApplyUpdateRepo,
  onAddMarker,
  onUpdateMarker,
  onRemoveMarker,
  onExportData,
  onImportData,
  onRestoreData,
  onLoadDiagnostics,
  onOpenDataFolder,
  onConfirmAction,
}: SettingsScreenProps) {
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    setSettingsTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onBack]);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <IconButton label="Voltar" className="back" onClick={onBack}>
            <ChevronLeftIcon />
          </IconButton>
          <div>
            <h1>Ajustes</h1>
            <p>{settingsTabSubtitle(settingsTab)}</p>
          </div>
        </div>
        <div className="topbar-actions">
          <IconButton
            label="Recolher (Esc)"
            className="collapse"
            title="Recolher (Esc)"
            onClick={onClose}
          >
            <ChevronRightIcon />
          </IconButton>
        </div>
      </header>

      <nav className="tabs settings-tabs" aria-label="Seções de ajustes">
        {SETTINGS_TABS.map((tab) => (
          <button
            key={tab.id}
            className="tab"
            type="button"
            data-active={settingsTab === tab.id}
            aria-current={settingsTab === tab.id ? "page" : undefined}
            onClick={() => setSettingsTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="settings" data-tab={settingsTab}>
        <div className="settings-group" data-group="general">
          <PlacementSettings
            settings={settings}
            side={side}
            horizontal={horizontal}
            customHeight={customHeight}
            customWidth={customWidth}
            customThickness={customThickness}
            onApplySettings={onApplySettings}
            onApplyHeight={onApplyHeight}
            onApplyWidth={onApplyWidth}
            onApplyThickness={onApplyThickness}
          />
          <ThemeSettings theme={theme} onApplyTheme={onApplyTheme} />
        </div>

        <div className="settings-group" data-group="notes">
          <MarkerSettings
            markers={markers}
            onAddMarker={onAddMarker}
            onUpdateMarker={onUpdateMarker}
            onRemoveMarker={onRemoveMarker}
          />
        </div>

        <div className="settings-group" data-group="general">
          <AppearanceSettings opacity={settings?.opacity ?? 0.94} onApplyOpacity={onApplyOpacity} />
          <SystemSettings
            settings={settings}
            onToggleAutostart={onToggleAutostart}
            onApplyShortcut={onApplyShortcut}
          />
          <UpdateSettings
            settings={settings}
            updates={updates}
            onApplyUpdateRepo={onApplyUpdateRepo}
          />
          <DataSettings
            onExportData={onExportData}
            onImportData={onImportData}
            onRestoreData={onRestoreData}
            onLoadDiagnostics={onLoadDiagnostics}
            onOpenDataFolder={onOpenDataFolder}
            onConfirmAction={onConfirmAction}
          />
        </div>

        <div className="settings-group" data-group="modules">
          <ModuleSettings modules={settings?.modules} onApplyModule={onApplyModule} />
        </div>
      </div>
    </>
  );
}
