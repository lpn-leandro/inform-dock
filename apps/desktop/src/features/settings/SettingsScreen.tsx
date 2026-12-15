import { useCallback, useEffect, useState } from "react";
import type { StorageDiagnostics } from "../../shared/storage/snapshot.repository";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "../../shared/ui/icons";
import { isMarkerNameTaken } from "../markers/markers.schema";
import type { Marker } from "../markers/markers.types";
import { MODULE_DEFINITIONS, PLANNED_MODULES } from "../modules/modules.registry";
import type { ModuleId } from "../modules/modules.types";
import type { ImportResult, MarkerMutationResult, RestoreResult } from "../notes/useNotesData";
import { normalizeRepo, updateButtonLabel, updateStatusText } from "../updates/updates.logic";
import type { UpdatesController } from "../updates/useUpdates";
import type { Settings, SettingsTab, ShortcutChoice, Side, Theme } from "./settings.types";

const THEMES: { id: Theme; label: string; hint: string }[] = [
  { id: "editorial", label: "Editorial", hint: "mono, réguas de 1px" },
  { id: "glass", label: "Vidro escuro", hint: "cartões de vidro arredondados" },
];

type SettingsScreenProps = {
  settings: Settings | null;
  side: Side;
  horizontal: boolean;
  customHeight: number | null;
  customWidth: number | null;
  customThickness: number | null;
  theme: Theme;
  initialTab: SettingsTab;
  markers: Marker[];
  updates: UpdatesController;
  onBack: () => void;
  onClose: () => void;
  onApplySettings: (side: Side, monitor: Settings["monitor"]) => void;
  onApplyHeight: (height: number | null) => void;
  onApplyThickness: (thickness: number | null) => void;
  onApplyWidth: (width: number | null) => void;
  onApplyOpacity: (value: number, persist: boolean) => void;
  onApplyTheme: (theme: Theme) => void;
  onApplyShortcut: (shortcut: ShortcutChoice) => void;
  onToggleAutostart: (enabled: boolean) => void;
  onApplyModule: (module: ModuleId, enabled: boolean) => void;
  onApplyUpdateRepo: (repo: string) => void;
  onAddMarker: (name: string, color: string) => MarkerMutationResult;
  onUpdateMarker: (id: string, name: string, color: string) => MarkerMutationResult;
  onRemoveMarker: (id: string) => void;
  onExportData: () => Promise<string | null>;
  onImportData: () => Promise<ImportResult | null>;
  onRestoreData: () => Promise<RestoreResult | null>;
  onLoadDiagnostics: () => Promise<StorageDiagnostics | null>;
  onOpenDataFolder: () => Promise<string>;
  onConfirmAction: (title: string, message: string) => Promise<boolean>;
};

export function SettingsScreen({
  settings,
  side,
  horizontal,
  customHeight,
  customWidth,
  customThickness,
  theme,
  initialTab,
  markers,
  updates,
  onBack,
  onClose,
  onApplySettings,
  onApplyHeight,
  onApplyThickness,
  onApplyWidth,
  onApplyOpacity,
  onApplyTheme,
  onApplyShortcut,
  onToggleAutostart,
  onApplyModule,
  onApplyUpdateRepo,
  onAddMarker,
  onUpdateMarker,
  onRemoveMarker,
  onExportData,
  onImportData,
  onRestoreData,
  onLoadDiagnostics,
  onOpenDataFolder,
  onConfirmAction,
}: SettingsScreenProps) {
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(initialTab);
  const [newMarkerName, setNewMarkerName] = useState("");
  const [newMarkerColor, setNewMarkerColor] = useState("#b45a4f");
  const [editingMarker, setEditingMarker] = useState<string | null>(null);
  const [editMarkerName, setEditMarkerName] = useState("");
  const [editMarkerColor, setEditMarkerColor] = useState("#b45a4f");
  const [markerError, setMarkerError] = useState<string | null>(null);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMessage, setDataMessage] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<StorageDiagnostics | null>(null);
  const [diagnosticsBusy, setDiagnosticsBusy] = useState(false);
  const [repoDraft, setRepoDraft] = useState(settings?.update_repo ?? "");

  useEffect(() => {
    setRepoDraft(settings?.update_repo ?? "");
  }, [settings?.update_repo]);

  useEffect(() => {
    setSettingsTab(initialTab);
  }, [initialTab]);

  const followCursor = settings?.monitor === "cursor";
  const updateMode = settings?.update_mode ?? "release";
  const normalizedRepo = normalizeRepo(repoDraft);
  const repoDraftInvalid = repoDraft.trim() !== "" && normalizedRepo === null;
  const updateBusy =
    updates.phase === "checking" ||
    updates.phase === "downloading" ||
    updates.phase === "installing" ||
    updates.phase === "rebuilding";
  const updateDisabled = updateBusy || (updateMode === "release" && !settings?.update_repo);
  const editNameTaken =
    editingMarker !== null && isMarkerNameTaken(markers, editMarkerName, editingMarker);

  const cancelEditMarker = useCallback(() => {
    setEditingMarker(null);
    setEditMarkerName("");
    setMarkerError(null);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (editingMarker) {
        cancelEditMarker();
        return;
      }
      onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editingMarker, onBack, cancelEditMarker]);

  const beginEditMarker = (marker: Marker) => {
    setEditingMarker(marker.id);
    setEditMarkerName(marker.name);
    setEditMarkerColor(marker.color);
    setMarkerError(null);
  };

  const handleAddMarker = () => {
    if (!newMarkerName.trim()) return;
    const result = onAddMarker(newMarkerName, newMarkerColor);
    if (result.ok) {
      setNewMarkerName("");
      setMarkerError(null);
    } else {
      setMarkerError(result.error);
    }
  };

  const handleSaveMarker = () => {
    if (!editingMarker || !editMarkerName.trim() || editNameTaken) return;
    const result = onUpdateMarker(editingMarker, editMarkerName, editMarkerColor);
    if (result.ok) {
      setEditingMarker(null);
      setEditMarkerName("");
      setMarkerError(null);
    } else {
      setMarkerError(result.error);
    }
  };

  const handleRemoveMarker = (id: string) => {
    onRemoveMarker(id);
    if (editingMarker === id) cancelEditMarker();
  };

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

  const handleSaveRepo = () => {
    if (!normalizedRepo) return;
    onApplyUpdateRepo(normalizedRepo);
    setRepoDraft(normalizedRepo);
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
      <header className="topbar">
        <div className="brand">
          <button className="icon-button back" type="button" title="Voltar" onClick={onBack}>
            <ChevronLeftIcon />
          </button>
          <div>
            <h1>Ajustes</h1>
            <p>
              {settingsTab === "notes"
                ? "Marcadores das notas"
                : settingsTab === "modules"
                  ? "Ativar e desativar módulos"
                  : "Posição e monitor"}
            </p>
          </div>
        </div>
        <div className="topbar-actions">
          <button
            className="icon-button collapse"
            type="button"
            title="Recolher (Esc)"
            onClick={onClose}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </header>

      <nav className="tabs settings-tabs" aria-label="Seções de ajustes">
        <button
          className="tab"
          type="button"
          data-active={settingsTab === "general"}
          aria-current={settingsTab === "general" ? "page" : undefined}
          onClick={() => setSettingsTab("general")}
        >
          Geral
        </button>
        <button
          className="tab"
          type="button"
          data-active={settingsTab === "notes"}
          aria-current={settingsTab === "notes" ? "page" : undefined}
          onClick={() => setSettingsTab("notes")}
        >
          Notas
        </button>
        <button
          className="tab"
          type="button"
          data-active={settingsTab === "modules"}
          aria-current={settingsTab === "modules" ? "page" : undefined}
          onClick={() => setSettingsTab("modules")}
        >
          Módulos
        </button>
      </nav>

      <div className="settings" data-tab={settingsTab} key={settingsTab}>
        <div className="settings-group" data-group="general">
          <h2>Posição</h2>
          <div className="segmented">
            <button
              type="button"
              data-active={side === "top"}
              onClick={() => onApplySettings("top", settings?.monitor ?? "primary")}
            >
              Topo
            </button>
            <button
              type="button"
              data-active={side === "bottom"}
              onClick={() => onApplySettings("bottom", settings?.monitor ?? "primary")}
            >
              Base
            </button>
            <button
              type="button"
              data-active={side === "left"}
              onClick={() => onApplySettings("left", settings?.monitor ?? "primary")}
            >
              Esquerda
            </button>
            <button
              type="button"
              data-active={side === "right"}
              onClick={() => onApplySettings("right", settings?.monitor ?? "primary")}
            >
              Direita
            </button>
          </div>

          <h2>Monitor</h2>
          <div className="monitors">
            {settings?.monitors.map((monitor) => {
              const active = !followCursor && settings.active_index === monitor.index;
              return (
                <button
                  key={monitor.index}
                  type="button"
                  className="monitor"
                  data-active={active}
                  onClick={() => onApplySettings(side, monitor.index)}
                >
                  <span className="monitor-radio" data-on={active} />
                  <span className="monitor-main">
                    <span className="monitor-label">{monitor.label}</span>
                    <span className="monitor-size">
                      {monitor.width} × {monitor.height}
                    </span>
                  </span>
                  {monitor.primary && <span className="badge">principal</span>}
                </button>
              );
            })}
            <button
              type="button"
              className="monitor"
              data-active={followCursor}
              onClick={() => onApplySettings(side, "cursor")}
            >
              <span className="monitor-radio" data-on={followCursor} />
              <span className="monitor-main">
                <span className="monitor-label">Seguir o cursor</span>
                <span className="monitor-size">o painel acompanha o monitor em uso</span>
              </span>
            </button>
          </div>

          {horizontal && (
            <>
              <h2>Largura</h2>
              <div className="segmented">
                <button
                  type="button"
                  data-active={customWidth === null}
                  onClick={() => onApplyWidth(null)}
                >
                  Tela inteira
                </button>
                <button
                  type="button"
                  data-active={customWidth !== null}
                  onClick={() =>
                    onApplyWidth(
                      customWidth ??
                        Math.round((settings?.length ?? settings?.available_width ?? 1920) * 0.62),
                    )
                  }
                >
                  Personalizada
                </button>
              </div>
              {customWidth !== null ? (
                <p className="note">
                  <strong>{Math.round(customWidth)} px</strong> de largura — arraste as laterais
                  para redimensionar e a alça no meio do topo para mover.
                </p>
              ) : (
                <p className="note">
                  Escolha <strong>Personalizada</strong> para mover e mudar a largura.
                </p>
              )}

              <h2>Espessura</h2>
              <div className="segmented">
                <button
                  type="button"
                  data-active={customHeight === null}
                  onClick={() => onApplyHeight(null)}
                >
                  Padrão
                </button>
                <button
                  type="button"
                  data-active={customHeight !== null}
                  onClick={() =>
                    onApplyHeight(customHeight ?? Math.round(settings?.thickness ?? 380))
                  }
                >
                  Personalizada
                </button>
              </div>
              {customHeight !== null && (
                <p className="note">
                  <strong>{Math.round(customHeight)} px</strong> de espessura — arraste a alça na
                  borda interna do painel.
                </p>
              )}
            </>
          )}

          {!horizontal && (
            <>
              <h2>Largura do painel</h2>
              <div className="segmented">
                <button
                  type="button"
                  data-active={customThickness === null}
                  onClick={() => onApplyThickness(null)}
                >
                  Padrão
                </button>
                <button
                  type="button"
                  data-active={customThickness !== null}
                  onClick={() =>
                    onApplyThickness(customThickness ?? Math.round(settings?.thickness ?? 380))
                  }
                >
                  Personalizada
                </button>
              </div>
              {customThickness !== null && (
                <p className="note">
                  <strong>{Math.round(customThickness)} px</strong> de largura — arraste a alça na
                  borda interna do painel.
                </p>
              )}

              <h2>Altura</h2>
              <div className="segmented">
                <button
                  type="button"
                  data-active={customHeight === null}
                  onClick={() => onApplyHeight(null)}
                >
                  Tela inteira
                </button>
                <button
                  type="button"
                  data-active={customHeight !== null}
                  onClick={() =>
                    onApplyHeight(
                      customHeight ?? Math.round((settings?.available_height ?? 1080) * 0.72),
                    )
                  }
                >
                  Personalizada
                </button>
              </div>
              {customHeight !== null && (
                <p className="note">
                  <strong>{Math.round(customHeight)} px</strong> de altura — arraste as alças no
                  topo ou na base do painel.
                </p>
              )}
            </>
          )}

          <h2>Tema</h2>
          <div className="monitors">
            {THEMES.map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="monitor"
                  data-active={active}
                  onClick={() => onApplyTheme(item.id)}
                >
                  <span className="monitor-radio" data-on={active} />
                  <span className="monitor-main">
                    <span className="monitor-label">{item.label}</span>
                    <span className="monitor-size">{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="settings-group" data-group="notes">
          <h2>Marcadores</h2>
          <div className="marker-manager">
            {markers.length === 0 ? (
              <p className="note">Nenhum marcador ainda. Crie um abaixo para organizar as notas.</p>
            ) : (
              <div className="marker-list">
                {markers.map((marker) =>
                  editingMarker === marker.id ? (
                    <div className="marker-item" key={marker.id} data-editing="true">
                      <input
                        className="marker-input marker-edit-input"
                        value={editMarkerName}
                        onChange={(event) => setEditMarkerName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            handleSaveMarker();
                          }
                          if (event.key === "Escape") {
                            event.preventDefault();
                            event.stopPropagation();
                            cancelEditMarker();
                          }
                        }}
                        maxLength={40}
                        spellCheck={false}
                        // biome-ignore lint/a11y/noAutofocus: foco intencional ao entrar no modo de edição
                        autoFocus
                        aria-label={`Editar nome do marcador ${marker.name}`}
                      />
                      <input
                        className="marker-color"
                        type="color"
                        value={editMarkerColor}
                        onChange={(event) => setEditMarkerColor(event.target.value)}
                        title="Cor do marcador"
                        aria-label="Cor do marcador"
                      />
                      <button
                        className="marker-save"
                        type="button"
                        title={
                          editNameTaken
                            ? "Já existe um marcador com esse nome"
                            : "Salvar alterações"
                        }
                        aria-label="Salvar alterações"
                        disabled={!editMarkerName.trim() || editNameTaken}
                        onClick={handleSaveMarker}
                      >
                        <CheckIcon size={13} />
                      </button>
                      <button
                        className="marker-cancel"
                        type="button"
                        title="Cancelar edição"
                        aria-label="Cancelar edição"
                        onClick={cancelEditMarker}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="marker-item" key={marker.id}>
                      <span className="marker-swatch" style={{ background: marker.color }} />
                      <span className="marker-item-name">{marker.name}</span>
                      <button
                        className="marker-edit"
                        type="button"
                        title="Editar marcador"
                        aria-label={`Editar marcador ${marker.name}`}
                        onClick={() => beginEditMarker(marker)}
                      >
                        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                          <path
                            d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M13.5 6.5l4 4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </button>
                      <button
                        className="marker-delete"
                        type="button"
                        title="Excluir marcador"
                        aria-label={`Excluir marcador ${marker.name}`}
                        onClick={() => handleRemoveMarker(marker.id)}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>
                  ),
                )}
              </div>
            )}
            <div className="marker-form">
              <input
                className="marker-input"
                value={newMarkerName}
                onChange={(event) => setNewMarkerName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleAddMarker();
                  }
                }}
                placeholder="Nome do marcador"
                maxLength={40}
                spellCheck={false}
              />
              <input
                className="marker-color"
                type="color"
                value={newMarkerColor}
                onChange={(event) => setNewMarkerColor(event.target.value)}
                title="Cor do marcador"
                aria-label="Cor do marcador"
              />
              <button
                className="marker-add-button"
                type="button"
                disabled={!newMarkerName.trim()}
                onClick={handleAddMarker}
              >
                Adicionar
              </button>
            </div>
            {markerError && (
              <p className="marker-error" role="alert">
                {markerError}
              </p>
            )}
          </div>

          <p className="note">
            Os marcadores são exclusivos do módulo de notas e aparecem como chips nas notas.
          </p>
        </div>

        <div className="settings-group" data-group="general">
          <h2>Aparência</h2>
          <div className="range-row">
            <label htmlFor="panel-opacity">Opacidade do painel</label>
            <span className="range-value">{Math.round((settings?.opacity ?? 0.94) * 100)}%</span>
          </div>
          <input
            id="panel-opacity"
            className="range"
            type="range"
            min={40}
            max={100}
            step={1}
            value={Math.round((settings?.opacity ?? 0.94) * 100)}
            onChange={(event) => onApplyOpacity(Number(event.target.value) / 100, false)}
            onPointerUp={(event) => onApplyOpacity(Number(event.currentTarget.value) / 100, true)}
            onKeyUp={(event) => onApplyOpacity(Number(event.currentTarget.value) / 100, true)}
            onBlur={(event) => onApplyOpacity(Number(event.currentTarget.value) / 100, true)}
          />

          <h2>Sistema</h2>
          <button
            type="button"
            className="toggle-row"
            onClick={() => {
              if (!settings) return;
              onToggleAutostart(!settings.autostart);
            }}
          >
            <span className="monitor-main">
              <span className="monitor-label">Iniciar com o Windows</span>
              <span className="monitor-size">abre automaticamente ao entrar no Windows</span>
            </span>
            <span className="switch" data-on={settings?.autostart ?? false} />
          </button>

          <h2>Atalho global</h2>
          <label className="setting-select">
            <span className="setting-select-label">Abrir e fechar o painel</span>
            <select
              className="marker-input"
              value={settings?.shortcut ?? "ctrl_space"}
              onChange={(event) => onApplyShortcut(event.target.value as ShortcutChoice)}
            >
              <option value="ctrl_space">Ctrl + Espaço</option>
              <option value="ctrl_shift_space">Ctrl + Shift + Espaço</option>
              <option value="ctrl_alt_space">Ctrl + Alt + Espaço</option>
              <option value="disabled">Desativado</option>
            </select>
          </label>
          <p className="note">
            Se outro programa já usa o atalho, escolha outra combinação. O painel continua abrindo
            ao encostar o mouse na borda.
          </p>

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
              value={updates.progress.downloaded}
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

          <h2>Dados</h2>
          <div className="segmented">
            <button type="button" disabled={dataBusy} onClick={handleExportData}>
              Exportar backup
            </button>
            <button type="button" disabled={dataBusy} onClick={handleImportData}>
              Importar backup
            </button>
          </div>
          <p className="note">
            O backup é um arquivo JSON com todas as notas e marcadores. A importação cria um backup
            do banco atual e substitui os dados somente após validar o arquivo.
          </p>

          <h2>Recuperação</h2>
          <div className="data-actions">
            <button
              type="button"
              className="ghost-button"
              disabled={diagnosticsBusy}
              onClick={handleDiagnostics}
            >
              {diagnosticsBusy ? "Diagnosticando..." : "Diagnosticar dados"}
            </button>
            <button type="button" className="ghost-button" onClick={handleOpenDataFolder}>
              Abrir pasta de dados
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={dataBusy}
              onClick={handleRestoreData}
            >
              Restaurar backup anterior
            </button>
          </div>
          <p className="note">
            Use a recuperação se o banco não abrir ou se os dados parecerem incompletos. A
            restauração usa o backup SQLite válido mais recente da pasta de dados.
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
            As mudanças são aplicadas na hora e salvas no <code>config.json</code>.
          </p>
        </div>

        <div className="settings-group" data-group="modules">
          <h2>Módulos ativos</h2>
          <p className="note">
            Ative apenas os módulos que você usa. Desativar um módulo não apaga os dados; eles
            continuam salvos e voltam ao reativar.
          </p>

          {MODULE_DEFINITIONS.map((module) => {
            const enabled = settings?.modules?.[module.id] ?? true;
            return (
              <button
                key={module.id}
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={enabled}
                onClick={() => onApplyModule(module.id, !enabled)}
              >
                <span className="monitor-main">
                  <span className="monitor-label">{module.name}</span>
                  <span className="monitor-size">{module.description}</span>
                </span>
                <span className="switch" data-on={enabled} />
              </button>
            );
          })}

          <h2>Próximos módulos</h2>
          {PLANNED_MODULES.map((module) => (
            <div key={module.id} className="module-planned">
              <span className="monitor-main">
                <span className="monitor-label">
                  {module.name}
                  <span className="module-badge">planejado</span>
                </span>
                <span className="monitor-size">{module.description}</span>
              </span>
            </div>
          ))}
          <p className="note">
            Novos módulos serão registrados aqui e poderão ser ligados sem reinstalar o app.
          </p>
        </div>
      </div>
    </>
  );
}
