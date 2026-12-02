import type { LeaderRow } from "../lib/types";
import { Address } from "./Address";
import { EthAmount } from "./EthAmount";

export interface PodiumProps {
  /** Leaderboard rows; the first three are shown as a 2 · 1 · 3 podium. */
  rows: LeaderRow[];
  by?: "xp" | "earned";
}

export function Podium({ rows, by = "xp" }: PodiumProps) {
  const top = rows.slice(0, 3);
  // Visual order: second, first, third.
  const order = [top[1], top[0], top[2]].filter((r): r is LeaderRow => r !== undefined);
  return (
    <div className="podium" aria-label="Top three players">
      {order.map((row) => (
        <div key={row.address} className={`podium-step place-${row.rank}`}>
          <div className="podium-rank">{row.rank}</div>
          <Address address={row.address} sigilSize={32} />
          <div className="podium-value">
            {by === "earned" ? <EthAmount wei={row.earnedWei} /> : <span className="pixel">{row.xp} XP</span>}
          </div>
          <div className="podium-title">{row.rankTitle}</div>
        </div>
      ))}
    </div>
  );
}
