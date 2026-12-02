import { Link, useParams } from "react-router";
import { ActionPanel } from "../components/ActionPanel";
import { EXPLORER } from "../config";
import { CHAIN_ID } from "../generated/contract";
import { useQuest } from "../hooks/queries";
import { relTime } from "../lib/format";
import { CATEGORIES, type ActivityKindDto } from "../lib/types";
import { Address } from "../ui/Address";
import { Card } from "../ui/Card";
import { Countdown } from "../ui/Countdown";
import { EthAmount } from "../ui/EthAmount";
import { Skeleton } from "../ui/Skeleton";
import { Stamp } from "../ui/Stamp";

const VERB: Record<ActivityKindDto, string> = {
  POSTED: "posted the quest",
  CLAIMED: "accepted the quest",
  SUBMITTED: "turned in proof",
  REJECTED: "had their work sent back",
  COMPLETED: "was approved & paid",
  CANCELLED: "cancelled & refunded",
  WITHDRAWN: "claimed loot",
};

export function QuestPage() {
  const { id } = useParams();
  const questId = Number(id);
  const { data: quest, isLoading, error } = useQuest(questId);

  if (!Number.isInteger(questId) || questId < 1) return <p className="error banner">Invalid quest id.</p>;
  if (isLoading) return <Skeleton height={240} />;
  if (error || !quest)
    return (
      <p className="error banner">
        {(error as Error | null)?.message ?? "Quest not found."} <Link to="/">Back to the board</Link>
      </p>
    );
  const category = CATEGORIES.find((c) => c.id === quest.category) ?? CATEGORIES[4];

  return (
    <>
      <Link to="/">← Quest Board</Link>
      <Card className="quest-header">
        <div className={`quest-strip cat-${category.color}`}>
          <span>{category.label}</span>
          <span className="quest-no">#{quest.id}</span>
        </div>
        <div className="row">
          <h1>{quest.title}</h1>
          <Stamp status={quest.status} expired={quest.expired} pending={quest.pending} />
        </div>
        {quest.description && <p className="quest-description">{quest.description}</p>}
        <dl className="quest-facts">
          <div>
            <dt>Reward</dt>
            <dd>
              <EthAmount wei={quest.rewardWei} />
            </dd>
          </div>
          <div>
            <dt>XP</dt>
            <dd className="quest-xp">+{quest.xpReward} XP</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>
              <Countdown deadline={quest.deadline} />
            </dd>
          </div>
          <div>
            <dt>Poster</dt>
            <dd>
              <Link to={`/players/${quest.poster}`}>
                <Address address={quest.poster} />
              </Link>
            </dd>
          </div>
          {quest.hunter && (
            <div>
              <dt>Hunter</dt>
              <dd>
                <Link to={`/players/${quest.hunter}`}>
                  <Address address={quest.hunter} />
                </Link>
              </dd>
            </div>
          )}
        </dl>
        {quest.proof && (
          <p>
            Latest proof: <span className="mono">{quest.proof}</span>
            {quest.rejectCount > 0 && <span className="muted"> · sent back {quest.rejectCount}×</span>}
          </p>
        )}
      </Card>

      <ActionPanel quest={quest} />

      <Card>
        <h2>Timeline</h2>
        <ol className="timeline">
          {quest.timeline.map((t) => (
            <li key={t.id}>
              <Address address={t.actor} sigilSize={18} /> {VERB[t.kind]}
              {t.note && <> — <span className="mono">{t.note}</span></>}
              {t.amountWei && (t.kind === "COMPLETED" || t.kind === "CANCELLED") && (
                <>
                  {" "}
                  (<EthAmount wei={t.amountWei} />)
                </>
              )}{" "}
              <span className="muted">{relTime(t.at)}</span>
              {!t.confirmed && <span className="stamp stamp-pending"> pending</span>}{" "}
              {(CHAIN_ID as number) === 11155111 && (
                <a href={`${EXPLORER}/tx/${t.txHash}`} target="_blank" rel="noreferrer">
                  tx ↗
                </a>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
