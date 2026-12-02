import { useEffect, useState } from "react";
import { timeLeft } from "../lib/format";

export interface CountdownProps {
  deadline: string;
  className?: string;
}

/** Live "2d 4h left" / "expired" label, refreshed every 30 s. */
export function Countdown({ deadline, className }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const text = timeLeft(deadline, now);
  return (
    <time dateTime={deadline} className={["countdown", text === "expired" && "countdown-expired", className].filter(Boolean).join(" ")}>
      {text}
    </time>
  );
}
