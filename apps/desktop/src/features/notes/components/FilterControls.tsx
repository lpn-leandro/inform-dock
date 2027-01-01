import type { Marker } from "../../markers/markers.types";
import type { MarkerFilter, Sort } from "../notes.types";

type FilterControlsProps = {
  markerFilter: MarkerFilter;
  markers: Marker[];
  activeMarkerFilter?: Marker;
  sort: Sort;
  onMarkerFilterChange: (value: MarkerFilter) => void;
  onSortChange: (value: Sort) => void;
};

const SORTS: { id: Sort; label: string }[] = [
  { id: "open-first", label: "Abertas primeiro" },
  { id: "manual", label: "Ordem manual" },
  { id: "recent", label: "Mais recentes" },
  { id: "oldest", label: "Mais antigas" },
  { id: "alpha", label: "A–Z" },
];

export function FilterControls({
  markerFilter,
  markers,
  activeMarkerFilter,
  sort,
  onMarkerFilterChange,
  onSortChange,
}: FilterControlsProps) {
  return (
    <div className="filter-bar" id="task-filters">
      <div className="filter-select">
        {activeMarkerFilter && (
          <span className="filter-dot" style={{ background: activeMarkerFilter.color }} />
        )}
        <select
          value={markerFilter}
          onChange={(event) => onMarkerFilterChange(event.target.value as MarkerFilter)}
          aria-label="Filtrar por marcador"
        >
          <option value="all">Todos os marcadores</option>
          <option value="none">Sem marcador</option>
          {markers.map((marker) => (
            <option key={marker.id} value={marker.id}>
              {marker.name}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-select">
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as Sort)}
          aria-label="Ordenar notas"
        >
          {SORTS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
