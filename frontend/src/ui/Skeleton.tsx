export interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  /** Render as a quest-card-shaped placeholder instead of a bar. */
  card?: boolean;
  className?: string;
}

export function Skeleton({ width = "100%", height = 16, card = false, className }: SkeletonProps) {
  if (card) {
    return <div className={["skeleton skeleton-card", className].filter(Boolean).join(" ")} aria-hidden="true" />;
  }
  return <div className={["skeleton", className].filter(Boolean).join(" ")} style={{ width, height }} aria-hidden="true" />;
}
