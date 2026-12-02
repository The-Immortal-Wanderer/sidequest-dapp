import type { Badge } from "../lib/types";

export interface BadgeTileProps {
  badge: Badge;
}

/** Emoji icon per badge id; unknown ids fall back to a star. */
const ICONS: Record<string, string> = {
  "first-blood": "🩸",
  "hat-trick": "🎩",
  polymath: "🧠",
  speedrunner: "⚡",
  comeback: "🔁",
  patron: "🏛",
  "high-roller": "💎",
};

export function BadgeTile({ badge }: BadgeTileProps) {
  return (
    <div className={badge.earned ? "badge-tile earned" : "badge-tile locked"} title={badge.description}>
      <div className="badge-icon" aria-hidden="true">
        {badge.earned ? (ICONS[badge.id] ?? "⭐") : "?"}
      </div>
      <div className="badge-name">{badge.name}</div>
      <div className="badge-desc">{badge.earned ? badge.description : "LOCKED"}</div>
    </div>
  );
}
