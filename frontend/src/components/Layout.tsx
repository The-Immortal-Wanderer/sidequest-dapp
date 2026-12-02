import { Link, NavLink, Outlet } from "react-router";
import { EXPLORER } from "../config";
import { useActivity, useStats } from "../hooks/queries";
import { shortAddr } from "../lib/format";
import { Ticker } from "../ui/Ticker";
import { CHAIN_ID, CONTRACT_ADDRESS } from "../generated/contract";
import { useWallet } from "../wallet/WalletProvider";
import { ConnectButton } from "./ConnectButton";

export function Layout() {
  const { error } = useWallet();
  const activity = useActivity();
  const stats = useStats().data;
  // CHAIN_ID is a literal type in the generated file; widen it so the comparison compiles for any chain.
  const explorerLink = (CHAIN_ID as number) === 11155111;

  return (
    <div className="app">
      <header>
        <Link to="/" className="brand">
          SIDEQUEST <span className="brand-tag">v1</span>
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Board
          </NavLink>
          <NavLink to="/quests/new">Post a quest</NavLink>
          <NavLink to="/leaderboard">Hall of Fame</NavLink>
          <NavLink to="/me">My card</NavLink>
        </nav>
        <ConnectButton />
      </header>

      {error && (
        <p className="error banner" role="alert">
          {error}
        </p>
      )}

      <Ticker items={activity.data ?? []} />

      <main>
        <Outlet />
      </main>

      <footer>
        {stats && (
          <p>
            {stats.quests} quests · {stats.players} players · indexed to block {stats.sync.lastConfirmedBlock} (lag{" "}
            {stats.sync.lagBlocks ?? "n/a"}) · contract{" "}
            {explorerLink ? (
              <a href={`${EXPLORER}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
                {shortAddr(CONTRACT_ADDRESS)}
              </a>
            ) : (
              <span>{shortAddr(CONTRACT_ADDRESS)}</span>
            )}
          </p>
        )}
      </footer>
    </div>
  );
}
