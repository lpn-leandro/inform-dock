import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { giveawaysApi } from "./giveaways.api";
import type { GiveawaysPayload } from "./giveaways.types";
import { useGiveaways } from "./useGiveaways";

vi.mock("./giveaways.api", () => ({
  giveawaysApi: {
    fetch: vi.fn(),
    open: vi.fn(),
  },
}));

const fetchMock = vi.mocked(giveawaysApi.fetch);
const openMock = vi.mocked(giveawaysApi.open);

const payload: GiveawaysPayload = {
  items: [
    {
      id: "epic:zi",
      title: "Zi",
      store: "epic",
      kind: "game",
      url: "https://store.epicgames.com/pt-BR/p/zi",
      ends_at: "2026-12-14T16:00",
      worth: null,
      description: null,
      image: null,
    },
  ],
  sources: { epic: true, gamerpower: true },
  warnings: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  fetchMock.mockResolvedValue(payload);
  openMock.mockResolvedValue(undefined);
});

describe("useGiveaways", () => {
  it("carrega as ofertas quando o módulo está ativo", async () => {
    const { result } = renderHook(() => useGiveaways(true));

    await waitFor(() => expect(result.current.phase).toBe("ready"));
    expect(result.current.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("não busca nada enquanto o módulo está desligado", () => {
    renderHook(() => useGiveaways(false));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("expõe o erro e permite tentar de novo", async () => {
    fetchMock.mockRejectedValueOnce("sem rede");
    const { result } = renderHook(() => useGiveaways(true));

    await waitFor(() => expect(result.current.phase).toBe("error"));
    expect(result.current.error).toBe("sem rede");

    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.phase).toBe("ready"));
  });

  it("marca e desmarca uma oferta, persistindo no armazenamento local", async () => {
    const { result } = renderHook(() => useGiveaways(true));
    await waitFor(() => expect(result.current.phase).toBe("ready"));

    act(() => result.current.toggleClaimed("epic:zi"));

    expect(result.current.claimed.has("epic:zi")).toBe(true);
    expect(result.current.claimedCount).toBe(1);
    expect(JSON.parse(window.localStorage.getItem("info-desk.giveaways.claimed") ?? "[]")).toEqual([
      "epic:zi",
    ]);

    act(() => result.current.toggleClaimed("epic:zi"));
    expect(result.current.claimed.has("epic:zi")).toBe(false);
  });

  it("abre o link de resgate", async () => {
    const { result } = renderHook(() => useGiveaways(true));

    act(() => result.current.openLink("https://store.epicgames.com/pt-BR/p/zi"));

    expect(openMock).toHaveBeenCalledWith("https://store.epicgames.com/pt-BR/p/zi");
  });
});
