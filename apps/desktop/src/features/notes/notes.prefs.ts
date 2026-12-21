import { readLocalStorage, writeLocalStorage } from "../../shared/storage/safe-storage";

const PREFS_KEY = "informdock.notes.prefs.v1";

export type NotesPrefs = {
  confirmBeforeDelete: boolean;
  showProgressBar: boolean;
};

export const DEFAULT_NOTES_PREFS: NotesPrefs = {
  confirmBeforeDelete: true,
  showProgressBar: true,
};

export function loadNotesPrefs(): NotesPrefs {
  const raw = readLocalStorage(PREFS_KEY);
  if (!raw) return DEFAULT_NOTES_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<NotesPrefs>;
    return {
      confirmBeforeDelete:
        typeof parsed.confirmBeforeDelete === "boolean"
          ? parsed.confirmBeforeDelete
          : DEFAULT_NOTES_PREFS.confirmBeforeDelete,
      showProgressBar:
        typeof parsed.showProgressBar === "boolean"
          ? parsed.showProgressBar
          : DEFAULT_NOTES_PREFS.showProgressBar,
    };
  } catch {
    return DEFAULT_NOTES_PREFS;
  }
}

export function saveNotesPrefs(prefs: NotesPrefs): void {
  writeLocalStorage(PREFS_KEY, JSON.stringify(prefs));
}
