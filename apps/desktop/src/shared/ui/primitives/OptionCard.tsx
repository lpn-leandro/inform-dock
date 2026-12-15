type OptionCardProps = {
  label: string;
  hint: string;
  active: boolean;
  badge?: string;
  onClick: () => void;
};

/**
 * Cartão de escolha com radio, título e descrição. É o mesmo visual usado para
 * monitores, temas e "seguir o cursor".
 */
export function OptionCard({ label, hint, active, badge, onClick }: OptionCardProps) {
  return (
    <button
      type="button"
      className="monitor"
      data-active={active}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="monitor-radio" data-on={active} />
      <span className="monitor-main">
        <span className="monitor-label">{label}</span>
        <span className="monitor-size">{hint}</span>
      </span>
      {badge && <span className="badge">{badge}</span>}
    </button>
  );
}
