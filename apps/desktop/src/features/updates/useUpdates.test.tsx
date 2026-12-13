import { listen } from "@tauri-apps/api/event";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { updatesApi } from "./updates.api";
import type { UpdateCheck, UpdateProgress } from "./updates.types";
import { useUpdates } from "./useUpdates";

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(),
}));

vi.mock("./updates.api", () => ({
  updatesApi: {
    check: vi.fn(),
    install: vi.fn(),
    devRebuild: vi.fn(),
  },
}));

const checkMock = vi.mocked(updatesApi.check);
const installMock = vi.mocked(updatesApi.install);
const rebuildMock = vi.mocked(updatesApi.devRebuild);
const listenMock = vi.mocked(listen);

const available: UpdateCheck = {
  mode: "release",
  current_version: "0.1.0",
  available: { version: "0.2.0", body: null, date: null },
  message: "",
  repo: "panic/info-desk",
};

let onProgress: ((event: { payload: UpdateProgress }) => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  onProgress = undefined;
  checkMock.mockResolvedValue(available);
  installMock.mockResolvedValue(undefined);
  rebuildMock.mockResolvedValue(undefined);
  listenMock.mockImplementation(async (_event, handler) => {
    onProgress = handler as typeof onProgress;
    return () => undefined;
  });
});

describe("useUpdates", () => {
  it("verifica e expõe a versão disponível", async () => {
    const { result } = renderHook(() => useUpdates());

    act(() => result.current.checkForUpdates());

    await waitFor(() => expect(result.current.phase).toBe("available"));
    expect(result.current.check?.available?.version).toBe("0.2.0");
  });

  it("mostra o erro quando a verificação falha", async () => {
    checkMock.mockRejectedValue("sem rede");
    const { result } = renderHook(() => useUpdates());

    act(() => result.current.checkForUpdates());

    await waitFor(() => expect(result.current.phase).toBe("error"));
    expect(result.current.error).toBe("sem rede");
  });

  it("instala a atualização encontrada", async () => {
    const { result } = renderHook(() => useUpdates());

    act(() => result.current.install());

    await waitFor(() => expect(result.current.phase).toBe("installing"));
    expect(installMock).toHaveBeenCalledOnce();
  });

  it("recompila em desenvolvimento", async () => {
    const { result } = renderHook(() => useUpdates());

    act(() => result.current.rebuild());

    expect(result.current.phase).toBe("rebuilding");
    expect(rebuildMock).toHaveBeenCalledOnce();
  });

  it("acompanha o progresso do download", async () => {
    const { result } = renderHook(() => useUpdates());
    await waitFor(() => expect(onProgress).toBeDefined());

    act(() => onProgress?.({ payload: { downloaded: 50, total: 100 } }));

    expect(result.current.phase).toBe("downloading");
    expect(result.current.progress).toEqual({ downloaded: 50, total: 100 });
  });
});
