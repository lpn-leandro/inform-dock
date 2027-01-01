import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";
import { FocusScreen } from "./features/focus/FocusScreen";
import { useFocusTimer } from "./features/focus/useFocusTimer";
import { GiveawaysScreen } from "./features/giveaways/GiveawaysScreen";
import {
  type GiveawaysPrefs,
  loadGiveawaysPrefs,
  saveGiveawaysPrefs,
} from "./features/giveaways/giveaways.prefs";
import { useGiveaways } from "./features/giveaways/useGiveaways";
import { ModuleDisabledScreen } from "./features/modules/ModuleDisabledScreen";
import { isModuleEnabled, MODULE_DEFINITIONS } from "./features/modules/modules.registry";
import type { ModuleId } from "./features/modules/modules.types";
import { NotesScreen } from "./features/notes/NotesScreen";
import { loadNotesPrefs, type NotesPrefs, saveNotesPrefs } from "./features/notes/notes.prefs";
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
  const [notesPrefs, setNotesPrefs] = useState<NotesPrefs>(() => loadNotesPrefs());
  const [giveawaysPrefs, setGiveawaysPrefs] = useState<GiveawaysPrefs>(() => loadGiveawaysPrefs());
  const modules = panel.settings?.modules;
  const notesEnabled = isModuleEnabled(modules, "notes");
  const giveawaysEnabled = isModuleEnabled(modules, "giveaways");
  const focusEnabled = isModuleEnabled(modules, "focus");
  const { close, openPanel, quit } = panel;

  const handleFocusPhaseComplete = useCallback(() => {
    if (focusEnabled) {
      setView("focus");
    }
    openPanel().catch((error: unknown) =>
      logger.warn("Falha ao abrir o painel ao concluir o foco.", error),
    );
  }, [focusEnabled, openPanel]);

  const focus = useFocusTimer({ onPhaseComplete: handleFocusPhaseComplete });
  const giveaways = useGiveaways(giveawaysEnabled, giveawaysPrefs.autoRefreshMinutes);
  const { pause: pauseFocus } = focus;

  useEffect(() => {
    if (!focusEnabled && focus.running) {
      pauseFocus();
    }
  }, [focusEnabled, focus.running, pauseFocus]);
  const fallbackModule =
    MODULE_DEFINITIONS.find((module) => isModuleEnabled(modules, module.id))?.id ?? null;
  const activeModule =
    view === "settings" ? null : isModuleEnabled(modules, view) ? view : fallbackModule;

  useEffect(() => {
    if (view === "settings") return;
    if (!isModuleEnabled(modules, view)) setView(fallbackModule ?? "notes");
  }, [modules, view, fallbackModule]);

  const { flush } = notes;

  const handleClose = useCallback(() => {
    close().catch((error: unknown) => logger.warn("Falha ao recolher o painel.", error));
  }, [close]);

  const handleQuit = useCallback(() => {
    flush()
      .catch((error: unknown) => logger.warn("Falha ao salvar antes de sair.", error))
      .finally(() => {
        quit().catch((error: unknown) => logger.error("Falha ao encerrar o app.", error));
      });
  }, [flush, quit]);

  const openSettings = useCallback((tab: SettingsTab = "general") => {
    setSettingsTab(tab);
    setView("settings");
  }, []);

  const updateNotesPrefs = useCallback((patch: Partial<NotesPrefs>) => {
    setNotesPrefs((current) => {
      const next = { ...current, ...patch };
      saveNotesPrefs(next);
      return next;
    });
  }, []);

  const updateGiveawaysPrefs = useCallback((patch: Partial<GiveawaysPrefs>) => {
    setGiveawaysPrefs((current) => {
      const next = { ...current, ...patch };
      saveGiveawaysPrefs(next);
      return next;
    });
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    listen("panel:open-settings", () => openSettings())
      .then((stop) => {
        if (cancelled) stop();
        else unlisten = stop;
      })
      .catch((error: unknown) => logger.warn("Falha ao ouvir a bandeja.", error));
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [openSettings]);

  return (
    <div
      className="shell"
      data-open={panel.open}
      data-side={panel.side}
      data-theme={panel.theme}
      data-handle-hover={panel.handleHovered}
    >
      <div className="handle" aria-hidden="true" />

      <section className="panel" aria-hidden={!panel.open} inert={!panel.open}>
        <PanelGrips
          side={panel.side}
          horizontal={panel.horizontal}
          customHeight={panel.customHeight}
          customWidth={panel.customWidth}
          customThickness={panel.customThickness}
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
              active={panel.open && activeModule === "notes"}
              open={panel.open}
              modules={modules}
              badges={{ giveaways: giveaways.newCount }}
              tasks={notes.tasks}
              markers={notes.markers}
              markersById={notes.markersById}
              hydrated={notes.hydrated}
              storageError={notes.storageError}
              storageDegraded={notes.storageDegraded}
              onAddNote={notes.addNote}
              onMoveNote={notes.moveNote}
              onToggleNote={notes.toggleNote}
              onRemoveNotes={notes.removeNotes}
              onSetDone={notes.setDone}
              onSetArchived={notes.setArchived}
              onToggleArchive={notes.toggleArchive}
              onAssignMarker={notes.assignMarker}
              onUpdateHeading={notes.updateNoteHeading}
              onUpdateTitle={notes.updateNoteTitle}
              confirmBeforeDelete={notesPrefs.confirmBeforeDelete}
              showProgressBar={notesPrefs.showProgressBar}
              onSelectModule={setView}
              onOpenSettings={openSettings}
              onClose={handleClose}
              onQuit={handleQuit}
              shortcut={panel.settings?.shortcut}
            />
          ) : null}
        </div>

        <div className="screen" hidden={view === "settings" || activeModule !== "giveaways"}>
          {giveawaysEnabled ? (
            <GiveawaysScreen
              active={panel.open && activeModule === "giveaways"}
              modules={modules}
              badges={{ giveaways: giveaways.newCount }}
              giveaways={giveaways}
              onSelectModule={setView}
              onOpenSettings={openSettings}
              onClose={handleClose}
              onQuit={handleQuit}
              shortcut={panel.settings?.shortcut}
            />
          ) : null}
        </div>

        <div className="screen" hidden={view === "settings" || activeModule !== "focus"}>
          {focusEnabled ? (
            <FocusScreen
              active={panel.open && activeModule === "focus"}
              modules={modules}
              focus={focus}
              onSelectModule={setView}
              onOpenSettings={openSettings}
              onClose={handleClose}
              onQuit={handleQuit}
              shortcut={panel.settings?.shortcut}
            />
          ) : null}
        </div>

        {view !== "settings" && activeModule === null && (
          <div className="screen">
            <ModuleDisabledScreen
              modules={modules}
              onOpenSettings={openSettings}
              onClose={handleClose}
              onQuit={handleQuit}
              shortcut={panel.settings?.shortcut}
            />
          </div>
        )}

        {view === "settings" && (
          <SettingsScreen
            active={panel.open}
            settings={panel.settings}
            side={panel.side}
            horizontal={panel.horizontal}
            customHeight={panel.customHeight}
            customWidth={panel.customWidth}
            customThickness={panel.customThickness}
            theme={panel.theme}
            initialTab={settingsTab}
            markers={notes.markers}
            updates={updates}
            onBack={() => setView(fallbackModule ?? "notes")}
            onClose={handleClose}
            onQuit={handleQuit}
            shortcut={panel.settings?.shortcut}
            onApplySettings={panel.applySettings}
            onApplyHeight={panel.applyHeight}
            onApplyThickness={panel.applyThickness}
            onApplyWidth={panel.applyWidth}
            onApplyOpacity={panel.applyOpacity}
            onApplyTheme={panel.applyTheme}
            onApplyShortcut={panel.applyShortcut}
            onToggleAutostart={panel.applyAutostart}
            onApplyModule={panel.applyModuleEnabled}
            onApplyUpdateRepo={panel.applyUpdateRepo}
            onAddMarker={notes.addMarker}
            onUpdateMarker={notes.updateMarker}
            onRemoveMarker={notes.removeMarker}
            notesPrefs={notesPrefs}
            onUpdateNotesPrefs={updateNotesPrefs}
            giveawaysPrefs={giveawaysPrefs}
            onUpdateGiveawaysPrefs={updateGiveawaysPrefs}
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
