/** Loja de onde a oferta pode ser resgatada. */
export type GiveawayStore = "steam" | "epic" | "gog" | "ubisoft" | "itch" | "other";

/** Tipo do item: jogo completo, DLC, acesso antecipado ou extra. */
export type GiveawayKind = "game" | "dlc" | "early_access" | "other";

export type Giveaway = {
  /** Identificador estável entre atualizações (`fonte:id`). */
  id: string;
  title: string;
  store: GiveawayStore;
  kind: GiveawayKind;
  /** Página onde a oferta é resgatada. */
  url: string;
  /** Prazo final no formato `YYYY-MM-DDTHH:MM`, ou `null` quando não há prazo. */
  ends_at: string | null;
  /** Valor original da oferta, quando informado pela fonte. */
  worth: string | null;
  description: string | null;
  image: string | null;
};

export type GiveawaySources = {
  epic: boolean;
  gamerpower: boolean;
};

export type GiveawaysPayload = {
  items: Giveaway[];
  sources: GiveawaySources;
  warnings: string[];
};

export type GiveawaysPhase = "idle" | "loading" | "ready" | "error";
