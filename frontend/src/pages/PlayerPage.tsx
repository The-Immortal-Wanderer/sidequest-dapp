import { useState } from "react";
import { useParams } from "react-router";
import { usePlayer } from "../hooks/queries";
import { WithdrawPanel } from "../components/WithdrawPanel";
import { useWallet } from "../wallet/WalletProvider";
import { Address } from "../ui/Address";
import { BadgeTile } from "../ui/BadgeTile";
import { Card } from "../ui/Card";
import { Chip } from "../ui/Chip";
import { EmptyState } from "../ui/EmptyState";
import { EthAmount } from "../ui/EthAmount";
import { QuestCard } from "../ui/QuestCard";
import { Sigil } from "../ui/Sigil";
import { Skeleton } from "../ui/Skeleton";
import { XpBar } from "../ui/XpBar";

type Tab = "posted" | "hunting";

export function PlayerPage() {
  const { address = "" } = useParams();
  const { account } = useWallet();
  const [tab, setTab] = useState<Tab>("posted");
  const q = usePlayer(address ? address.toLowerCase() : undefined);

  if (!address) return <EmptyState title="No player selected" />;

  if (q.isError) {
    return (
      <p className="error banner" role="alert">
        Could not load this player: {q.error instanceof Error ? q.error.message : "unknown error"}
      </p>
    );
  }

  if (q.isPending || !q.data) {
    return (
      <section>
        <Skeleton height={200} />
        <Skeleton height={80} />
      </section>
    );
  }

  const p = q.data;
  const isOwner = !!account && account.toLowerCase() === address.toLowerCase();
  const span = p.nextLevelXp - p.levelFloorXp;
  const label = `LV ${p.level} · ${p.xp - p.levelFloorXp}/${span} XP`;
  const quests = tab === "posted" ? p.posted : p.hunting;

  return (
    <section>
      <Card className="player-card">
        <div className="row">
          <Sigil address={p.address} size={96} />
          <div>
            <Address address={p.address} sigilSize={20} />
            <h1>{p.rankTitle}</h1>
            <div className="pixel">LV {p.level}</div>
          </div>
        </div>
        <XpBar progress={p.progress} label={label} />
      </Card>

      <div className="row">
        <Card>
          <div className="muted">Completed</div>
          <div className="pixel">{p.stats.completed}</div>
        </Card>
        <Card>
          <div className="muted">Posted</div>
          <div className="pixel">{p.stats.posted}</div>
        </Card>
        <Card>
          <div className="muted">Active</div>
          <div className="pixel">{p.stats.active}</div>
        </Card>
        <Card>
          <div className="muted">Earned</div>
          <EthAmount wei={p.stats.earnedWei} />
        </Card>
        <Card>
          <div className="muted">Spent</div>
          <EthAmount wei={p.stats.spentWei} />
        </Card>
      </div>

      {isOwner && <WithdrawPanel />}

      <h2>Badges</h2>
      <div className="cards">
        {p.badges.map((b) => (
          <BadgeTile key={b.id} badge={b} />
        ))}
      </div>

      <h2>Quests</h2>
      <div className="row" role="group" aria-label="Quest list">
        <Chip active={tab === "posted"} onClick={() => setTab("posted")}>
          Posted
        </Chip>
        <Chip active={tab === "hunting"} onClick={() => setTab("hunting")}>
          Hunting
        </Chip>
      </div>

      {quests.length === 0 ? (
        <EmptyState title={tab === "posted" ? "No quests posted yet" : "Not hunting anything yet"} />
      ) : (
        <div className="cards">
          {quests.map((quest) => (
            <QuestCard key={quest.id} quest={quest} />
          ))}
        </div>
      )}
    </section>
  );
}
