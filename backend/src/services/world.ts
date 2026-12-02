// Builds the whole read-model "world" from the event-projected tables.
// Status, XP, badges and balances are never stored: they are folded from QuestActivity rows on every read,
// so a reorg that deletes an event automatically rolls the derived state back.
import type { ActivityItem, PlayerProfile, QuestDetail, QuestSummary } from "../api/dto.ts";
import { computeBadges, computeXp, type PlayerFacts } from "../game/badges.ts";
import { deriveQuest } from "../game/questState.ts";
import { levelFor, questXp, rankTitle } from "../game/xp.ts";
import type { Db } from "../lib/db.ts";

export interface QuestView extends QuestDetail {
  firstSubmittedAt: Date | null;
  claimedAtDate: Date | null;
  wasRejected: boolean;
}
export interface World {
  quests: QuestView[];
  players: Map<string, PlayerProfile>;
  activity: ActivityItem[]; // newest first, incl. POSTED and WITHDRAWN
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function toSummary(q: QuestDetail): QuestSummary {
  const { id, title, category, poster, hunter, rewardWei, deadline, postedAt, status, expired, pending, xpReward } = q;
  return { id, title, category, poster, hunter, rewardWei, deadline, postedAt, status, expired, pending, xpReward };
}

export async function loadWorld(db: Db, now = new Date()): Promise<World> {
  const [rows, withdrawals] = await Promise.all([
    db.quest.findMany({ include: { postedEvent: true, activities: { include: { event: true } } }, orderBy: { id: "asc" } }),
    db.withdrawal.findMany({ include: { event: true } }),
  ]);

  const activity: ActivityItem[] = [];
  const quests: QuestView[] = rows.map((row) => {
    const derived = deriveQuest(row.deadline, row.activities, now);
    const sorted = [...row.activities].sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);
    const timeline: ActivityItem[] = [
      {
        id: row.postedEvent.id, questId: row.id, questTitle: row.title, kind: "POSTED", actor: row.poster, note: null,
        amountWei: row.rewardWei, at: row.postedAt.toISOString(), txHash: row.postedEvent.txHash, confirmed: row.postedEvent.confirmed,
      },
      ...sorted.map((a): ActivityItem => ({
        id: a.id, questId: row.id, questTitle: row.title, kind: a.kind, actor: a.actor, note: a.note, amountWei: a.amountWei,
        at: a.at.toISOString(), txHash: a.event.txHash, confirmed: a.event.confirmed,
      })),
    ];
    activity.push(...timeline);
    return {
      id: row.id, title: row.title, category: row.category, poster: row.poster, hunter: derived.hunter,
      rewardWei: row.rewardWei, deadline: row.deadline.toISOString(), postedAt: row.postedAt.toISOString(),
      status: derived.status, expired: derived.expired, pending: timeline.some((t) => !t.confirmed), xpReward: questXp(row.rewardWei),
      description: row.description, proof: derived.proof, rejectCount: derived.rejectCount,
      claimedAt: iso(derived.claimedAt), submittedAt: iso(derived.submittedAt), completedAt: iso(derived.completedAt),
      cancelledAt: iso(derived.cancelledAt), timeline,
      firstSubmittedAt: derived.firstSubmittedAt, claimedAtDate: derived.claimedAt, wasRejected: derived.wasRejected,
    };
  });
  for (const w of withdrawals) {
    activity.push({
      id: w.id, questId: null, questTitle: null, kind: "WITHDRAWN", actor: w.account, note: null, amountWei: w.amountWei,
      at: w.at.toISOString(), txHash: w.event.txHash, confirmed: w.event.confirmed,
    });
  }
  // newest first; same-timestamp ties keep a stable, later-event-first order
  activity.reverse();
  activity.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  return { quests, players: buildPlayers(quests, withdrawals), activity };
}

export function emptyProfile(address: string): PlayerProfile {
  return buildProfile(address, [], [], 0n);
}

function buildPlayers(quests: QuestView[], withdrawals: { account: string; amountWei: string }[]) {
  const addresses = new Set<string>();
  for (const q of quests) {
    addresses.add(q.poster);
    if (q.hunter) addresses.add(q.hunter);
  }
  const withdrawn = new Map<string, bigint>();
  for (const w of withdrawals) {
    addresses.add(w.account);
    withdrawn.set(w.account, (withdrawn.get(w.account) ?? 0n) + BigInt(w.amountWei));
  }
  const players = new Map<string, PlayerProfile>();
  for (const a of addresses) {
    players.set(a, buildProfile(a, quests.filter((q) => q.poster === a), quests.filter((q) => q.hunter === a), withdrawn.get(a) ?? 0n));
  }
  return players;
}

function buildProfile(address: string, posted: QuestView[], hunting: QuestView[], withdrawn: bigint): PlayerProfile {
  const done = hunting.filter((q) => q.status === "completed");
  const facts: PlayerFacts = {
    completed: done.map((q) => ({
      rewardWei: q.rewardWei, category: q.category, claimedAt: q.claimedAtDate!, firstSubmittedAt: q.firstSubmittedAt!, wasRejected: q.wasRejected,
    })),
    posted: posted.map((q) => ({ rewardWei: q.rewardWei, status: q.status })),
  };
  const xp = computeXp(facts);
  const lv = levelFor(xp);
  const sum = (qs: QuestView[]) => qs.reduce((t, q) => t + BigInt(q.rewardWei), 0n);
  const earned = sum(done);
  const refunds = sum(posted.filter((q) => q.status === "cancelled"));
  return {
    address, xp, level: lv.level, rankTitle: rankTitle(lv.level), levelFloorXp: lv.floorXp, nextLevelXp: lv.nextXp, progress: lv.progress,
    stats: {
      completed: done.length,
      posted: posted.length,
      active: hunting.filter((q) => q.status === "claimed" || q.status === "submitted").length,
      earnedWei: earned.toString(),
      spentWei: sum(posted.filter((q) => q.status === "completed")).toString(),
    },
    withdrawableWei: (earned + refunds - withdrawn).toString(),
    badges: computeBadges(facts),
    posted: posted.map(toSummary),
    hunting: hunting.map(toSummary),
  };
}
