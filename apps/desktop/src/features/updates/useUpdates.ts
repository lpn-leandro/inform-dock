import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";
import { logger } from "../../shared/lib/logger";
import { updatesApi } from "./updates.api";
import type { UpdateCheck, UpdatePhase, UpdateProgress } from "./updates.types";

export type UpdatesController = {
  phase: UpdatePhase;
  check: UpdateCheck | null;
  progress: UpdateProgress | null;
  error: string | null;
  checkForUpdates: () => void;
  install: () => void;
  rebuild: () => void;
  reset: () => void;
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Falha ao atualizar o app.";
}

export function useUpdates(): UpdatesController {
  const [phase, setPhase] = useState<UpdatePhase>("idle");
  const [check, setCheck] = useState<UpdateCheck | null>(null);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    listen<UpdateProgress>("update://progress", (event) => {
      setProgress(event.payload);
      setPhase((current) => (current === "installing" ? current : "downloading"));
    })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch((listenError: unknown) => {
        logger.warn("Falha ao ouvir o progresso da atualização.", listenError);
      });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const checkForUpdates = useCallback(() => {
    setPhase("checking");
    setError(null);
    setProgress(null);
    updatesApi
      .check()
      .then((result) => {
        setCheck(result);
        setPhase(result.available ? "available" : "up-to-date");
      })
      .catch((checkError: unknown) => {
        logger.error("Falha ao verificar atualizações.", checkError);
        setError(errorMessage(checkError));
        setPhase("error");
      });
  }, []);

  const install = useCallback(() => {
    setPhase("downloading");
    setError(null);
    setProgress(null);
    updatesApi
      .install()
      .then(() => {
        setPhase("installing");
      })
      .catch((installError: unknown) => {
        logger.error("Falha ao instalar atualização.", installError);
        setError(errorMessage(installError));
        setPhase("error");
      });
  }, []);

  const rebuild = useCallback(() => {
    setPhase("rebuilding");
    setError(null);
    updatesApi.devRebuild().catch((rebuildError: unknown) => {
      logger.error("Falha ao recompilar em desenvolvimento.", rebuildError);
      setError(errorMessage(rebuildError));
      setPhase("error");
    });
  }, []);

  const reset = useCallback(() => {
    setPhase("idle");
    setCheck(null);
    setProgress(null);
    setError(null);
  }, []);

  return { phase, check, progress, error, checkForUpdates, install, rebuild, reset };
}
