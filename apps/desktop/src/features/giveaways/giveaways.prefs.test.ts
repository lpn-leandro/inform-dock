import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_GIVEAWAYS_PREFS, loadGiveawaysPrefs, saveGiveawaysPrefs } from "./giveaways.prefs";

const PREFS_KEY = "informdock.giveaways.prefs.v1";

beforeEach(() => {
  window.localStorage.clear();
});

describe("giveaways.prefs", () => {
  it("usa os valores padrão quando não há preferências salvas", () => {
    expect(loadGiveawaysPrefs()).toEqual(DEFAULT_GIVEAWAYS_PREFS);
  });

  it("salva e recupera o intervalo de atualização escolhido", () => {
    saveGiveawaysPrefs({ autoRefreshMinutes: 30 });
    expect(loadGiveawaysPrefs()).toEqual({ autoRefreshMinutes: 30 });

    saveGiveawaysPrefs({ autoRefreshMinutes: 0 });
    expect(loadGiveawaysPrefs()).toEqual({ autoRefreshMinutes: 0 });
  });

  it("ignora JSON inválido ou intervalo não suportado", () => {
    window.localStorage.setItem(PREFS_KEY, "{invalido");
    expect(loadGiveawaysPrefs()).toEqual(DEFAULT_GIVEAWAYS_PREFS);

    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ autoRefreshMinutes: 7 }));
    expect(loadGiveawaysPrefs()).toEqual(DEFAULT_GIVEAWAYS_PREFS);
  });
});
