import { formatEther } from "ethers";

/** "0x1234…abcd" */
export function shortAddr(address: string): string {
  if (!address) return "";
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/**
 * Wei (decimal string) → ETH string, rounded half-up to at most `maxDp` decimals,
 * trailing zeros removed. Unit suffix is NOT included.
 */
export function formatEth(wei: string, maxDp = 4): string {
  const dp = Math.max(0, Math.min(18, Math.trunc(maxDp)));
  const [intPart = "0", fracPart = ""] = formatEther(BigInt(wei)).split(".");
  const trim = (s: string) => s.replace(/0+$/, "");
  if (fracPart.length <= dp) return trim(fracPart) ? `${intPart}.${trim(fracPart)}` : intPart;

  // Round at the requested precision using integer arithmetic (no float error).
  const roundUp = fracPart.charAt(dp) >= "5" ? 1n : 0n;
  const scaled = BigInt(intPart + fracPart.slice(0, dp)) + roundUp;
  if (dp === 0) return scaled.toString();
  const digits = scaled.toString().padStart(dp + 1, "0");
  const ip = digits.slice(0, -dp);
  const fp = trim(digits.slice(-dp));
  return fp ? `${ip}.${fp}` : ip;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MINUTE = 60_000;

/** "2d 4h left" / "5h 12m left" / "12m left" / "expired". */
export function timeLeft(deadlineIso: string, now: number | Date = Date.now()): string {
  const nowMs = typeof now === "number" ? now : now.getTime();
  const diff = Date.parse(deadlineIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "expired";
  const days = Math.floor(diff / DAY);
  const hours = Math.floor((diff % DAY) / HOUR);
  const minutes = Math.floor((diff % HOUR) / MINUTE);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m left`;
  return "<1m left";
}

/** "just now" / "5m ago" / "3h ago" / "2d ago". */
export function relTime(iso: string, now: number | Date = Date.now()): string {
  const nowMs = typeof now === "number" ? now : now.getTime();
  const diff = nowMs - Date.parse(iso);
  if (!Number.isFinite(diff) || diff < MINUTE) return "just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  return `${Math.floor(diff / DAY)}d ago`;
}
