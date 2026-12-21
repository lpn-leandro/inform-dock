import { listen } from "@tauri-apps/api/event";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { logger } from "../../shared/lib/logger";
import type { ModuleId } from "../modules/modules.types";
import { settingsApi } from "../settings/settings.api";
import type {
  Align,
  MonitorChoice,
  PanelState,
  Settings,
  ShortcutChoice,
  Side,
  Theme,
} from "../settings/settings.types";

const MIN_HEIGHT = 220;
const MIN_WIDTH = 320;
const MIN_THICKNESS = 260;
const DEFAULT_OPACITY = 0.94;

type SizeMode = "up" | "down" | "left" | "right";
type SizeAxis = "x" | "y" | "thickness";

type SizeDrag = {
  axis: SizeAxis;
  mode: SizeMode;
  startX: number;
  startY: number;
  startValue: number;
  startOffset: number;
  value: number;
  offset: number;
  scale: number;
};

type MoveDrag = {
  startX: number;
  startOffset: number;
  offset: number;
  scale: number;
};

export function usePanel() {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<Side>("right");
  const [handleHovered, setHandleHovered] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const sizeDrag = useRef<SizeDrag | null>(null);
  const moveDrag = useRef<MoveDrag | null>(null);

  const refreshSettings = useCallback(async () => {
    try {
      const next = await settingsApi.get();
      setSettings(next);
      setSide(next.side);
    } catch (error) {
      logger.warn("Não foi possível carregar as configurações.", error);
    }
  }, []);

  useEffect(() => {
    const apply = (state: PanelState) => {
      setOpen(state.open);
      setSide(state.side);
      if (state.open) setHandleHovered(false);
    };

    settingsApi
      .state()
      .then(apply)
      .catch((error: unknown) => logger.warn("Estado do painel indisponível.", error));

    let stopState: (() => void) | undefined;
    let stopHover: (() => void) | undefined;
    let cancelled = false;
    listen<PanelState>("panel:state", (event) => {
      if (!cancelled) apply(event.payload);
    })
      .then((unlisten) => {
        if (cancelled) unlisten();
        else stopState = unlisten;
      })
      .catch((error: unknown) => logger.warn("Falha ao ouvir o estado do painel.", error));

    listen<boolean>("panel:handle-hover", (event) => {
      if (!cancelled) setHandleHovered(Boolean(event.payload));
    })
      .then((unlisten) => {
        if (cancelled) unlisten();
        else stopHover = unlisten;
      })
      .catch((error: unknown) => logger.warn("Falha ao ouvir o hover da alça.", error));

    return () => {
      cancelled = true;
      stopState?.();
      stopHover?.();
    };
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const value = settings?.opacity ?? DEFAULT_OPACITY;
    document.documentElement.style.setProperty("--panel-alpha", String(value));
  }, [settings?.opacity]);

  const applySettings = useCallback(
    (nextSide: Side, monitor: MonitorChoice) => {
      setSettings((current) =>
        current
          ? {
              ...current,
              side: nextSide,
              monitor,
              active_index: typeof monitor === "number" ? monitor : current.active_index,
            }
          : current,
      );
      setSide(nextSide);
      settingsApi
        .setPlacement(nextSide, monitor)
        .then(refreshSettings)
        .catch((error: unknown) => {
          logger.error("Falha ao aplicar posição/monitor.", error);
          void refreshSettings();
        });
    },
    [refreshSettings],
  );

  const applyHeight = useCallback(
    (height: number | null) => {
      const align = settings?.align ?? "top";
      const isHorizontal = side === "top" || side === "bottom";
      const fallback = isHorizontal
        ? Math.round(settings?.thickness ?? 380)
        : Math.round((settings?.available_height ?? 1080) * 0.72);
      const value = height === null ? null : Math.max(MIN_HEIGHT, Math.round(height || fallback));
      setSettings((current) =>
        current ? { ...current, height: value === null ? "full" : value } : current,
      );
      settingsApi
        .setHeight(value, align, true)
        .then(refreshSettings)
        .catch((error: unknown) => {
          logger.error("Falha ao aplicar altura.", error);
          void refreshSettings();
        });
    },
    [settings, side, refreshSettings],
  );

  const applyThickness = useCallback(
    (thickness: number | null) => {
      const available = settings?.available_width || 1920;
      const value =
        thickness === null
          ? null
          : Math.round(Math.min(Math.max(thickness, MIN_THICKNESS), available));
      setSettings((current) => (current ? { ...current, custom_thickness: value } : current));
      settingsApi
        .setThickness(value, true)
        .then(refreshSettings)
        .catch((error: unknown) => {
          logger.error("Falha ao aplicar a largura do painel.", error);
          void refreshSettings();
        });
    },
    [settings?.available_width, refreshSettings],
  );

  const applyWidth = useCallback(
    (width: number | null) => {
      if (!settings) return;
      const available = settings.available_width || 1920;
      const customWidth = typeof settings.width === "number" ? settings.width : null;

      if (width === null) {
        setSettings((current) => (current ? { ...current, width: "full", offset: 0 } : current));
        settingsApi
          .setSpan(null, 0, true)
          .then(refreshSettings)
          .catch((error: unknown) => {
            logger.error("Falha ao aplicar largura.", error);
            void refreshSettings();
          });
        return;
      }

      const value = Math.round(Math.min(Math.max(width, MIN_WIDTH), available));
      let offset = settings.offset;
      if (customWidth === null) offset = Math.max(0, (available - value) / 2);
      offset = Math.round(Math.min(Math.max(offset, 0), Math.max(0, available - value)));

      setSettings((current) => (current ? { ...current, width: value, offset } : current));
      settingsApi
        .setSpan(value, offset, true)
        .then(refreshSettings)
        .catch((error: unknown) => {
          logger.error("Falha ao aplicar largura.", error);
          void refreshSettings();
        });
    },
    [settings, refreshSettings],
  );

  const applyOpacity = useCallback((value: number, persist: boolean) => {
    const next = Math.min(1, Math.max(0.4, value));
    setSettings((current) => (current ? { ...current, opacity: next } : current));
    document.documentElement.style.setProperty("--panel-alpha", String(next));
    settingsApi.setOpacity(next, persist).catch((error: unknown) => {
      logger.warn("Falha ao aplicar opacidade.", error);
    });
  }, []);

  const applyTheme = useCallback(
    (theme: Theme) => {
      setSettings((current) => (current ? { ...current, theme } : current));
      settingsApi.setTheme(theme).catch((error: unknown) => {
        logger.error("Falha ao aplicar tema.", error);
        void refreshSettings();
      });
    },
    [refreshSettings],
  );

  const applyShortcut = useCallback(
    (shortcut: ShortcutChoice) => {
      setSettings((current) => (current ? { ...current, shortcut } : current));
      settingsApi.setShortcut(shortcut).catch((error: unknown) => {
        logger.error("Falha ao aplicar o atalho global.", error);
        void refreshSettings();
      });
    },
    [refreshSettings],
  );

  const applyModuleEnabled = useCallback(
    (module: ModuleId, enabled: boolean) => {
      setSettings((current) =>
        current ? { ...current, modules: { ...current.modules, [module]: enabled } } : current,
      );
      settingsApi.setModuleEnabled(module, enabled).catch((error: unknown) => {
        logger.error("Falha ao alterar o módulo.", error);
        void refreshSettings();
      });
    },
    [refreshSettings],
  );

  const applyUpdateRepo = useCallback(
    (repo: string) => {
      setSettings((current) => (current ? { ...current, update_repo: repo } : current));
      settingsApi.setUpdateRepo(repo).catch((error: unknown) => {
        logger.error("Falha ao salvar o canal de atualização.", error);
        void refreshSettings();
      });
    },
    [refreshSettings],
  );

  const applyAutostart = useCallback(
    (enabled: boolean) => {
      setSettings((current) => (current ? { ...current, autostart: enabled } : current));
      settingsApi
        .setAutostart(enabled)
        .then((actual) => {
          setSettings((current) => (current ? { ...current, autostart: actual } : current));
        })
        .catch((error: unknown) => {
          logger.error("Falha ao alterar a inicialização com o Windows.", error);
          void refreshSettings();
        });
    },
    [refreshSettings],
  );

  const customHeight = typeof settings?.height === "number" ? settings.height : null;
  const customWidth = typeof settings?.width === "number" ? settings.width : null;
  const customThickness = settings?.custom_thickness ?? null;
  const horizontal = side === "top" || side === "bottom";
  const theme = settings?.theme ?? "editorial";

  const beginSize =
    (axis: SizeAxis, mode: SizeMode) => (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!settings) return;
      const startValue = axis === "y" ? customHeight : axis === "x" ? customWidth : customThickness;
      if (startValue === null) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      sizeDrag.current = {
        axis,
        mode,
        startX: event.screenX,
        startY: event.screenY,
        startValue,
        startOffset: settings.offset,
        value: startValue,
        offset: settings.offset,
        scale: settings.scale || 1,
      };
    };

  const moveSize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = sizeDrag.current;
    if (!drag || !settings) return;
    const scale = drag.scale || 1;

    if (drag.axis === "y") {
      const delta = (event.screenY - drag.startY) / scale;
      const raw = drag.mode === "down" ? drag.startValue + delta : drag.startValue - delta;
      const availableHeight = settings.available_height || 1080;
      const next = Math.round(Math.min(Math.max(raw, MIN_HEIGHT), availableHeight));
      if (next === drag.value) return;
      drag.value = next;
      setSettings((current) => (current ? { ...current, height: next } : current));
      void settingsApi.setHeight(next, settings.align, false).catch((error: unknown) => {
        logger.warn("Falha ao redimensionar altura.", error);
      });
      return;
    }

    if (drag.axis === "thickness") {
      const delta = (event.screenX - drag.startX) / scale;
      const raw = drag.mode === "right" ? drag.startValue + delta : drag.startValue - delta;
      const next = Math.round(
        Math.min(Math.max(raw, MIN_THICKNESS), settings.available_width || 1920),
      );
      if (next === drag.value) return;
      drag.value = next;
      setSettings((current) => (current ? { ...current, custom_thickness: next } : current));
      void settingsApi.setThickness(next, false).catch((error: unknown) => {
        logger.warn("Falha ao redimensionar a largura do painel.", error);
      });
      return;
    }

    const delta = (event.screenX - drag.startX) / scale;
    const available = settings.available_width || 1920;
    let width: number;
    let offset: number;
    if (drag.mode === "right") {
      width = Math.round(
        Math.min(
          Math.max(drag.startValue + delta, MIN_WIDTH),
          Math.max(MIN_WIDTH, available - drag.startOffset),
        ),
      );
      offset = Math.round(Math.min(Math.max(drag.startOffset, 0), Math.max(0, available - width)));
    } else {
      const rightEdge = Math.min(available, drag.startOffset + drag.startValue);
      width = Math.round(
        Math.min(Math.max(drag.startValue - delta, MIN_WIDTH), Math.max(MIN_WIDTH, rightEdge)),
      );
      offset = Math.round(Math.max(0, rightEdge - width));
    }
    if (width === drag.value && offset === drag.offset) return;
    drag.value = width;
    drag.offset = offset;
    setSettings((current) => (current ? { ...current, width, offset } : current));
    void settingsApi.setSpan(width, offset, false).catch((error: unknown) => {
      logger.warn("Falha ao redimensionar largura.", error);
    });
  };

  const endSize = () => {
    const drag = sizeDrag.current;
    if (!drag) return;
    sizeDrag.current = null;
    const call =
      drag.axis === "y"
        ? settingsApi.setHeight(drag.value, settings?.align ?? "top", true)
        : drag.axis === "thickness"
          ? settingsApi.setThickness(drag.value, true)
          : settingsApi.setSpan(drag.value, drag.offset, true);
    void call.then(refreshSettings).catch((error: unknown) => {
      logger.error("Falha ao concluir redimensionamento.", error);
      void refreshSettings();
    });
  };

  const beginMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!settings || customWidth === null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    moveDrag.current = {
      startX: event.screenX,
      startOffset: settings.offset,
      offset: settings.offset,
      scale: settings.scale || 1,
    };
  };

  const moveMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = moveDrag.current;
    if (!drag || !settings || customWidth === null) return;
    const available = settings.available_width || 1920;
    const delta = (event.screenX - drag.startX) / (drag.scale || 1);
    const max = Math.max(0, available - customWidth);
    const offset = Math.round(Math.min(Math.max(drag.startOffset + delta, 0), max));
    if (offset === drag.offset) return;
    drag.offset = offset;
    setSettings((current) => (current ? { ...current, offset } : current));
    void settingsApi.setSpan(customWidth, offset, false).catch((error: unknown) => {
      logger.warn("Falha ao mover o painel.", error);
    });
  };

  const endMove = () => {
    const drag = moveDrag.current;
    if (!drag) return;
    moveDrag.current = null;
    if (customWidth === null) return;
    void settingsApi
      .setSpan(customWidth, drag.offset, true)
      .then(refreshSettings)
      .catch((error: unknown) => {
        logger.error("Falha ao salvar posição do painel.", error);
        void refreshSettings();
      });
  };

  return {
    open,
    side,
    handleHovered,
    settings,
    theme,
    horizontal,
    customHeight,
    customWidth,
    customThickness,
    refreshSettings,
    applySettings,
    applyHeight,
    applyThickness,
    applyWidth,
    applyOpacity,
    applyTheme,
    applyShortcut,
    applyAutostart,
    applyModuleEnabled,
    applyUpdateRepo,
    beginSize,
    moveSize,
    endSize,
    beginMove,
    moveMove,
    endMove,
    close: settingsApi.close,
    openPanel: settingsApi.open,
    toggle: settingsApi.toggle,
    quit: settingsApi.quit,
    setAutostart: settingsApi.setAutostart,
  };
}

export type { Align, MonitorChoice, Settings, Side, Theme };
