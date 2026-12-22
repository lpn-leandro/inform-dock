import type { Theme } from "../settings.types";

const THEMES: { id: Theme; label: string; hint: string }[] = [
  { id: "editorial", label: "Editorial", hint: "mono, réguas de 1px" },
  { id: "glass", label: "Vidro escuro", hint: "alto contraste" },
];

type ThemeSettingsProps = {
  theme: Theme;
  onApplyTheme: (theme: Theme) => void;
};

/** Aba **Geral**: escolha do tema visual em grade 2 colunas. */
export function ThemeSettings({ theme, onApplyTheme }: ThemeSettingsProps) {
  return (
    <>
      <h2>Tema</h2>
      <div className="theme-grid">
        {THEMES.map((item) => {
          const active = theme === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className="theme-card"
              data-active={active}
              aria-pressed={active}
              onClick={() => onApplyTheme(item.id)}
            >
              <span className="theme-card-label">{item.label}</span>
              <span className="theme-card-hint">{item.hint}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
