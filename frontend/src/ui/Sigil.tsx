import { sigilCells } from "./sigilCells";

export interface SigilProps {
  address: string;
  /** Rendered width/height in px. */
  size?: number;
  className?: string;
}

/** Deterministic pixel avatar for an address. Pure SVG, no data fetching. */
export function Sigil({ address, size = 40, className }: SigilProps) {
  const { cells, color } = sigilCells(address);
  return (
    <svg
      className={["sigil", className].filter(Boolean).join(" ")}
      width={size}
      height={size}
      viewBox="0 0 5 5"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Player sigil"
    >
      <rect x="0" y="0" width="5" height="5" className="sigil-bg" />
      {cells.flatMap((row, r) =>
        row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill={color} /> : null)),
      )}
    </svg>
  );
}
