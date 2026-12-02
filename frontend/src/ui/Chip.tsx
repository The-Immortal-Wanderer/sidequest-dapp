import type { ButtonHTMLAttributes } from "react";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

/** Toggle chip (filters, category picker). */
export function Chip({ active = false, className, type = "button", ...rest }: ChipProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-pressed={active}
      className={["chip", active && "chip-active", className].filter(Boolean).join(" ")}
    />
  );
}
