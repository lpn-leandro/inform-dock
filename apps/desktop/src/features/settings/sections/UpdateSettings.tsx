import { useEffect, useState } from "react";
import { normalizeRepo, updateButtonLabel, updateStatusText } from "../../updates/updates.logic";
import type { UpdatesController } from "../../updates/useUpdates";
import type { Settings } from "../settings.types";

type UpdateSettingsProps = {
  settings: Settings | null;
  updates: UpdatesController;
  onApplyUpdateRepo: (repo: string) => void;
};

/** Aba **Geral**: versão, repositório e verificação de atualizações. */
export function UpdateSettings({ settings, updates, onApplyUpdateRepo }: UpdateSettingsProps) {
  const [repoDraft, setRepoDraft] = useState(settings?.update_repo ?? "");

  useEffect(() => {
    setRepoDraft(settings?.update_repo ?? "");
  }, [settings?.update_repo]);

  const updateMode = settings?.update_mode ?? "release";
  const normalizedRepo = normalizeRepo(repoDraft);
  const repoDraftInvalid = repoDraft.trim() !== "" && normalizedRepo === null;
  const updateBusy =
    updates.phase === "checking" ||
    updates.phase === "downloading" ||
    updates.phase === "installing" ||
    updates.phase === "rebuilding";
  const updateDisabled = updateBusy || (updateMode === "release" && !settings?.update_repo);

  const handleSaveRepo = () => {
    if (!normalizedRepo) return;
    onApplyUpdateRepo(normalizedRepo);
    setRepoDraft(normalizedRepo);
    updates.reset();
  };

  const handleUpdateAction = () => {
    if (updateBusy) return;
    if (updateMode === "dev") {
      updates.rebuild();
      return;
    }
    if (updates.phase === "available") {
      updates.install();
      return;
    }
    updates.checkForUpdates();
  };

  return (
    <>
      <h2>Atualizações</h2>
      <dl className="diagnostics update-meta">
        <div>
          <dt>Versão</dt>
          <dd>{settings?.version ?? "—"}</dd>
        </div>
        <div>
          <dt>Ambiente</dt>
          <dd>{updateMode === "dev" ? "desenvolvimento" : "instalada"}</dd>
        </div>
      </dl>

      {updateMode === "release" && (
        <>
          <div className="update-repo">
            <input
              className="marker-input"
              value={repoDraft}
              onChange={(event) => setRepoDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleSaveRepo();
                }
              }}
              placeholder="usuario/repositorio"
              aria-label="Repositório GitHub"
              spellCheck={false}
            />
            <button
              className="marker-add-button"
              type="button"
              disabled={!normalizedRepo || normalizedRepo === settings?.update_repo}
              onClick={handleSaveRepo}
            >
              Salvar
            </button>
          </div>
          {repoDraftInvalid && (
            <p className="marker-error" role="alert">
              Use o formato usuario/repositorio.
            </p>
          )}
          <p className="note">
            O botão consulta as releases do GitHub e instala a versão assinada mais recente.
          </p>
        </>
      )}

      <button
        className="update-action"
        type="button"
        disabled={updateDisabled}
        onClick={handleUpdateAction}
      >
        {updateButtonLabel(updateMode, updates.phase, updates.check)}
      </button>
      {updates.progress && (
        <progress
          className="update-progress"
          aria-label="Progresso da atualização"
          value={updates.progress.total ? updates.progress.downloaded : undefined}
          max={updates.progress.total ?? undefined}
        />
      )}
      <p className="note" aria-live="polite">
        {updateStatusText(
          updateMode,
          updates.phase,
          updates.check,
          updates.error,
          updates.progress,
        )}
      </p>
    </>
  );
}
