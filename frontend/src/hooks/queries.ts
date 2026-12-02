// Server state via TanStack Query: caching, background refetch, faster polling while a quest is in flight.
import { useQuery } from "@tanstack/react-query";
import { api, type QuestParams } from "../lib/api";

export const keys = {
  quests: (p: QuestParams) => ["quests", p] as const,
  quest: (id: number) => ["quest", id] as const,
  player: (address?: string) => ["player", address] as const,
  leaderboard: (by: string) => ["leaderboard", by] as const,
  activity: ["activity"] as const,
  stats: ["stats"] as const,
};

export const useQuests = (params: QuestParams) =>
  useQuery({ queryKey: keys.quests(params), queryFn: ({ signal }) => api.quests(params, signal), refetchInterval: 15_000, placeholderData: (prev) => prev });

export const useQuest = (id: number) =>
  useQuery({
    queryKey: keys.quest(id),
    queryFn: ({ signal }) => api.quest(id, signal),
    refetchInterval: (q) => {
      const d = q.state.data;
      return d && (d.pending || d.status === "claimed" || d.status === "submitted") ? 5_000 : 30_000;
    },
  });

export const usePlayer = (address?: string) =>
  useQuery({ queryKey: keys.player(address), queryFn: ({ signal }) => api.player(address!, signal), enabled: !!address, refetchInterval: 15_000 });

export const useLeaderboard = (by: "xp" | "earned" = "xp") =>
  useQuery({ queryKey: keys.leaderboard(by), queryFn: ({ signal }) => api.leaderboard(by, 20, signal), refetchInterval: 15_000 });

export const useActivity = () => useQuery({ queryKey: keys.activity, queryFn: ({ signal }) => api.activity(20, signal), refetchInterval: 10_000 });

export const useStats = () => useQuery({ queryKey: keys.stats, queryFn: ({ signal }) => api.stats(signal), refetchInterval: 15_000 });
