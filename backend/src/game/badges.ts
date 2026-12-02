import type { QuestStatus } from "./questState.ts";
import { POSTER_COMPLETED_XP, POSTER_POST_XP, questXp } from "./xp.ts";

export interface PlayerFacts {
  completed: { rewardWei: string; category: number; claimedAt: Date; firstSubmittedAt: Date; wasRejected: boolean }[];
  posted: { rewardWei: string; status: QuestStatus }[];
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  earned: boolean;
}

const ONE_HOUR_MS = 60 * 60 * 1000;
const HIGH_ROLLER_WEI = 50_000_000_000_000_000n; // 0.05 ETH

/** All badges, always returned; `earned` tells the UI whether to show them unlocked. */
export function computeBadges(f: PlayerFacts): Badge[] {
  const completedCount = f.completed.length;
  const categories = new Set(f.completed.map((c) => c.category));
  const postedNotCancelled = f.posted.filter((p) => p.status !== "cancelled").length;

  return [
    {
      id: "first-blood",
      name: "First Blood",
      description: "Complete your first quest as a hunter.",
      earned: completedCount >= 1,
    },
    {
      id: "hat-trick",
      name: "Hat Trick",
      description: "Complete 3 quests as a hunter.",
      earned: completedCount >= 3,
    },
    {
      id: "polymath",
      name: "Polymath",
      description: "Complete quests in 3 different categories.",
      earned: categories.size >= 3,
    },
    {
      id: "speedrunner",
      name: "Speedrunner",
      description: "Submit proof for a quest less than 1 hour after claiming it.",
      earned: f.completed.some((c) => c.firstSubmittedAt.getTime() - c.claimedAt.getTime() < ONE_HOUR_MS),
    },
    {
      id: "comeback",
      name: "Comeback Kid",
      description: "Complete a quest that was rejected at least once.",
      earned: f.completed.some((c) => c.wasRejected),
    },
    {
      id: "patron",
      name: "Guild Patron",
      description: "Post 3 quests that were not cancelled.",
      earned: postedNotCancelled >= 3,
    },
    {
      id: "high-roller",
      name: "High Roller",
      description: "Post a single quest with a reward of at least 0.05 ETH.",
      earned: f.posted.some((p) => BigInt(p.rewardWei) >= HIGH_ROLLER_WEI),
    },
  ];
}

/** Total XP: hunter XP for completed quests plus poster XP for posted quests. */
export function computeXp(f: PlayerFacts): number {
  let xp = 0;
  for (const c of f.completed) xp += questXp(c.rewardWei);
  for (const p of f.posted) {
    if (p.status === "cancelled") continue;
    xp += POSTER_POST_XP;
    if (p.status === "completed") xp += POSTER_COMPLETED_XP;
  }
  return xp;
}
