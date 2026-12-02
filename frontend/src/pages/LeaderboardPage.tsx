import { useState } from "react";
import { Link } from "react-router";
import { useLeaderboard } from "../hooks/queries";
import { shortAddr } from "../lib/format";
import { Chip } from "../ui/Chip";
import { EmptyState } from "../ui/EmptyState";
import { EthAmount } from "../ui/EthAmount";
import { Podium } from "../ui/Podium";
import { Sigil } from "../ui/Sigil";
import { Skeleton } from "../ui/Skeleton";

type By = "xp" | "earned";

export function LeaderboardPage() {
  const [by, setBy] = useState<By>("xp");
  const q = useLeaderboard(by);
  const rows = q.data ?? [];

  return (
    <section>
      <h1>HALL OF FAME</h1>
      <div className="row" role="group" aria-label="Rank by">
        <Chip active={by === "xp"} onClick={() => setBy("xp")}>
          XP
        </Chip>
        <Chip active={by === "earned"} onClick={() => setBy("earned")}>
          Loot earned
        </Chip>
      </div>

      {q.isError && (
        <p className="error banner" role="alert">
          Could not load the leaderboard: {q.error instanceof Error ? q.error.message : "unknown error"}
        </p>
      )}

      {q.isPending && !q.isError && <Skeleton height={220} />}

      {!q.isPending && !q.isError && rows.length === 0 && (
        <EmptyState title="No players yet">Complete a quest and your name lands here.</EmptyState>
      )}

      {rows.length > 0 && (
        <>
          <Podium rows={rows} by={by} />
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Level</th>
                <th>XP</th>
                <th>Completed</th>
                <th>Earned</th>
                <th>Badges</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.address}>
                  <td>{row.rank}</td>
                  <td>
                    <Link to={`/players/${row.address}`} className="addr">
                      <Sigil address={row.address} size={24} />
                      <span className="addr-text">{shortAddr(row.address)}</span>
                    </Link>
                  </td>
                  <td>
                    LV {row.level} · {row.rankTitle}
                  </td>
                  <td className="pixel">{row.xp}</td>
                  <td>{row.completed}</td>
                  <td>
                    <EthAmount wei={row.earnedWei} />
                  </td>
                  <td>{row.badgeCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
