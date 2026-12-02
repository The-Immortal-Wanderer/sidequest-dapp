import { useState } from "react";
import { Link } from "react-router";
import { useQuests, useStats } from "../hooks/queries";
import type { QuestParams } from "../lib/api";
import { CATEGORIES } from "../lib/types";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Chip } from "../ui/Chip";
import { EmptyState } from "../ui/EmptyState";
import { EthAmount } from "../ui/EthAmount";
import { QuestCard } from "../ui/QuestCard";
import { Skeleton } from "../ui/Skeleton";

const STATUSES = [
  { id: undefined, label: "All" },
  { id: "open", label: "Open" },
  { id: "claimed", label: "Claimed" },
  { id: "submitted", label: "In review" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "expired", label: "Expired" },
] as const;

export function BoardPage() {
  const [status, setStatus] = useState<string | undefined>();
  const [category, setCategory] = useState<number | undefined>();
  const [sort, setSort] = useState<NonNullable<QuestParams["sort"]>>("newest");
  const [page, setPage] = useState(1);
  const quests = useQuests({ status, category, sort, page });
  const { data: stats } = useStats();
  const pages = quests.data ? Math.max(1, Math.ceil(quests.data.total / quests.data.pageSize)) : 1;
  const reset = (fn: () => void) => () => {
    fn();
    setPage(1);
  };

  return (
    <>
      <div className="row">
        <h1>Quest Board</h1>
        <Link to="/quests/new" className="btn btn-primary">
          Post a quest
        </Link>
      </div>

      <Card className="stats-strip row">
        <span>
          <strong>{stats?.open ?? "–"}</strong> open quests
        </span>
        <span>
          <strong>{stats ? <EthAmount wei={stats.totalBountyWei} /> : "–"}</strong> total bounty
        </span>
        <span>
          <strong>{stats ? <EthAmount wei={stats.totalPaidWei} /> : "–"}</strong> paid out
        </span>
        <span>
          <strong>{stats?.players ?? "–"}</strong> players
        </span>
      </Card>

      <div className="filters">
        <div role="group" aria-label="Filter by status">
          {STATUSES.map((s) => (
            <Chip key={s.label} active={status === s.id} onClick={reset(() => setStatus(s.id))}>
              {s.label}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Filter by category">
          <Chip active={category === undefined} onClick={reset(() => setCategory(undefined))}>
            All types
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c.id} active={category === c.id} onClick={reset(() => setCategory(c.id))}>
              {c.label}
            </Chip>
          ))}
        </div>
        <label>
          Sort{" "}
          <select value={sort} onChange={(e) => reset(() => setSort(e.target.value as typeof sort))()}>
            <option value="newest">Newest</option>
            <option value="reward">Biggest reward</option>
            <option value="deadline">Deadline soonest</option>
          </select>
        </label>
      </div>

      {quests.isError && <p className="error banner">{(quests.error as Error).message}</p>}
      {quests.isLoading && (
        <div className="cards">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} card />
          ))}
        </div>
      )}
      {quests.data && quests.data.items.length === 0 && (
        <EmptyState
          title="No quests here"
          action={
            <Link to="/quests/new" className="btn btn-primary">
              Post the first one
            </Link>
          }
        >
          Nothing matches these filters.
        </EmptyState>
      )}
      {quests.data && quests.data.items.length > 0 && (
        <div className="cards">
          {quests.data.items.map((q) => (
            <QuestCard key={q.id} quest={q} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <div className="row pager">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Prev
          </Button>
          <span>
            Page {page} / {pages}
          </span>
          <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next →
          </Button>
        </div>
      )}
    </>
  );
}
