import { useState } from "react";
import type { StorageDiagnostics } from "../../../shared/storage/snapshot.repository";
import type { ImportResult, RestoreResult } from "../../notes/useNotesData";

type DataSettingsProps = {
  onExportData: () => Promise<string | null>;
  onImportData: () => Promise<ImportResult | null>;
  onRestoreData: () => Promise<RestoreResult | null>;
  onLoadDiagnostics: () => Promise<StorageDiagnostics | null>;
  onOpenDataFolder: () => Promise<string>;
  onConfirmAction: (title: string, message: string) => Promise<boolean>;
};

/** Aba **Geral**: backup, restauração e diagnóstico do banco. */
export function DataSettings({
  onExportData,
  onImportData,
  onRestoreData,
  onLoadDiagnostics,
  onOpenDataFolder,
  onConfirmAction,
}: DataSettingsProps) {
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMessage, setDataMessage] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<StorageDiagnostics | null>(null);
  const [diagnosticsBusy, setDiagnosticsBusy] = useState(false);

  const handleExportData = async () => {
    if (dataBusy) return;
    setDataBusy(true);
    setDataMessage(null);
    setDataError(null);
    try {
      const path = await onExportData();
      if (path) setDataMessage(`Backup salvo em ${path}`);
    } catch {
      setDataError("Não foi possível exportar o backup.");
    } finally {
      setDataBusy(false);
    }
  };

  const handleImportData = async () => {
    if (dataBusy) return;
    const confirmed = await onConfirmAction(
      "Importar backup",
      "Importar um backup substitui todas as notas e marcadores atuais. Um backup do banco será criado antes da importação. Continuar?",
    );
    if (!confirmed) return;
    setDataBusy(true);
    setDataMessage(null);
    setDataError(null);
    try {
      const result = await onImportData();
      if (result) {
        const backupNote = result.backup ? " Backup anterior salvo automaticamente." : "";
        setDataMessage(
          `Backup importado: ${result.notes} nota(s) e ${result.markers} marcador(es).${backupNote}`,
        );
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      setDataError(
        detail
          ? `Não foi possível importar o backup: ${detail}`
          : "Não foi possível importar o backup. O arquivo pode estar inválido.",
      );
    } finally {
      setDataBusy(false);
    }
  };

  const handleDiagnostics = async () => {
    if (diagnosticsBusy) return;
    setDiagnosticsBusy(true);
    setDataError(null);
    try {
      setDiagnostics(await onLoadDiagnostics());
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      setDataError(detail ? `Falha no diagnóstico: ${detail}` : "Falha ao diagnosticar os dados.");
    } finally {
      setDiagnosticsBusy(false);
    }
  };

  const handleRestoreData = async () => {
    if (dataBusy) return;
    const confirmed = await onConfirmAction(
      "Restaurar backup do banco",
      "Restaurar o backup SQLite válido mais recente substitui os dados atuais. Um backup de segurança será criado antes. Continuar?",
    );
    if (!confirmed) return;
    setDataBusy(true);
    setDataMessage(null);
    setDataError(null);
    try {
      const result = await onRestoreData();
      if (result) {
        setDataMessage(
          `Backup ${result.restoredFrom} restaurado: ${result.notes} nota(s) e ${result.markers} marcador(es).`,
        );
        setDiagnostics(await onLoadDiagnostics());
      } else {
        setDataError("Nenhum backup SQLite válido foi encontrado na pasta de dados.");
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      setDataError(detail ? `Falha ao restaurar: ${detail}` : "Falha ao restaurar o backup.");
    } finally {
      setDataBusy(false);
    }
  };

  const handleOpenDataFolder = async () => {
    try {
      const path = await onOpenDataFolder();
      setDataMessage(`Pasta de dados aberta: ${path}`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      setDataError(
        detail ? `Falha ao abrir a pasta: ${detail}` : "Falha ao abrir a pasta de dados.",
      );
    }
  };

  return (
    <>
      <h2>Dados</h2>
      <div className="data-grid">
        <button
          type="button"
          className="ghost-button data-btn"
          disabled={dataBusy}
          onClick={handleExportData}
        >
          Exportar backup
        </button>
        <button
          type="button"
          className="ghost-button data-btn"
          disabled={dataBusy}
          onClick={handleImportData}
        >
          Importar backup
        </button>
      </div>
      <p className="note">
        O backup é um arquivo JSON com todas as notas e marcadores. A importação cria um backup do
        banco atual e substitui os dados somente após validar o arquivo.
      </p>

      <h2>Recuperação</h2>
      <div className="data-actions">
        <button
          type="button"
          className="ghost-button data-btn-subtle"
          disabled={diagnosticsBusy}
          onClick={handleDiagnostics}
        >
          {diagnosticsBusy ? "Diagnosticando..." : "Diagnosticar dados"}
        </button>
        <button
          type="button"
          className="ghost-button data-btn-subtle"
          onClick={handleOpenDataFolder}
        >
          Abrir pasta de dados
        </button>
        <button
          type="button"
          className="ghost-button data-btn-danger"
          disabled={dataBusy}
          onClick={handleRestoreData}
        >
          Restaurar backup anterior
        </button>
      </div>
      <p className="note">
        Use a recuperação se o banco não abrir ou se os dados parecerem incompletos. A restauração
        usa o backup SQLite válido mais recente da pasta de dados.
      </p>

      {diagnostics && (
        <div role="status">
          <dl className="diagnostics">
            <div>
              <dt>Banco</dt>
              <dd>{diagnostics.path}</dd>
            </div>
            <div>
              <dt>Integridade</dt>
              <dd>{diagnostics.integrity}</dd>
            </div>
            <div>
              <dt>Schema</dt>
              <dd>
                {diagnostics.schemaVersion ?? "—"} · {diagnostics.notes ?? "—"} nota(s) ·{" "}
                {diagnostics.markers ?? "—"} marcador(es)
              </dd>
            </div>
            <div>
              <dt>Backups</dt>
              <dd>{diagnostics.backups.length} disponível(is)</dd>
            </div>
            {diagnostics.error && (
              <div>
                <dt>Erro</dt>
                <dd>{diagnostics.error}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {dataMessage && (
        <p className="note" role="status">
          {dataMessage}
        </p>
      )}
      {dataError && (
        <p className="marker-error" role="alert">
          {dataError}
        </p>
      )}

      <p className="note">
        Notas e marcadores são salvos no banco SQLite local; preferências do painel ficam no{" "}
        <code>config.json</code>.
      </p>
    </>
  );
}
