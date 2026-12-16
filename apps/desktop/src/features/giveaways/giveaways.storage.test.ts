import { beforeEach, describe, expect, it } from "vitest";
import { loadClaimed, loadSeen, saveClaimed, saveSeen } from "./giveaways.storage";

const CLAIMED_KEY = "informdock.giveaways.claimed";
const SEEN_KEY = "informdock.giveaways.seen";

beforeEach(() => {
  window.localStorage.clear();
});

describe("giveaways.storage", () => {
  it("começa vazio quando não há nada salvo", async () => {
    expect((await loadClaimed()).size).toBe(0);
    expect(loadSeen().size).toBe(0);
  });

  it("salva e recupera os identificadores resgatados", async () => {
    await saveClaimed(new Set(["a", "b"]));

    expect(JSON.parse(window.localStorage.getItem(CLAIMED_KEY) ?? "[]")).toEqual(["a", "b"]);
    expect([...(await loadClaimed())]).toEqual(["a", "b"]);
  });

  it("salva e recupera os identificadores já vistos", () => {
    saveSeen(new Set(["a", "b"]));

    expect(JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]")).toEqual(["a", "b"]);
    expect([...loadSeen()]).toEqual(["a", "b"]);
  });

  it("ignora conteúdo inválido", async () => {
    window.localStorage.setItem(CLAIMED_KEY, "{nada");
    expect((await loadClaimed()).size).toBe(0);

    window.localStorage.setItem(CLAIMED_KEY, JSON.stringify([1, 2, 3]));
    expect((await loadClaimed()).size).toBe(0);

    window.localStorage.setItem(SEEN_KEY, JSON.stringify([{ id: "a" }]));
    expect(loadSeen().size).toBe(0);
  });
});
