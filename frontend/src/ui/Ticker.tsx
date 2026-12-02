import { formatEth, shortAddr } from "../lib/format";
import type { ActivityItem } from "../lib/types";

export interface TickerProps {
  items: ActivityItem[];
}

const KIND_TEXT: Record<ActivityItem["kind"], string> = {
  POSTED: "posted",
  CLAIMED: "accepted",
  SUBMITTED: "turned in proof on",
  REJECTED: "sent back",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  WITHDRAWN: "claimed loot",
};

function line(item: ActivityItem): string {
  const what = item.questTitle ? `"${item.questTitle}"` : item.questId != null ? `quest #${item.questId}` : "";
  const amount = item.amountWei ? ` · ${formatEth(item.amountWei)} ETH` : "";
  const pending = item.confirmed ? "" : " · pending";
  return `${shortAddr(item.actor)} ${KIND_TEXT[item.kind]} ${what}${amount}${pending}`.replace(/\s+/g, " ").trim();
}

/** Scrolling attract-screen ticker. CSS marquee; the track is duplicated for a seamless loop. */
export function Ticker({ items }: TickerProps) {
  if (items.length === 0) {
    return (
      <div className="ticker" aria-label="Activity ticker">
        <div className="ticker-idle">NO ACTIVITY YET · POST THE FIRST QUEST</div>
      </div>
    );
  }
  const texts = items.map((it) => ({ id: it.id, text: line(it) }));
  const track = (hidden: boolean) => (
    <div className="ticker-track" aria-hidden={hidden || undefined}>
      {texts.map((t) => (
        <span key={`${hidden ? "b" : "a"}-${t.id}`} className="ticker-item">
          {t.text}
        </span>
      ))}
    </div>
  );
  return (
    <div className="ticker" aria-label="Activity ticker">
      <div className="ticker-inner">
        {track(false)}
        {track(true)}
      </div>
    </div>
  );
}
