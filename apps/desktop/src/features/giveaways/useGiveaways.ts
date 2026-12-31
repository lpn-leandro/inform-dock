import { useCallback, useEffect, useRef, useState } from "react";
import { logger } from "../../shared/lib/logger";
import { giveawaysApi } from "./giveaways.api";
import {
  claimedCount as countClaimed,
  countNew,
  sortGiveaways,
  toggleClaimed as toggleInSet,
} from "./giveaways.logic";
import { DEFAULT_GIVEAWAYS_PREFS, type GiveawaysRefreshInterval } from "./giveaways.prefs";
import { loadClaimed, loadSeen, saveClaimed, saveSeen } from "./giveaways.storage";
import type { Giveaway, GiveawaysPhase } from "./giveaways.types";

export type GiveawaysController = {
  items: Giveaway[];
  phase: GiveawaysPhase;
  error: string | null;
  warnings: string[];
  claimed: Set<string>;
  claimedCount: number;
  /** Ofertas ainda não vistas desde a última visita à aba. */
  newCount: number;
  refresh: () => void;
  toggleClaimed: (id: string) => void;
  markSeen: () => void;
  openLink: (url: string) => void;
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Não foi possível buscar as ofertas.";
}

export function useGiveaways(
  enabled: boolean,
  autoRefreshMinutes: GiveawaysRefreshInterval = DEFAULT_GIVEAWAYS_PREFS.autoRefreshMinutes,
): GiveawaysController {
  const [items, setItems] = useState<Giveaway[]>([]);
  const [phase, setPhase] = useState<GiveawaysPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [claimed, setClaimed] = useState<Set<string>>(() => new Set());
  const [seen, setSeen] = useState<Set<string>>(() => loadSeen());
  const [newCount, setNewCount] = useState(0);

  const itemsRef = useRef(items);
  const claimedRef = useRef(claimed);
  const seenRef = useRef(seen);
  const loadingRef = useRef(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    claimedRef.current = claimed;
  }, [claimed]);

  useEffect(() => {
    seenRef.current = seen;
  }, [seen]);

  useEffect(() => {
    let cancelled = false;
    const apply = (stored: Set<string>) => {
      if (cancelled) return;
      claimedRef.current = stored;
      setClaimed(stored);
      setNewCount((current) =>
        Math.min(current, countNew(itemsRef.current, seenRef.current, stored)),
      );
    };
    const reload = (allowMigration: boolean) => {
      loadClaimed(allowMigration)
        .then(apply)
        .catch((claimsError: unknown) => {
          logger.warn("Não foi possível carregar as ofertas resgatadas.", claimsError);
        });
    };

    const handleClaimsChanged = () => reload(false);

    reload(true);
    window.addEventListener("informdock:claims-changed", handleClaimsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("informdock:claims-changed", handleClaimsChanged);
    };
  }, []);

  const load = useCallback(() => {
    const requestId = ++requestIdRef.current;
    loadingRef.current = true;
    setPhase("loading");
    setError(null);
    giveawaysApi
      .fetch()
      .then((payload) => {
        if (requestId !== requestIdRef.current) return;
        loadingRef.current = false;
        const sorted = sortGiveaways(payload.items);
        itemsRef.current = sorted;
        setItems(sorted);
        setWarnings(payload.warnings);
        setPhase("ready");

        const baseline = seenRef.current.size > 0;
        setNewCount(baseline ? countNew(sorted, seenRef.current, claimedRef.current) : 0);
        if (!baseline) {
          // Primeira carga: registra a linha de base sem anunciar tudo como novo.
          const merged = new Set(sorted.map((item) => item.id));
          seenRef.current = merged;
          setSeen(merged);
          saveSeen(merged);
        }
      })
      .catch((fetchError: unknown) => {
        if (requestId !== requestIdRef.current) return;
        loadingRef.current = false;
        logger.warn("Falha ao buscar ofertas grátis.", fetchError);
        setError(errorMessage(fetchError));
        setPhase("error");
      });
  }, []);

  useEffect(() => {
    if (!enabled || phase !== "idle") return;
    load();
  }, [enabled, phase, load]);

  useEffect(() => {
    if (!enabled || autoRefreshMinutes <= 0) return;
    const timer = window.setInterval(() => {
      if (!loadingRef.current) load();
    }, autoRefreshMinutes * 60_000);
    return () => window.clearInterval(timer);
  }, [enabled, autoRefreshMinutes, load]);

  const toggleClaimed = useCallback((id: string) => {
    const wasClaimed = claimedRef.current.has(id);
    const next = toggleInSet(claimedRef.current, id);
    claimedRef.current = next;
    setClaimed(next);
    void saveClaimed(next);
    if (!wasClaimed) {
      setNewCount((current) => Math.max(0, current - (seenRef.current.has(id) ? 0 : 1)));
    }
  }, []);

  const markSeen = useCallback(() => {
    setNewCount(0);
    const merged = new Set(seenRef.current);
    for (const item of itemsRef.current) merged.add(item.id);
    seenRef.current = merged;
    setSeen(merged);
    saveSeen(merged);
  }, []);

  const openLink = useCallback((url: string) => {
    giveawaysApi.open(url).catch((openError: unknown) => {
      logger.warn("Falha ao abrir o link de resgate.", openError);
    });
  }, []);

  return {
    items,
    phase,
    error,
    warnings,
    claimed,
    claimedCount: countClaimed(items, claimed),
    newCount,
    refresh: load,
    toggleClaimed,
    markSeen,
    openLink,
  };
}
