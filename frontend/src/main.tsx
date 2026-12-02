import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { isContractConfigured } from "./lib/contract";
import { BoardPage } from "./pages/BoardPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { MePage } from "./pages/MePage";
import { NewQuestPage } from "./pages/NewQuestPage";
import { PlayerPage } from "./pages/PlayerPage";
import { QuestPage } from "./pages/QuestPage";
import { WalletProvider } from "./wallet/WalletProvider";
import "./ui/fonts";
import "./styles.css";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 3_000 } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isContractConfigured ? (
      <QueryClientProvider client={queryClient}>
        <WalletProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<BoardPage />} />
                <Route path="quests/new" element={<NewQuestPage />} />
                <Route path="quests/:id" element={<QuestPage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="players/:address" element={<PlayerPage />} />
                <Route path="me" element={<MePage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </WalletProvider>
      </QueryClientProvider>
    ) : (
      <main className="app">
        <h1>SIDEQUEST</h1>
        <p className="error">
          No contract address yet. Deploy the contract (<code>npm run deploy:sepolia</code>), run <code>npm run export</code>, then restart the frontend.
        </p>
      </main>
    )}
  </StrictMode>,
);
