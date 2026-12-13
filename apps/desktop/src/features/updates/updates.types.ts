/** Ambiente em que o app está rodando. */
export type UpdateMode = "dev" | "release";

/** Fase atual do fluxo de atualização. */
export type UpdatePhase =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "installing"
  | "rebuilding"
  | "up-to-date"
  | "error";

export type UpdateInfo = {
  version: string;
  body: string | null;
  date: string | null;
};

/** Resposta de `check_update`. */
export type UpdateCheck = {
  mode: UpdateMode;
  current_version: string;
  available: UpdateInfo | null;
  message: string;
  repo: string;
};

/** Evento `update://progress` emitido durante o download. */
export type UpdateProgress = {
  downloaded: number;
  total: number | null;
};
