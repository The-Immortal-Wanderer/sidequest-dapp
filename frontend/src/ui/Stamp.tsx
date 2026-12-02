import type { QuestStatus } from "../lib/types";

export interface StampProps {
  status: QuestStatus;
  expired?: boolean;
  pending?: boolean;
}

const LABELS: Record<QuestStatus, { text: string; cls: string }> = {
  open: { text: "OPEN", cls: "stamp-open" },
  claimed: { text: "CLAIMED", cls: "stamp-claimed" },
  submitted: { text: "IN REVIEW", cls: "stamp-submitted" },
  completed: { text: "COMPLETED", cls: "stamp-completed" },
  cancelled: { text: "CANCELLED", cls: "stamp-cancelled" },
};

/** Rubber-stamp status. Pending wins (ghost stamp); expired overrides open/claimed. */
export function Stamp({ status, expired = false, pending = false }: StampProps) {
  if (pending) return <span className="stamp stamp-pending">PENDING</span>;
  if (expired && (status === "open" || status === "claimed")) {
    return <span className="stamp stamp-expired">EXPIRED</span>;
  }
  const { text, cls } = LABELS[status];
  return <span className={`stamp ${cls}`}>{text}</span>;
}
