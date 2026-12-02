import { Navigate } from "react-router";
import { ConnectButton } from "../components/ConnectButton";
import { EmptyState } from "../ui/EmptyState";
import { useWallet } from "../wallet/WalletProvider";

export function MePage() {
  const { account } = useWallet();
  if (account) return <Navigate to={`/players/${account.toLowerCase()}`} replace />;
  return (
    <EmptyState title="Connect your wallet" action={<ConnectButton />}>
      Your player card shows your level, badges and loot once you connect.
    </EmptyState>
  );
}
