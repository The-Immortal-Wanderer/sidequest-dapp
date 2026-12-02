import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import type { QuestDetail } from "../lib/types";
import { Button } from "../ui/Button";
import { useWallet } from "../wallet/WalletProvider";
import { TxStatus } from "./TxStatus";

const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Role-aware actions for one quest (poster / hunter / anyone). The contract is the final authority on every rule. */
export function ActionPanel({ quest }: { quest: QuestDetail }) {
  const { account, chainOk, getSigner } = useWallet();
  const claim = useTransaction();
  const submit = useTransaction();
  const approve = useTransaction();
  const reject = useTransaction();
  const cancel = useTransaction();
  const [proof, setProof] = useState("");
  const [reason, setReason] = useState("");

  const me = account?.toLowerCase();
  const isPoster = me === quest.poster;
  const isHunter = me === quest.hunter;
  const blocked = !account ? "Connect your wallet to take part." : !chainOk ? "Switch to the right network first." : null;
  const call = (name: string, ...args: unknown[]) => async () => appContract(await getSigner()).getFunction(name)(...args);
  const busy = (t: { state: { kind: string } }) => t.state.kind === "wallet" || t.state.kind === "pending";

  const cancelButton = (
    <>
      <Button variant="danger" loading={busy(cancel)} disabled={!!blocked} onClick={() => void cancel.run(call("cancelQuest", quest.id))}>
        Cancel &amp; refund
      </Button>
      <TxStatus state={cancel.state} />
    </>
  );
  const acceptButton = (
    <>
      <Button loading={busy(claim)} disabled={!!blocked} onClick={() => void claim.run(call("claimQuest", quest.id))}>
        Accept quest
      </Button>
      <TxStatus state={claim.state} />
    </>
  );

  let body: ReactNode = null;
  switch (quest.status) {
    case "open":
      body = isPoster ? cancelButton : quest.expired ? <p>Deadline passed.</p> : acceptButton;
      break;
    case "claimed":
      if (isPoster) body = quest.expired ? cancelButton : <p>Hunter at work…</p>;
      else if (isHunter && quest.expired) body = <p>Deadline passed.</p>;
      else if (isHunter) {
        const bad = bytes(proof) < 1 || bytes(proof) > 200;
        body = (
          <>
            <label>
              Proof link or note ({bytes(proof)}/200)
              <input value={proof} onChange={(e) => setProof(e.target.value)} placeholder="https://…" />
            </label>
            <Button loading={busy(submit)} disabled={!!blocked || bad} onClick={() => void submit.run(call("submitWork", quest.id, proof))}>
              Turn in proof
            </Button>
            <TxStatus state={submit.state} />
          </>
        );
      }
      break;
    case "submitted":
      if (isPoster) {
        body = (
          <>
            <p>
              Proof: <strong className="mono">{quest.proof}</strong>
            </p>
            <Button loading={busy(approve)} disabled={!!blocked} onClick={() => void approve.run(call("approveWork", quest.id))}>
              Approve &amp; pay
            </Button>
            <TxStatus state={approve.state} />
            <label>
              Reason to send back ({bytes(reason)}/200)
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What needs fixing?" />
            </label>
            <Button variant="secondary" loading={busy(reject)} disabled={!!blocked || bytes(reason) > 200} onClick={() => void reject.run(call("rejectWork", quest.id, reason))}>
              Send back
            </Button>
            <TxStatus state={reject.state} />
          </>
        );
      } else if (isHunter) body = <p>Waiting for review…</p>;
      break;
    case "completed":
      if (isHunter)
        body = (
          <p>
            Loot credited → <Link to={`/players/${quest.hunter}`}>claim it on your player card</Link>
          </p>
        );
      break;
    case "cancelled":
      break;
  }

  if (!body) return null;
  return (
    <section className="panel action-panel">
      <h2>Actions</h2>
      {blocked && <p className="muted">{blocked}</p>}
      {body}
    </section>
  );
}
