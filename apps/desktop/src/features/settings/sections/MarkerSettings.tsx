import { useCallback, useEffect, useState } from "react";
import { CheckIcon, CloseIcon, PencilIcon } from "../../../shared/ui/icons";
import { SwitchRow } from "../../../shared/ui/primitives/SwitchRow";
import { isMarkerNameTaken } from "../../markers/markers.schema";
import type { Marker } from "../../markers/markers.types";
import type { NotesPrefs } from "../../notes/notes.prefs";
import type { MarkerMutationResult } from "../../notes/useNotesData";

const DEFAULT_MARKER_COLOR = "#b45a4f";

type MarkerSettingsProps = {
  markers: Marker[];
  onAddMarker: (name: string, color: string) => MarkerMutationResult;
  onUpdateMarker: (id: string, name: string, color: string) => MarkerMutationResult;
  onRemoveMarker: (id: string) => void;
  prefs?: NotesPrefs;
  onUpdatePrefs?: (patch: Partial<NotesPrefs>) => void;
};

/**
 * Aba **Notas**: criação, edição e remoção de marcadores + comportamento.
 */
export function MarkerSettings({
  markers,
  onAddMarker,
  onUpdateMarker,
  onRemoveMarker,
  prefs,
  onUpdatePrefs,
}: MarkerSettingsProps) {
  const [newMarkerName, setNewMarkerName] = useState("");
  const [newMarkerColor, setNewMarkerColor] = useState(DEFAULT_MARKER_COLOR);
  const [editingMarker, setEditingMarker] = useState<string | null>(null);
  const [editMarkerName, setEditMarkerName] = useState("");
  const [editMarkerColor, setEditMarkerColor] = useState(DEFAULT_MARKER_COLOR);
  const [markerError, setMarkerError] = useState<string | null>(null);

  const editNameTaken =
    editingMarker !== null && isMarkerNameTaken(markers, editMarkerName, editingMarker);

  const cancelEditMarker = useCallback(() => {
    setEditingMarker(null);
    setEditMarkerName("");
    setMarkerError(null);
  }, []);

  // Esc cancela a edição sem sair dos Ajustes. O listener roda na fase de
  // captura para chegar antes do Esc da tela, que volta para as notas.
  useEffect(() => {
    if (!editingMarker) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelEditMarker();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [editingMarker, cancelEditMarker]);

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

  const countLabel = markers.length === 1 ? "1 ativo" : `${markers.length} ativos`;

  return (
    <>
      <div className="section-head">
        <h2>Marcadores</h2>
        <span className="section-count">{countLabel}</span>
      </div>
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
                      editNameTaken ? "Já existe um marcador com esse nome" : "Salvar alterações"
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
                    <PencilIcon />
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
            aria-label="Nome do marcador"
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

      {prefs && onUpdatePrefs && (
        <div className="behavior-section">
          <h2>Comportamento</h2>
          <SwitchRow
            label="Confirmar antes de excluir"
            hint="exige segundo clique para excluir em massa"
            checked={prefs.confirmBeforeDelete}
            onToggle={(checked) => onUpdatePrefs({ confirmBeforeDelete: checked })}
          />
          <SwitchRow
            label="Mostrar barra de progresso"
            hint="exibe o progresso de tarefas abaixo das abas"
            checked={prefs.showProgressBar}
            onToggle={(checked) => onUpdatePrefs({ showProgressBar: checked })}
          />
        </div>
      )}
    </>
  );
}
