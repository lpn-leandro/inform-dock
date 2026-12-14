import { useCallback, useEffect, useState } from "react";
import { GiveawaysScreen } from "./features/giveaways/GiveawaysScreen";
import { useGiveaways } from "./features/giveaways/useGiveaways";
import { ModuleDisabledScreen } from "./features/modules/ModuleDisabledScreen";
import { isModuleEnabled, MODULE_DEFINITIONS } from "./features/modules/modules.registry";
import type { ModuleId } from "./features/modules/modules.types";
import { NotesScreen } from "./features/notes/NotesScreen";
import { useNotesData } from "./features/notes/useNotesData";
import { PanelGrips } from "./features/panel/PanelGrips";
import { usePanel } from "./features/panel/usePanel";
import { SettingsScreen } from "./features/settings/SettingsScreen";
import type { SettingsTab } from "./features/settings/settings.types";
import { useUpdates } from "./features/updates/useUpdates";
import { logger } from "./shared/lib/logger";

type View = ModuleId | "settings";

export default function App() {
  const panel = usePanel();
  const notes = useNotesData();
  const updates = useUpdates();
  const [view, setView] = useState<View>("notes");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const modules = panel.settings?.modules;
  const notesEnabled = isModuleEnabled(modules, "notes");
  const giveawaysEnabled = isModuleEnabled(modules, "giveaways");
  const giveaways = useGiveaways(giveawaysEnabled);
  const fallbackModule =
    MODULE_DEFINITIONS.find((module) => isModuleEnabled(modules, module.id))?.id ?? null;
  const activeModule =
    view === "settings" ? null : isModuleEnabled(modules, view) ? view : fallbackModule;

  useEffect(() => {
    if (view === "settings") return;
    if (!isModuleEnabled(modules, view)) setView(fallbackModule ?? "notes");
  }, [modules, view, fallbackModule]);

  const { close, quit } = panel;

  const handleClose = useCallback(() => {
    close().catch((error: unknown) => logger.warn("Falha ao recolher o painel.", error));
  }, [close]);

  const handleQuit = useCallback(() => {
    quit().catch((error: unknown) => logger.error("Falha ao encerrar o app.", error));
  }, [quit]);

  const openSettings = useCallback((tab: SettingsTab = "general") => {
    setSettingsTab(tab);
    setView("settings");
  }, []);

  return (
    <div className="shell" data-open={panel.open} data-side={panel.side} data-theme={panel.theme}>
      <div className="handle" aria-hidden="true" />

      <section className="panel" aria-hidden={!panel.open} inert={!panel.open}>
        <PanelGrips
          side={panel.side}
          horizontal={panel.horizontal}
          customHeight={panel.customHeight}
          customWidth={panel.customWidth}
          beginSize={panel.beginSize}
          moveSize={panel.moveSize}
          endSize={panel.endSize}
          beginMove={panel.beginMove}
          moveMove={panel.moveMove}
          endMove={panel.endMove}
        />

        <div className="screen" hidden={view === "settings" || activeModule !== "notes"}>
          {notesEnabled ? (
            <NotesScreen
              active={activeModule === "notes"}
              open={panel.open}
              modules={modules}
              tasks={notes.tasks}
              markers={notes.markers}
              markersById={notes.markersById}
              hydrated={notes.hydrated}
              storageError={notes.storageError}
              storageDegraded={notes.storageDegraded}
              onAddNote={notes.addNote}
              onToggleNote={notes.toggleNote}
              onRemoveNotes={notes.removeNotes}
              onSetDone={notes.setDone}
              onSetArchived={notes.setArchived}
              onToggleArchive={notes.toggleArchive}
              onAssignMarker={notes.assignMarker}
              onSelectModule={setView}
              onOpenSettings={openSettings}
              onClose={handleClose}
              onQuit={handleQuit}
            />
          ) : null}
        </div>

        <div className="screen" hidden={view === "settings" || activeModule !== "giveaways"}>
          {giveawaysEnabled ? (
            <GiveawaysScreen
              active={activeModule === "giveaways"}
              modules={modules}
              giveaways={giveaways}
              onSelectModule={setView}
              onOpenSettings={openSettings}
              onClose={handleClose}
            />
          ) : null}
        </div>

        {view !== "settings" && activeModule === null && (
          <div className="screen">
            <ModuleDisabledScreen
              modules={modules}
              onOpenSettings={openSettings}
              onClose={handleClose}
            />
          </div>
        )}

        {view === "settings" && (
          <SettingsScreen
            settings={panel.settings}
            side={panel.side}
            horizontal={panel.horizontal}
            customHeight={panel.customHeight}
            customWidth={panel.customWidth}
            theme={panel.theme}
            initialTab={settingsTab}
            markers={notes.markers}
            updates={updates}
            onBack={() => setView(fallbackModule ?? "notes")}
            onClose={handleClose}
            onApplySettings={panel.applySettings}
            onApplyHeight={panel.applyHeight}
            onApplyWidth={panel.applyWidth}
            onApplyOpacity={panel.applyOpacity}
            onApplyTheme={panel.applyTheme}
            onToggleAutostart={panel.applyAutostart}
            onApplyModule={panel.applyModuleEnabled}
            onApplyUpdateRepo={panel.applyUpdateRepo}
            onAddMarker={notes.addMarker}
            onUpdateMarker={notes.updateMarker}
            onRemoveMarker={notes.removeMarker}
            onExportData={notes.exportData}
            onImportData={notes.importData}
            onRestoreData={notes.restoreData}
            onLoadDiagnostics={notes.getDiagnostics}
            onOpenDataFolder={notes.revealDataFolder}
            onConfirmAction={notes.confirm}
          />
        )}
      </section>
    </div>
  );
}
