import { describe, expect, it } from "vitest";
import {
  claimedCount,
  countNew,
  formatEndsAt,
  kindLabel,
  sortGiveaways,
  storeLabel,
  toggleClaimed,
  visibleGiveaways,
} from "./giveaways.logic";
import type { Giveaway } from "./giveaways.types";

function item(overrides: Partial<Giveaway> = {}): Giveaway {
  return {
    id: "gp:1",
    title: "Alpha",
    store: "steam",
    kind: "game",
    url: "https://example.com/alpha",
    ends_at: "2026-12-20T16:00",
    worth: null,
    description: null,
    image: null,
    ...overrides,
  };
}

const items: Giveaway[] = [
  item({ id: "a", title: "Alpha", ends_at: "2026-12-20T16:00" }),
  item({ id: "b", title: "Beta", store: "gog", ends_at: null }),
  item({ id: "c", title: "Gama", store: "epic", ends_at: "2026-12-15T16:00" }),
];

describe("giveaways.logic", () => {
  it("mostra apenas as ofertas ainda não resgatadas", () => {
    expect(visibleGiveaways(items, new Set(["a"]), "available").map((entry) => entry.id)).toEqual([
      "b",
      "c",
    ]);
  });

  it("mostra apenas as ofertas resgatadas", () => {
    expect(visibleGiveaways(items, new Set(["a"]), "claimed").map((entry) => entry.id)).toEqual([
      "a",
    ]);
  });

  it("mostra todas as ofertas", () => {
    expect(visibleGiveaways(items, new Set(["b"]), "all")).toHaveLength(3);
  });

  it("filtra por loja antes do estado de resgate", () => {
    expect(
      visibleGiveaways(items, new Set(["b"]), "available", "gog").map((entry) => entry.id),
    ).toEqual([]);
    expect(visibleGiveaways(items, new Set(["b"]), "all", "gog").map((entry) => entry.id)).toEqual([
      "b",
    ]);
    expect(
      visibleGiveaways(items, new Set(["a"]), "claimed", "steam").map((entry) => entry.id),
    ).toEqual(["a"]);
  });

  it("conta novas ofertas ignorando vistas e resgatadas", () => {
    expect(countNew(items, new Set(["a"]), new Set())).toBe(2);
    expect(countNew(items, new Set(["a", "b", "c"]), new Set())).toBe(0);
    expect(countNew(items, new Set(["a", "b"]), new Set(["c"]))).toBe(0);
  });

  it("conta apenas resgatados presentes na lista", () => {
    expect(claimedCount(items, new Set(["a", "fora"]))).toBe(1);
  });

  it("alterna o resgatado sem alterar o conjunto original", () => {
    const current = new Set(["a"]);
    const added = toggleClaimed(current, "b");
    expect([...current]).toEqual(["a"]);
    expect([...added]).toEqual(["a", "b"]);
    expect([...toggleClaimed(added, "a")]).toEqual(["b"]);
  });

  it("ordena pelo prazo mais próximo, sem prazo por último", () => {
    expect(sortGiveaways(items).map((entry) => entry.id)).toEqual(["c", "a", "b"]);
  });

  it("formata o prazo em pt-BR", () => {
    const now = new Date(2026, 11, 13, 9, 0, 0);
    expect(formatEndsAt("2026-12-13T23:00", now)).toBe("expira hoje");
    expect(formatEndsAt("2026-12-14T23:00", now)).toBe("expira amanhã");
    expect(formatEndsAt("2026-12-20T16:00", now)).toBe("até 20/12");
    expect(formatEndsAt("2027-01-09T16:00", now)).toBe("até 09/01/2027");
    expect(formatEndsAt(null, now)).toBe("sem prazo");
    expect(formatEndsAt("data inválida", now)).toBe("sem prazo");
    expect(formatEndsAt("2026-12-01T16:00", now)).toBe("expirado");
  });

  it("rotula lojas e tipos", () => {
    expect(storeLabel("steam")).toBe("Steam");
    expect(storeLabel("epic")).toBe("Epic");
    expect(storeLabel("itch")).toBe("itch.io");
    expect(storeLabel("other")).toBe("Outra loja");
    expect(kindLabel("game")).toBe("jogo");
    expect(kindLabel("dlc")).toBe("DLC");
    expect(kindLabel("early_access")).toBe("acesso antecipado");
    expect(kindLabel("other")).toBe("extra");
  });
});
