import type { ReactNode } from "react";

type IconButtonProps = {
  /** Nome acessível; também vira o tooltip quando `title` não é informado. */
  label: string;
  children: ReactNode;
  onClick: () => void;
  title?: string;
  disabled?: boolean;
  className?: string;
};

/** Botão quadrado só com ícone, usado no topo das telas e nos cabeçalhos. */
export function IconButton({
  label,
  children,
  onClick,
  title,
  disabled,
  className,
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={className ? `icon-button ${className}` : "icon-button"}
      title={title ?? label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
