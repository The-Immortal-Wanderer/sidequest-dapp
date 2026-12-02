import { appContract } from "../lib/contract";
import { useTransaction } from "../hooks/useTransaction";
import { usePlayer } from "../hooks/queries";
import { useWallet } from "../wallet/WalletProvider";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EthAmount } from "../ui/EthAmount";
import { TxStatus } from "./TxStatus";

/** "Claim loot": pulls the player's withdrawable credits out of the contract. */
export function WithdrawPanel() {
  const { account, chainOk, getSigner } = useWallet();
  const { data } = usePlayer(account);
  const tx = useTransaction();
  const amount = data?.withdrawableWei ?? "0";
  const none = BigInt(amount) === 0n;
  const busy = tx.state.kind === "wallet" || tx.state.kind === "pending";

  return (
    <Card className="withdraw-panel">
      <h2>Claim loot</h2>
      <p>
        Withdrawable: <EthAmount wei={amount} />
      </p>
      <Button
        loading={busy}
        disabled={!account || !chainOk || none}
        onClick={() => void tx.run(async () => appContract(await getSigner()).getFunction("withdraw")())}
      >
        Claim loot
      </Button>
      {!chainOk && account && <p className="muted">Switch to the right network first.</p>}
      {none && <p className="muted">{tx.state.kind === "confirmed" ? "All claimed!" : "No loot to claim yet."}</p>}
      <TxStatus state={tx.state} />
    </Card>
  );
}
