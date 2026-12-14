import { beforeEach, describe, expect, it } from "vitest";
import { loadClaimed, saveClaimed } from "./giveaways.storage";

const KEY = "info-desk.giveaways.claimed";

beforeEach(() => {
  window.localStorage.clear();
});

describe("giveaways.storage", () => {
  it("começa vazio quando não há nada salvo", () => {
    expect(loadClaimed().size).toBe(0);
  });

  it("salva e recupera os identificadores", () => {
    saveClaimed(new Set(["a", "b"]));

    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "[]")).toEqual(["a", "b"]);
    expect([...loadClaimed()]).toEqual(["a", "b"]);
  });

  it("ignora conteúdo inválido", () => {
    window.localStorage.setItem(KEY, "{nada");
    expect(loadClaimed().size).toBe(0);

    window.localStorage.setItem(KEY, JSON.stringify([1, 2, 3]));
    expect(loadClaimed().size).toBe(0);
  });
});
