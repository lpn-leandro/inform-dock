type SegmentedOption<T extends string | number> = {
  id: T;
  label: string;
  disabled?: boolean;
};

type SegmentedControlProps<T extends string | number> = {
  /** Nome acessível do grupo de opções. */
  label: string;
  /** Opção ativa; `null` quando nenhuma está selecionada. */
  value: T | null;
  options: readonly SegmentedOption<T>[];
  onSelect: (id: T) => void;
};

/**
 * Escolha exclusiva entre poucas opções, no formato de botões colados. Usa as
 * mesmas classes (`segmented`) dos temas, então herda o visual sem CSS novo.
 */
export function SegmentedControl<T extends string | number>({
  label,
  value,
  options,
  onSelect,
}: SegmentedControlProps<T>) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: fieldset adicionaria margem e min-width padrão e quebraria o grid de 2 colunas; o grupo não é um campo de formulário
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          data-active={value === option.id}
          aria-pressed={value === option.id}
          disabled={option.disabled}
          onClick={() => onSelect(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
