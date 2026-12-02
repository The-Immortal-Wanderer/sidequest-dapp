import { parseEther } from "ethers";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { TxStatus } from "../components/TxStatus";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import { CATEGORIES, type QuestSummary } from "../lib/types";
import { questXpPreview } from "../lib/xp";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { QuestCard } from "../ui/QuestCard";
import { useWallet } from "../wallet/WalletProvider";

const bytes = (s: string) => new TextEncoder().encode(s).length;
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function NewQuestPage() {
  const { account, chainOk, getSigner } = useWallet();
  const tx = useTransaction();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(0);
  const [reward, setReward] = useState("0.01");
  const [deadline, setDeadline] = useState(() => toLocalInput(new Date(Date.now() + 3 * 86_400_000)));

  const deadlineSec = Math.floor(new Date(deadline).getTime() / 1000);
  const rewardWei = useMemo(() => {
    try {
      return parseEther(reward || "0");
    } catch {
      return 0n;
    }
  }, [reward]);

  const problem = !account
    ? "Connect your wallet first."
    : !chainOk
      ? "Switch to the right network first."
      : bytes(title) < 1 || bytes(title) > 80
        ? "Title must be 1–80 characters."
        : bytes(description) > 500
          ? "Description must be at most 500 characters."
          : rewardWei <= 0n
            ? "Enter a reward above 0."
            : !Number.isFinite(deadlineSec) || deadlineSec * 1000 <= Date.now()
              ? "Deadline must be in the future."
              : deadlineSec * 1000 > Date.now() + 90 * 86_400_000
                ? "Deadline can be at most 90 days away."
                : null;

  const preview: QuestSummary = {
    id: 0,
    title: title || "Your quest title",
    category,
    poster: account ?? "0x0000000000000000000000000000000000000000",
    hunter: null,
    rewardWei: rewardWei.toString(),
    deadline: Number.isFinite(deadlineSec) ? new Date(deadlineSec * 1000).toISOString() : new Date().toISOString(),
    postedAt: new Date().toISOString(),
    status: "open",
    expired: false,
    pending: false,
    xpReward: questXpPreview(rewardWei),
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (problem) return;
    void tx.run(async () => appContract(await getSigner()).getFunction("postQuest")(title, description, category, BigInt(deadlineSec), { value: rewardWei }));
  };
  const done = tx.state.kind === "confirmed";
  const busy = tx.state.kind === "wallet" || tx.state.kind === "pending";

  return (
    <>
      <h1>Post a quest</h1>
      <div className="two-col">
        <form onSubmit={submit}>
          <label>
            Title ({bytes(title)}/80)
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Fix my CSS" />
          </label>
          <label>
            Description ({bytes(description)}/500)
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
          </label>
          <fieldset className="category-picker">
            <legend>Category</legend>
            {CATEGORIES.map((c) => (
              <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
                {c.label}
              </Chip>
            ))}
          </fieldset>
          <label>
            Reward (ETH, locked in the contract)
            <input value={reward} onChange={(e) => setReward(e.target.value)} inputMode="decimal" />
          </label>
          <label>
            Deadline
            <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </label>
          {problem && !done && <p className="muted">{problem}</p>}
          <Button type="submit" loading={busy} disabled={!!problem || done}>
            Post quest &amp; lock reward
          </Button>
          <TxStatus state={tx.state} />
          {done && (
            <p>
              <Link to="/">Back to the Quest Board →</Link> (it appears once the backend indexes the event)
            </p>
          )}
        </form>
        <div>
          <h2>Preview</h2>
          <div className="cards">
            <QuestCard quest={preview} />
          </div>
        </div>
      </div>
    </>
  );
}
