import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronRightIcon,
  GearIcon,
  RefreshIcon,
} from "../../shared/ui/icons";
import { ModuleTabs } from "../modules/ModuleTabs";
import type { ModuleId, ModuleSettings } from "../modules/modules.types";
import type { SettingsTab } from "../settings/settings.types";
import {
  formatEndsAt,
  type GiveawayFilter,
  type GiveawayStoreFilter,
  kindLabel,
  STORE_FILTERS,
  storeLabel,
  visibleGiveaways,
} from "./giveaways.logic";
import type { Giveaway } from "./giveaways.types";
import type { GiveawaysController } from "./useGiveaways";

const FILTERS: { id: GiveawayFilter; label: string }[] = [
  { id: "available", label: "Disponíveis" },
  { id: "claimed", label: "Resgatados" },
  { id: "all", label: "Todas" },
];

type GiveawaysScreenProps = {
  active: boolean;
  modules: ModuleSettings | undefined;
  badges?: Partial<Record<ModuleId, number>>;
  giveaways: GiveawaysController;
  onSelectModule: (module: ModuleId) => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onClose: () => void;
};

export function GiveawaysScreen({
  active,
  modules,
  badges,
  giveaways,
  onSelectModule,
  onOpenSettings,
  onClose,
}: GiveawaysScreenProps) {
  const [filter, setFilter] = useState<GiveawayFilter>("available");
  const [store, setStore] = useState<GiveawayStoreFilter>("all");

  useEffect(() => {
    if (active && giveaways.items.length > 0) giveaways.markSeen();
  }, [active, giveaways.items.length, giveaways.markSeen]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);

  const storeItems = useMemo(
    () => visibleGiveaways(giveaways.items, giveaways.claimed, "all", store),
    [giveaways.items, giveaways.claimed, store],
  );
  const available = useMemo(
    () => visibleGiveaways(giveaways.items, giveaways.claimed, "available", store).length,
    [giveaways.items, giveaways.claimed, store],
  );
  const items = useMemo(
    () => visibleGiveaways(giveaways.items, giveaways.claimed, filter, store),
    [giveaways.items, giveaways.claimed, filter, store],
  );
  const loading = giveaways.phase === "loading";
  const initialLoading = loading && giveaways.items.length === 0;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <div>
            <h1>
              InformDock<span className="tm">™</span>
            </h1>
            <p>Ofertas grátis para resgatar</p>
          </div>
        </div>
        <div className="topbar-actions">
          <button
            className="icon-button"
            type="button"
            title="Ajustes"
            onClick={() => onOpenSettings()}
          >
            <GearIcon />
          </button>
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

      <ModuleTabs
        modules={modules}
        active="giveaways"
        badges={badges}
        onSelect={onSelectModule}
        onOpenSettings={onOpenSettings}
      />

      <nav className="filters giveaway-filters" aria-label="Filtro de ofertas">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="chip"
            data-active={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
        <select
          className="giveaway-store-filter"
          aria-label="Filtrar por loja"
          value={store}
          onChange={(event) => setStore(event.target.value as GiveawayStoreFilter)}
        >
          {STORE_FILTERS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <span className="stats">
          {available} de {storeItems.length}
        </span>
        <button
          className="filter-toggle"
          type="button"
          title="Atualizar ofertas"
          aria-label="Atualizar ofertas"
          aria-busy={loading}
          disabled={loading}
          onClick={giveaways.refresh}
        >
          <RefreshIcon />
        </button>
      </nav>

      {initialLoading && (
        <div className="empty">
          <span className="empty-ring" />
          <p>Buscando ofertas…</p>
          <span>Steam, Epic, GOG, Ubisoft e itch.io</span>
        </div>
      )}

      {!initialLoading && giveaways.phase === "error" && giveaways.items.length === 0 && (
        <div className="empty">
          <span className="empty-ring" />
          <p>Não foi possível buscar as ofertas</p>
          <span>{giveaways.error}</span>
          <button
            className="ghost-button module-empty-action"
            type="button"
            onClick={giveaways.refresh}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {!initialLoading && items.length === 0 && giveaways.phase !== "error" && (
        <div className="empty">
          <span className="empty-ring" />
          <p>
            {filter === "claimed"
              ? "Nenhuma oferta resgatada"
              : store === "all"
                ? "Nenhuma oferta disponível agora"
                : `Nenhuma oferta da ${storeLabel(store)} agora`}
          </p>
          <span>
            {filter === "claimed"
              ? "Marque uma oferta como resgatada para vê-la aqui."
              : "Atualize para consultar as lojas de novo."}
          </span>
        </div>
      )}

      {items.length > 0 && (
        <ul className="list giveaway-list">
          {items.map((item) => (
            <GiveawayRow
              key={item.id}
              item={item}
              claimed={giveaways.claimed.has(item.id)}
              onToggleClaimed={giveaways.toggleClaimed}
              onOpenLink={giveaways.openLink}
            />
          ))}
        </ul>
      )}

      {(giveaways.warnings.length > 0 ||
        (giveaways.phase === "error" && giveaways.items.length > 0)) && (
        <p className="note giveaway-note" aria-live="polite">
          {giveaways.error && giveaways.items.length > 0
            ? `${giveaways.error} Mostrando as ofertas carregadas anteriormente.`
            : giveaways.warnings.join(" ")}
        </p>
      )}
    </>
  );
}

type GiveawayRowProps = {
  item: Giveaway;
  claimed: boolean;
  onToggleClaimed: (id: string) => void;
  onOpenLink: (url: string) => void;
};

function GiveawayRow({ item, claimed, onToggleClaimed, onOpenLink }: GiveawayRowProps) {
  const endsAt = formatEndsAt(item.ends_at);
  return (
    <li className="giveaway" data-claimed={claimed}>
      <label className="giveaway-check" data-checked={claimed}>
        <input
          type="checkbox"
          checked={claimed}
          aria-label={
            claimed
              ? `Desmarcar ${item.title} como resgatado`
              : `Marcar ${item.title} como resgatado`
          }
          onChange={() => onToggleClaimed(item.id)}
        />
        {claimed && <CheckIcon size={11} />}
      </label>

      <div className="giveaway-main">
        <div className="giveaway-head">
          <span className="giveaway-title">{item.title}</span>
          <span className="giveaway-store">{storeLabel(item.store)}</span>
        </div>
        <p className="giveaway-meta">
          <span>{kindLabel(item.kind)}</span>
          {item.worth && item.worth !== "N/A" && <span>{item.worth}</span>}
          <span data-urgent={endsAt === "expira hoje" || endsAt === "expira amanhã"}>{endsAt}</span>
        </p>
        <button
          className="giveaway-link"
          type="button"
          title="Abrir a página de resgate no navegador"
          onClick={() => onOpenLink(item.url)}
        >
          Resgatar
          <ArrowUpRightIcon />
        </button>
      </div>
    </li>
  );
}
