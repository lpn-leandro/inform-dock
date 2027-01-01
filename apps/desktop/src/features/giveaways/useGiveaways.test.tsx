import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { giveawaysApi } from "./giveaways.api";
import { saveSeen } from "./giveaways.storage";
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
    expect(JSON.parse(window.localStorage.getItem("informdock.giveaways.claimed") ?? "[]")).toEqual(
      ["epic:zi"],
    );

    act(() => result.current.toggleClaimed("epic:zi"));
    expect(result.current.claimed.has("epic:zi")).toBe(false);
  });

  it("conta ofertas novas desde a última visita e zera ao marcar como vistas", async () => {
    saveSeen(new Set(["outra:oferta"]));
    const { result } = renderHook(() => useGiveaways(true));

    await waitFor(() => expect(result.current.phase).toBe("ready"));
    expect(result.current.newCount).toBe(1);

    act(() => result.current.markSeen());
    expect(result.current.newCount).toBe(0);
    expect(JSON.parse(window.localStorage.getItem("informdock.giveaways.seen") ?? "[]")).toEqual([
      "outra:oferta",
      "epic:zi",
    ]);
  });

  it("abre o link de resgate", async () => {
    const { result } = renderHook(() => useGiveaways(true));

    act(() => result.current.openLink("https://store.epicgames.com/pt-BR/p/zi"));

    expect(openMock).toHaveBeenCalledWith("https://store.epicgames.com/pt-BR/p/zi");
  });

  it("atualiza automaticamente no intervalo configurado", async () => {
    vi.useFakeTimers();
    try {
      renderHook(() => useGiveaways(true, 15));

      await act(async () => {
        await Promise.resolve();
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15 * 60_000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("não agenda atualização automática quando o intervalo é 0", async () => {
    vi.useFakeTimers();
    try {
      renderHook(() => useGiveaways(true, 0));

      await act(async () => {
        await Promise.resolve();
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(60 * 60_000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
