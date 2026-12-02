import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

/** Neo-brutalist panel: thick ink border, hard offset shadow. */
export function Card({ className, children, ...rest }: CardProps) {
  return (
    <div {...rest} className={["panel", className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
