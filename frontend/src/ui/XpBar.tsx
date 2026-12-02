export interface XpBarProps {
  /** 0..1 */
  progress: number;
  /** e.g. "LV 3 · 240 / 300 XP", composed by the caller. */
  label?: string;
  segments?: number;
}

export function XpBar({ progress, label, segments = 10 }: XpBarProps) {
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const filled = Math.round(p * segments);
  return (
    <div className="xpbar">
      <div className="xpbar-track" role="meter" aria-valuemin={0} aria-valuemax={1} aria-valuenow={p} aria-label={label}>
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={i < filled ? "xpbar-seg on" : "xpbar-seg"} />
        ))}
      </div>
      {label && <div className="xpbar-label">{label}</div>}
    </div>
  );
}
