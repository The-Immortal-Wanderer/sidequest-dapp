import { useEffect, useRef, useState } from "react";
import { shortAddr } from "../lib/format";
import { Sigil } from "./Sigil";

export interface AddressProps {
  address: string;
  sigilSize?: number;
  className?: string;
}

/** Sigil + short address + copy-to-clipboard button. */
export function Address({ address, sigilSize = 24, className }: AddressProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable: nothing to show */
    }
  };

  return (
    <span className={["addr", className].filter(Boolean).join(" ")} title={address}>
      <Sigil address={address} size={sigilSize} />
      <span className="addr-text">{shortAddr(address)}</span>
      <button type="button" className="addr-copy" onClick={copy} aria-label="Copy address">
        {copied ? "COPIED" : "COPY"}
      </button>
    </span>
  );
}
