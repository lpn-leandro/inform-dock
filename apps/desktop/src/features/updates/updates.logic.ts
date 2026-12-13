import type { UpdateCheck, UpdateMode, UpdatePhase, UpdateProgress } from "./updates.types";

/** Aceita `owner/repo` ou a URL do GitHub e devolve a forma canônica. */
export function normalizeRepo(raw: string): string | null {
  const value = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value)) return null;
  return value;
}

export function updateProgressPercent(progress: UpdateProgress | null): number | null {
  if (!progress?.total) return null;
  const percent = Math.round((progress.downloaded / progress.total) * 100);
  return Math.max(0, Math.min(100, percent));
}

export function updateButtonLabel(
  mode: UpdateMode,
  phase: UpdatePhase,
  check: UpdateCheck | null,
): string {
  if (mode === "dev") {
    return phase === "rebuilding" ? "Recompilando…" : "Recompilar e reiniciar";
  }
  switch (phase) {
    case "checking":
      return "Verificando…";
    case "downloading":
      return "Baixando…";
    case "installing":
      return "Instalando…";
    case "available":
      return `Baixar e instalar v${check?.available?.version ?? "nova"}`;
    default:
      return "Verificar atualizações";
  }
}

export function updateStatusText(
  mode: UpdateMode,
  phase: UpdatePhase,
  check: UpdateCheck | null,
  error: string | null,
  progress: UpdateProgress | null,
): string {
  if (error) return error;
  if (mode === "dev") {
    return phase === "rebuilding"
      ? "Recompilando o app local. Ele reinicia quando o build terminar."
      : "Desenvolvimento: o botão recompila o app local e reinicia.";
  }
  switch (phase) {
    case "checking":
      return "Consultando as releases mais recentes no GitHub…";
    case "downloading": {
      const percent = updateProgressPercent(progress);
      return percent === null ? "Baixando atualização…" : `Baixando atualização… ${percent}%`;
    }
    case "installing":
      return "Instalando. O app reinicia em seguida.";
    case "available":
      return `Versão ${check?.available?.version ?? "nova"} disponível.`;
    case "up-to-date":
      return `Você está na versão ${check?.current_version ?? "atual"} mais recente.`;
    case "error":
      return "Não foi possível concluir a atualização.";
    default:
      return check?.repo || check === null
        ? "A versão instalada consulta as releases do GitHub."
        : "Configure o repositório GitHub abaixo para buscar atualizações.";
  }
}
