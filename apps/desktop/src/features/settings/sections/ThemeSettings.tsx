import { OptionCard } from "../../../shared/ui/primitives/OptionCard";
import type { Theme } from "../settings.types";

const THEMES: { id: Theme; label: string; hint: string }[] = [
  { id: "editorial", label: "Editorial", hint: "mono, réguas de 1px" },
  { id: "glass", label: "Vidro escuro", hint: "cartões de vidro arredondados" },
];

type ThemeSettingsProps = {
  theme: Theme;
  onApplyTheme: (theme: Theme) => void;
};

/** Aba **Geral**: escolha do tema visual. */
export function ThemeSettings({ theme, onApplyTheme }: ThemeSettingsProps) {
  return (
    <>
      <h2>Tema</h2>
      <div className="monitors">
        {THEMES.map((item) => (
          <OptionCard
            key={item.id}
            label={item.label}
            hint={item.hint}
            active={theme === item.id}
            onClick={() => onApplyTheme(item.id)}
          />
        ))}
      </div>
    </>
  );
}
