import { Link } from "react-router";
import { timeLeft } from "../lib/format";
import { CATEGORIES, type QuestSummary } from "../lib/types";
import { EthAmount } from "./EthAmount";
import { Sigil } from "./Sigil";
import { Stamp } from "./Stamp";

export interface QuestCardProps {
  quest: QuestSummary;
}

/** Game-cartridge style quest tile; links to /quests/:id. */
export function QuestCard({ quest }: QuestCardProps) {
  const category = CATEGORIES.find((c) => c.id === quest.category) ?? CATEGORIES[4];
  return (
    <Link to={`/quests/${quest.id}`} className="quest-card">
      <div className={`quest-strip cat-${category.color}`}>
        <span>{category.label}</span>
        <span className="quest-no">#{quest.id}</span>
      </div>
      <div className="quest-body">
        <h3 className="quest-title">{quest.title}</h3>
        <div className="quest-meta">
          <EthAmount wei={quest.rewardWei} className="quest-reward" />
          <span className="quest-xp">+{quest.xpReward} XP</span>
        </div>
        <div className="quest-foot">
          <Sigil address={quest.poster} size={28} />
          <span className="quest-time">{timeLeft(quest.deadline)}</span>
        </div>
      </div>
      <div className="quest-stamp">
        <Stamp status={quest.status} expired={quest.expired} pending={quest.pending} />
      </div>
    </Link>
  );
}
