import { useCallback, useEffect, useState } from "react";
import { logger } from "../../shared/lib/logger";
import { giveawaysApi } from "./giveaways.api";
import {
  claimedCount as countClaimed,
  sortGiveaways,
  toggleClaimed as toggleInSet,
} from "./giveaways.logic";
import { loadClaimed, saveClaimed } from "./giveaways.storage";
import type { Giveaway, GiveawaysPhase } from "./giveaways.types";

export type GiveawaysController = {
  items: Giveaway[];
  phase: GiveawaysPhase;
  error: string | null;
  warnings: string[];
  claimed: Set<string>;
  claimedCount: number;
  refresh: () => void;
  toggleClaimed: (id: string) => void;
  openLink: (url: string) => void;
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Não foi possível buscar as ofertas.";
}

export function useGiveaways(enabled: boolean): GiveawaysController {
  const [items, setItems] = useState<Giveaway[]>([]);
  const [phase, setPhase] = useState<GiveawaysPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [claimed, setClaimed] = useState<Set<string>>(() => loadClaimed());

  const load = useCallback(() => {
    setPhase("loading");
    setError(null);
    giveawaysApi
      .fetch()
      .then((payload) => {
        setItems(sortGiveaways(payload.items));
        setWarnings(payload.warnings);
        setPhase("ready");
      })
      .catch((fetchError: unknown) => {
        logger.warn("Falha ao buscar ofertas grátis.", fetchError);
        setError(errorMessage(fetchError));
        setPhase("error");
      });
  }, []);

  useEffect(() => {
    if (!enabled || phase !== "idle") return;
    load();
  }, [enabled, phase, load]);

  const toggleClaimed = useCallback((id: string) => {
    setClaimed((current) => {
      const next = toggleInSet(current, id);
      saveClaimed(next);
      return next;
    });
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
    refresh: load,
    toggleClaimed,
    openLink,
  };
}
