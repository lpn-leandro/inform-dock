import { z } from "zod";
import { readLocalStorage, writeLocalStorage } from "../../shared/storage/safe-storage";

const STORAGE_KEY = "info-desk.giveaways.claimed";
const MAX_CLAIMED = 500;

const claimedSchema = z.array(z.string().min(1).max(200)).max(MAX_CLAIMED);

/** Identificadores já resgatados, guardados no WebView local. */
export function loadClaimed(): Set<string> {
  const raw = readLocalStorage(STORAGE_KEY);
  if (!raw) return new Set();
  try {
    const parsed = claimedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? new Set(parsed.data) : new Set();
  } catch {
    return new Set();
  }
}

export function saveClaimed(claimed: Iterable<string>): void {
  const ids = [...claimed].slice(-MAX_CLAIMED);
  writeLocalStorage(STORAGE_KEY, JSON.stringify(ids));
}
