import { EXPLORER } from "../config";
import { CHAIN_ID } from "../generated/contract";
import type { TxState } from "../hooks/useTransaction";

const STEPS = ["Wallet", "Pending", "Confirmed"] as const;

export function TxStatus({ state }: { state: TxState }) {
  if (state.kind === "idle") return null;
  const hash = state.kind === "pending" || state.kind === "confirmed" ? state.hash : state.kind === "failed" ? state.hash : undefined;
  const link =
    hash && (CHAIN_ID as number) === 11155111 ? (
      <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
        view on Etherscan ↗
      </a>
    ) : null;

  // index of the step that is currently active; steps before it are done
  const active = state.kind === "wallet" ? 0 : state.kind === "pending" ? 1 : state.kind === "confirmed" ? 3 : hash ? 1 : 0;
  const cls = (i: number) => (state.kind === "failed" && i === active ? "step failed" : i < active ? "step done" : i === active ? "step active" : "step");

  return (
    <div className="tx" role={state.kind === "failed" ? "alert" : "status"}>
      <div className="tx-steps">
        {STEPS.map((label, i) => (
          <span key={label} className={cls(i)}>
            {i + 1}. {label}
          </span>
        ))}
      </div>
      {state.kind === "wallet" && <p className="muted">Confirm in your wallet…</p>}
      {state.kind === "pending" && <p>Waiting for the next block… {link}</p>}
      {state.kind === "confirmed" && <p>✔ Confirmed on-chain. {link}</p>}
      {state.kind === "failed" && (
        <p className="error">
          ✘ {state.message} {link}
        </p>
      )}
    </div>
  );
}
