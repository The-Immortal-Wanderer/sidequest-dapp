// DTOs mirror backend/src/api/dto.ts verbatim.
export type QuestStatus = "open" | "claimed" | "submitted" | "completed" | "cancelled";
export interface QuestSummary {
  id: number; title: string; category: number; poster: string; hunter: string | null;
  rewardWei: string; deadline: string; postedAt: string; status: QuestStatus; expired: boolean; pending: boolean; xpReward: number;
}
export type ActivityKindDto = "POSTED" | "CLAIMED" | "SUBMITTED" | "REJECTED" | "COMPLETED" | "CANCELLED" | "WITHDRAWN";
export interface ActivityItem {
  id: string; questId: number | null; questTitle: string | null; kind: ActivityKindDto; actor: string;
  note: string | null; amountWei: string | null; at: string; txHash: string; confirmed: boolean;
}
export interface QuestDetail extends QuestSummary {
  description: string; proof: string | null; rejectCount: number;
  claimedAt: string | null; submittedAt: string | null; completedAt: string | null; cancelledAt: string | null; timeline: ActivityItem[];
}
export interface Badge { id: string; name: string; description: string; earned: boolean }
export interface PlayerProfile {
  address: string; xp: number; level: number; rankTitle: string; levelFloorXp: number; nextLevelXp: number; progress: number;
  stats: { completed: number; posted: number; active: number; earnedWei: string; spentWei: string };
  withdrawableWei: string; badges: Badge[]; posted: QuestSummary[]; hunting: QuestSummary[];
}
export interface LeaderRow {
  rank: number; address: string; xp: number; level: number; rankTitle: string; completed: number; earnedWei: string; badgeCount: number;
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface Stats {
  quests: number; open: number; completed: number; players: number; totalBountyWei: string; totalPaidWei: string;
  chainId: number; contract: string;
  sync: { lastConfirmedBlock: number; chainHead: number | null; lagBlocks: number | null; webhookEnabled: boolean };
}

export const CATEGORIES = [
  { id: 0, label: "CODE", color: "blue" },
  { id: 1, label: "DESIGN", color: "pink" },
  { id: 2, label: "WRITING", color: "yellow" },
  { id: 3, label: "RESEARCH", color: "mint" },
  { id: 4, label: "OTHER", color: "orange" },
] as const;
