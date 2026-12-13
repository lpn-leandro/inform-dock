import { useCallback, useState } from "react";
import { ModuleDisabledScreen } from "./features/modules/ModuleDisabledScreen";
import { isModuleEnabled } from "./features/modules/modules.registry";
import { NotesScreen } from "./features/notes/NotesScreen";
import { useNotesData } from "./features/notes/useNotesData";
import { PanelGrips } from "./features/panel/PanelGrips";
import { usePanel } from "./features/panel/usePanel";
import { SettingsScreen } from "./features/settings/SettingsScreen";
import type { SettingsTab } from "./features/settings/settings.types";
import { useUpdates } from "./features/updates/useUpdates";
import { logger } from "./shared/lib/logger";

type View = "tasks" | "settings";

export default function App() {
  const panel = usePanel();
  const notes = useNotesData();
  const updates = useUpdates();
  const [view, setView] = useState<View>("tasks");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const notesEnabled = isModuleEnabled(panel.settings?.modules, "notes");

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

        <div className="screen" hidden={view !== "tasks"}>
          {notesEnabled ? (
            <NotesScreen
              active={view === "tasks"}
              open={panel.open}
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
              onOpenSettings={openSettings}
              onClose={handleClose}
              onQuit={handleQuit}
            />
          ) : (
            <ModuleDisabledScreen onOpenSettings={openSettings} onClose={handleClose} />
          )}
        </div>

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
            onBack={() => setView("tasks")}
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
