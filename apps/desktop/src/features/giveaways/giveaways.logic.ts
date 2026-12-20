import type { Giveaway, GiveawayKind, GiveawayStore } from "./giveaways.types";

export type GiveawayFilter = "available" | "claimed" | "all";
export type GiveawayStoreFilter = "all" | GiveawayStore;

const STORE_LABELS: Record<GiveawayStore, string> = {
  steam: "Steam",
  epic: "Epic",
  gog: "GOG",
  ubisoft: "Ubisoft",
  itch: "itch.io",
  other: "Outra loja",
};

const KIND_LABELS: Record<GiveawayKind, string> = {
  game: "jogo",
  dlc: "DLC",
  early_access: "acesso antecipado",
  other: "extra",
};

export function storeLabel(store: GiveawayStore): string {
  return STORE_LABELS[store];
}

export function kindLabel(kind: GiveawayKind): string {
  return KIND_LABELS[kind];
}

export const STORE_FILTERS: { id: GiveawayStoreFilter; label: string }[] = [
  { id: "all", label: "Todas as lojas" },
  { id: "steam", label: "Steam" },
  { id: "epic", label: "Epic" },
  { id: "gog", label: "GOG" },
  { id: "ubisoft", label: "Ubisoft" },
  { id: "itch", label: "itch.io" },
  { id: "other", label: "Outras lojas" },
];

/** Ofertas visíveis de acordo com o filtro, a loja e o que já foi resgatado. */
export function visibleGiveaways(
  items: Giveaway[],
  claimed: Set<string>,
  filter: GiveawayFilter,
  store: GiveawayStoreFilter = "all",
): Giveaway[] {
  const byStore = store === "all" ? items : items.filter((item) => item.store === store);
  if (filter === "all") return byStore;
  return byStore.filter((item) => claimed.has(item.id) === (filter === "claimed"));
}

/** Quantidade de ofertas ainda não vistas e não resgatadas. */
export function countNew(items: Giveaway[], seen: Set<string>, claimed: Set<string>): number {
  return items.reduce(
    (total, item) => total + (!seen.has(item.id) && !claimed.has(item.id) ? 1 : 0),
    0,
  );
}

export function claimedCount(items: Giveaway[], claimed: Set<string>): number {
  return items.reduce((total, item) => total + (claimed.has(item.id) ? 1 : 0), 0);
}

/** Devolve um novo conjunto com o id alternado (não altera o original). */
export function toggleClaimed(claimed: Set<string>, id: string): Set<string> {
  const next = new Set(claimed);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Mais urgentes primeiro; ofertas sem prazo vão para o fim. */
export function sortGiveaways(items: Giveaway[]): Giveaway[] {
  return [...items].sort((a, b) => {
    if (a.ends_at && b.ends_at) {
      const timeA = Date.parse(a.ends_at);
      const timeB = Date.parse(b.ends_at);
      if (!Number.isNaN(timeA) && !Number.isNaN(timeB)) {
        if (timeA !== timeB) return timeA - timeB;
      } else if (Number.isNaN(timeA) !== Number.isNaN(timeB)) {
        return Number.isNaN(timeA) ? 1 : -1;
      }
    } else if (a.ends_at !== b.ends_at) {
      return a.ends_at ? -1 : 1;
    }
    return a.title.localeCompare(b.title, "pt-BR");
  });
}

/** Texto curto do prazo: "expira hoje", "expira amanhã", "até 20/12" ou "sem prazo". */
export function formatEndsAt(endsAt: string | null, now = new Date()): string {
  if (!endsAt) return "sem prazo";
  const date = new Date(endsAt);
  if (Number.isNaN(date.getTime())) return "sem prazo";

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((target.getTime() - today.getTime()) / 86_400_000);

  if (days < 0) return "expirado";
  if (days === 0) return "expira hoje";
  if (days === 1) return "expira amanhã";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  if (date.getFullYear() === now.getFullYear()) return `até ${day}/${month}`;
  return `até ${day}/${month}/${date.getFullYear()}`;
}
