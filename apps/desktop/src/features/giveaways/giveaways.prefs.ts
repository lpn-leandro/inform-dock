import { readLocalStorage, writeLocalStorage } from "../../shared/storage/safe-storage";

const PREFS_KEY = "informdock.giveaways.prefs.v1";

/** Intervalo de atualização automática em minutos (`0` desativa). */
export type GiveawaysRefreshInterval = 0 | 15 | 30 | 60 | 180 | 360 | 720 | 1440;

export const GIVEAWAYS_REFRESH_OPTIONS: readonly {
  value: GiveawaysRefreshInterval;
  label: string;
}[] = [
  { value: 0, label: "Manual (desativado)" },
  { value: 15, label: "A cada 15 minutos" },
  { value: 30, label: "A cada 30 minutos" },
  { value: 60, label: "A cada 1 hora" },
  { value: 180, label: "A cada 3 horas" },
  { value: 360, label: "A cada 6 horas" },
  { value: 720, label: "A cada 12 horas" },
  { value: 1440, label: "A cada 24 horas" },
];

const VALID_INTERVALS = new Set<number>(GIVEAWAYS_REFRESH_OPTIONS.map((option) => option.value));

export type GiveawaysPrefs = {
  autoRefreshMinutes: GiveawaysRefreshInterval;
};

export const DEFAULT_GIVEAWAYS_PREFS: GiveawaysPrefs = {
  autoRefreshMinutes: 60,
};

export function loadGiveawaysPrefs(): GiveawaysPrefs {
  const raw = readLocalStorage(PREFS_KEY);
  if (!raw) return DEFAULT_GIVEAWAYS_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<GiveawaysPrefs>;
    return {
      autoRefreshMinutes:
        typeof parsed.autoRefreshMinutes === "number" &&
        VALID_INTERVALS.has(parsed.autoRefreshMinutes)
          ? (parsed.autoRefreshMinutes as GiveawaysRefreshInterval)
          : DEFAULT_GIVEAWAYS_PREFS.autoRefreshMinutes,
    };
  } catch {
    return DEFAULT_GIVEAWAYS_PREFS;
  }
}

export function saveGiveawaysPrefs(prefs: GiveawaysPrefs): void {
  writeLocalStorage(PREFS_KEY, JSON.stringify(prefs));
}
