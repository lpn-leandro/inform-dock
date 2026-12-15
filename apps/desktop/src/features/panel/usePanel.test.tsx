import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settingsApi } from "../settings/settings.api";
import type { Settings } from "../settings/settings.types";
import { usePanel } from "./usePanel";

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn().mockResolvedValue(() => undefined),
}));

vi.mock("../settings/settings.api", () => ({
  settingsApi: {
    get: vi.fn(),
    state: vi.fn(),
    toggle: vi.fn(),
    close: vi.fn(),
    setPlacement: vi.fn(),
    setHeight: vi.fn(),
    setThickness: vi.fn(),
    setSpan: vi.fn(),
    setOpacity: vi.fn(),
    setTheme: vi.fn(),
    setModuleEnabled: vi.fn(),
    setUpdateRepo: vi.fn(),
    setAutostart: vi.fn(),
    quit: vi.fn(),
  },
}));

const settings: Settings = {
  side: "right",
  monitor: "primary",
  active_index: 0,
  monitors: [{ index: 0, label: "Tela 1", width: 1920, height: 1080, primary: true }],
  height: "full",
  align: "top",
  available_height: 1080,
  thickness: 380,
  custom_thickness: null,
  width: "full",
  offset: 0,
  available_width: 1920,
  length: 1080,
  scale: 1,
  autostart: false,
  opacity: 0.94,
  theme: "editorial",
  shortcut: "ctrl_space",
  modules: { notes: true, giveaways: true, focus: true },
  version: "0.1.0",
  update_mode: "dev",
  update_repo: "",
};

const getMock = vi.mocked(settingsApi.get);
const stateMock = vi.mocked(settingsApi.state);
const setThemeMock = vi.mocked(settingsApi.setTheme);
const setModuleMock = vi.mocked(settingsApi.setModuleEnabled);
const setUpdateRepoMock = vi.mocked(settingsApi.setUpdateRepo);
const setOpacityMock = vi.mocked(settingsApi.setOpacity);
const setAutostartMock = vi.mocked(settingsApi.setAutostart);
const setPlacementMock = vi.mocked(settingsApi.setPlacement);
const setThicknessMock = vi.mocked(settingsApi.setThickness);

beforeEach(() => {
  vi.clearAllMocks();
  getMock.mockResolvedValue(settings);
  stateMock.mockResolvedValue({ open: false, side: "right" });
  setThemeMock.mockResolvedValue(undefined);
  setModuleMock.mockResolvedValue(undefined);
  setUpdateRepoMock.mockResolvedValue(undefined);
  setOpacityMock.mockResolvedValue(undefined);
  setAutostartMock.mockResolvedValue(true);
  setPlacementMock.mockResolvedValue(undefined);
  setThicknessMock.mockResolvedValue(undefined);
});

describe("usePanel", () => {
  it("carrega estado e configurações iniciais", async () => {
    const { result } = renderHook(() => usePanel());

    await waitFor(() => expect(result.current.settings).not.toBeNull());

    expect(result.current.side).toBe("right");
    expect(result.current.theme).toBe("editorial");
    expect(result.current.horizontal).toBe(false);
    expect(result.current.customHeight).toBeNull();
  });

  it("aplica tema, opacidade e autostart", async () => {
    const { result } = renderHook(() => usePanel());
    await waitFor(() => expect(result.current.settings).not.toBeNull());

    act(() => result.current.applyTheme("glass"));
    expect(result.current.theme).toBe("glass");
    expect(setThemeMock).toHaveBeenCalledWith("glass");

    act(() => result.current.applyOpacity(1.7, true));
    expect(result.current.settings?.opacity).toBe(1);
    expect(setOpacityMock).toHaveBeenCalledWith(1, true);

    act(() => result.current.applyAutostart(true));
    expect(result.current.settings?.autostart).toBe(true);
    await waitFor(() => expect(setAutostartMock).toHaveBeenCalledWith(true));
  });

  it("alterna módulos de forma otimista", async () => {
    const { result } = renderHook(() => usePanel());
    await waitFor(() => expect(result.current.settings).not.toBeNull());

    act(() => result.current.applyModuleEnabled("notes", false));

    expect(result.current.settings?.modules.notes).toBe(false);
    expect(setModuleMock).toHaveBeenCalledWith("notes", false);
  });

  it("salva o canal de atualização de forma otimista", async () => {
    const { result } = renderHook(() => usePanel());
    await waitFor(() => expect(result.current.settings).not.toBeNull());

    act(() => result.current.applyUpdateRepo("panic/info-desk"));

    expect(result.current.settings?.update_repo).toBe("panic/info-desk");
    expect(setUpdateRepoMock).toHaveBeenCalledWith("panic/info-desk");
  });

  it("aplica posição e monitor", async () => {
    const { result } = renderHook(() => usePanel());
    await waitFor(() => expect(result.current.settings).not.toBeNull());

    act(() => result.current.applySettings("left", 1));

    expect(result.current.side).toBe("left");
    expect(setPlacementMock).toHaveBeenCalledWith("left", 1);
    await waitFor(() => expect(getMock.mock.calls.length).toBeGreaterThan(1));
  });

  it("personaliza e restaura a largura do painel lateral", async () => {
    const { result } = renderHook(() => usePanel());
    await waitFor(() => expect(result.current.settings).not.toBeNull());

    act(() => result.current.applyThickness(460));

    expect(result.current.customThickness).toBe(460);
    expect(setThicknessMock).toHaveBeenCalledWith(460, true);

    act(() => result.current.applyThickness(null));
    expect(result.current.customThickness).toBeNull();
    expect(setThicknessMock).toHaveBeenLastCalledWith(null, true);
  });
});
