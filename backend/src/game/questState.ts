export type QuestStatus = "open" | "claimed" | "submitted" | "completed" | "cancelled";

export interface ActivityLike {
  kind: "CLAIMED" | "SUBMITTED" | "REJECTED" | "COMPLETED" | "CANCELLED";
  actor: string;
  note: string | null;
  amountWei: string | null;
  blockNumber: number;
  logIndex: number;
  at: Date;
}

export interface DerivedQuest {
  status: QuestStatus;
  hunter: string | null;
  proof: string | null;
  rejectCount: number;
  claimedAt: Date | null;
  firstSubmittedAt: Date | null;
  submittedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  wasRejected: boolean;
  expired: boolean;
}

/**
 * Folds a quest's activity log into its current derived state.
 * Input order does not matter: activities are sorted by (blockNumber, logIndex) on a copy.
 */
export function deriveQuest(deadline: Date, activities: ActivityLike[], now: Date): DerivedQuest {
  const sorted = [...activities].sort((a, b) =>
    a.blockNumber !== b.blockNumber ? a.blockNumber - b.blockNumber : a.logIndex - b.logIndex,
  );

  const q: DerivedQuest = {
    status: "open",
    hunter: null,
    proof: null,
    rejectCount: 0,
    claimedAt: null,
    firstSubmittedAt: null,
    submittedAt: null,
    completedAt: null,
    cancelledAt: null,
    wasRejected: false,
    expired: false,
  };

  for (const act of sorted) {
    switch (act.kind) {
      case "CLAIMED":
        q.status = "claimed";
        q.hunter = act.actor;
        q.claimedAt = act.at;
        break;
      case "SUBMITTED":
        q.status = "submitted";
        q.proof = act.note;
        q.submittedAt = act.at;
        q.firstSubmittedAt ??= act.at;
        break;
      case "REJECTED":
        q.status = "claimed";
        q.rejectCount += 1;
        q.wasRejected = true;
        break;
      case "COMPLETED":
        q.status = "completed";
        q.completedAt = act.at;
        break;
      case "CANCELLED":
        q.status = "cancelled";
        q.cancelledAt = act.at;
        break;
    }
  }

  q.expired = (q.status === "open" || q.status === "claimed") && now >= deadline;
  return q;
}
