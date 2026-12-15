type SwitchRowProps = {
  label: string;
  hint: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
};

/**
 * Linha inteira clicável com um switch. O estado fica em `aria-checked`, então
 * leitores de tela anunciam "ativado/desativado" sem texto extra.
 */
export function SwitchRow({ label, hint, checked, onToggle }: SwitchRowProps) {
  return (
    <button
      type="button"
      className="toggle-row"
      role="switch"
      aria-checked={checked}
      onClick={() => onToggle(!checked)}
    >
      <span className="monitor-main">
        <span className="monitor-label">{label}</span>
        <span className="monitor-size">{hint}</span>
      </span>
      <span className="switch" data-on={checked} />
    </button>
  );
}
