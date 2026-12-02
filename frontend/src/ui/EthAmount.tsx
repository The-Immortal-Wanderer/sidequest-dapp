import { formatEth } from "../lib/format";

export interface EthAmountProps {
  wei: string;
  maxDp?: number;
  className?: string;
}

/** Monospace ETH amount, e.g. "0.25 ETH". */
export function EthAmount({ wei, maxDp = 4, className }: EthAmountProps) {
  return <span className={["eth", className].filter(Boolean).join(" ")}>{formatEth(wei, maxDp)} ETH</span>;
}
