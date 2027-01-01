import { useEffect, useState } from "react";
import type { StorageDiagnostics } from "../../shared/storage/snapshot.repository";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "../../shared/ui/icons";
import { PanelFooter } from "../../shared/ui/PanelFooter";
import { IconButton } from "../../shared/ui/primitives/IconButton";
import type { GiveawaysPrefs } from "../giveaways/giveaways.prefs";
import type { Marker } from "../markers/markers.types";
import type { ModuleId } from "../modules/modules.types";
import type { NotesPrefs } from "../notes/notes.prefs";
import type { ImportResult, MarkerMutationResult, RestoreResult } from "../notes/useNotesData";
import type { UpdatesController } from "../updates/useUpdates";
import { AppearanceSettings } from "./sections/AppearanceSettings";
import { DataSettings } from "./sections/DataSettings";
import { GiveawaysSettings } from "./sections/GiveawaysSettings";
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
  shortcut?: ShortcutChoice;
  onBack: () => void;
  onClose: () => void;
  onQuit?: () => void;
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
  notesPrefs?: NotesPrefs;
  onUpdateNotesPrefs?: (patch: Partial<NotesPrefs>) => void;
  giveawaysPrefs?: GiveawaysPrefs;
  onUpdateGiveawaysPrefs?: (patch: Partial<GiveawaysPrefs>) => void;
  onExportData: () => Promise<string | null>;
  onImportData: () => Promise<ImportResult | null>;
  onRestoreData: () => Promise<RestoreResult | null>;
  onLoadDiagnostics: () => Promise<StorageDiagnostics | null>;
  onOpenDataFolder: () => Promise<string>;
  onConfirmAction: (title: string, message: string) => Promise<boolean>;
};

/**
 * Casca dos Ajustes: cabeçalho, abas e composição das seções agrupadas em
 * cartões expansíveis (alinhado ao design do Stitch).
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
  shortcut,
  onBack,
  onClose,
  onQuit,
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
  notesPrefs,
  onUpdateNotesPrefs,
  giveawaysPrefs,
  onUpdateGiveawaysPrefs,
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
      <div className="shell-header">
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
      </div>

      <div className="settings" data-tab={settingsTab}>
        <div className="settings-group" data-group="general">
          <details className="settings-card" open>
            <summary className="settings-card-head">
              <span>Posição e monitor</span>
              <ChevronDownIcon className="settings-chevron" />
            </summary>
            <div className="settings-card-body">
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
            </div>
          </details>

          <details className="settings-card" open>
            <summary className="settings-card-head">
              <span>Aparência e tema</span>
              <ChevronDownIcon className="settings-chevron" />
            </summary>
            <div className="settings-card-body">
              <ThemeSettings theme={theme} onApplyTheme={onApplyTheme} />
              <AppearanceSettings
                opacity={settings?.opacity ?? 0.94}
                onApplyOpacity={onApplyOpacity}
              />
            </div>
          </details>

          <details className="settings-card" open>
            <summary className="settings-card-head">
              <span>Sistema e atualizações</span>
              <ChevronDownIcon className="settings-chevron" />
            </summary>
            <div className="settings-card-body">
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
            </div>
          </details>

          <details className="settings-card" open>
            <summary className="settings-card-head">
              <span>Dados e recuperação</span>
              <ChevronDownIcon className="settings-chevron" />
            </summary>
            <div className="settings-card-body">
              <DataSettings
                onExportData={onExportData}
                onImportData={onImportData}
                onRestoreData={onRestoreData}
                onLoadDiagnostics={onLoadDiagnostics}
                onOpenDataFolder={onOpenDataFolder}
                onConfirmAction={onConfirmAction}
              />
            </div>
          </details>
        </div>

        <div className="settings-group" data-group="notes">
          <div className="settings-card settings-card-static">
            <div className="settings-card-body">
              <MarkerSettings
                markers={markers}
                onAddMarker={onAddMarker}
                onUpdateMarker={onUpdateMarker}
                onRemoveMarker={onRemoveMarker}
                prefs={notesPrefs}
                onUpdatePrefs={onUpdateNotesPrefs}
              />
            </div>
          </div>
        </div>

        <div className="settings-group" data-group="giveaways">
          <div className="settings-card settings-card-static">
            <div className="settings-card-body">
              {giveawaysPrefs && onUpdateGiveawaysPrefs && (
                <GiveawaysSettings prefs={giveawaysPrefs} onUpdatePrefs={onUpdateGiveawaysPrefs} />
              )}
            </div>
          </div>
        </div>

        <div className="settings-group" data-group="modules" id="modulos">
          <div className="settings-card settings-card-static">
            <div className="settings-card-body">
              <ModuleSettings modules={settings?.modules} onApplyModule={onApplyModule} />
            </div>
          </div>
        </div>
      </div>

      <PanelFooter shortcut={shortcut ?? settings?.shortcut} onQuit={onQuit} />
    </>
  );
}
