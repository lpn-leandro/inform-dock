import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
import { readLocalStorage, writeLocalStorage } from "../../shared/storage/safe-storage";

const CLAIMED_KEY = "informdock.giveaways.claimed";
const SEEN_KEY = "informdock.giveaways.seen";
const MAX_CLAIMED = 500;
const MAX_SEEN = 1000;

const idsSchema = (max: number) => z.array(z.string().min(1).max(200)).max(max);
const claimedSchema = idsSchema(MAX_CLAIMED);
const seenSchema = idsSchema(MAX_SEEN);

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Lê uma lista de ids do WebView, descartando conteúdo inválido. */
function readIds(key: string, schema: z.ZodType<string[]>): Set<string> {
  const raw = readLocalStorage(key);
  if (!raw) return new Set();
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? new Set(parsed.data) : new Set();
  } catch {
    return new Set();
  }
}

function writeIds(key: string, ids: Iterable<string>, max: number): void {
  writeLocalStorage(key, JSON.stringify([...ids].slice(-max)));
}

/**
 * Identificadores já resgatados. No desktop ficam no SQLite (e entram no
 * backup); no navegador continuam no localStorage.
 */
export async function loadClaimed(allowLegacyMigration = true): Promise<Set<string>> {
  const local = readIds(CLAIMED_KEY, claimedSchema);
  if (!isTauriRuntime()) return local;

  try {
    const raw = await invoke<unknown>("giveaways_claimed_load");
    const parsed = claimedSchema.safeParse(raw);
    if (!parsed.success) return local;

    const stored = new Set(parsed.data);
    // Migra a marcação feita antes de o SQLite guardar esses dados apenas na carga inicial.
    if (allowLegacyMigration && stored.size === 0 && local.size > 0) {
      await saveClaimed(local);
      return local;
    }
    if (!allowLegacyMigration) {
      writeIds(CLAIMED_KEY, stored, MAX_CLAIMED);
    }
    return stored;
  } catch {
    return local;
  }
}

/** Persiste em ambos os lugares: SQLite para backup e localStorage como fallback. */
export async function saveClaimed(claimed: Iterable<string>): Promise<void> {
  const ids = [...claimed].slice(-MAX_CLAIMED);
  writeIds(CLAIMED_KEY, ids, MAX_CLAIMED);
  if (!isTauriRuntime()) return;

  try {
    await invoke("giveaways_claimed_save", { claimed: ids });
  } catch {
    // O localStorage continua funcionando mesmo se o comando falhar.
  }
}

/** Identificadores vistos no último carregamento bem-sucedido. */
export function loadSeen(): Set<string> {
  return readIds(SEEN_KEY, seenSchema);
}

export function saveSeen(seen: Iterable<string>): void {
  writeIds(SEEN_KEY, seen, MAX_SEEN);
}
