// Typed client for the Express backend. The frontend never reads the chain for data - the backend is the read layer.
import { API_URL } from "../config";
import type { ActivityItem, LeaderRow, Page, PlayerProfile, QuestDetail, QuestSummary, Stats } from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { signal, headers: { accept: "application/json" } });
  } catch {
    throw new ApiError(0, "Cannot reach the backend. Is it running?");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export interface QuestParams {
  status?: string;
  category?: number;
  sort?: "newest" | "reward" | "deadline";
  page?: number;
}

export const api = {
  quests: (p: QuestParams = {}, signal?: AbortSignal) => {
    const qs = new URLSearchParams();
    if (p.status) qs.set("status", p.status);
    if (p.category !== undefined) qs.set("category", String(p.category));
    if (p.sort) qs.set("sort", p.sort);
    qs.set("page", String(p.page ?? 1));
    return get<Page<QuestSummary>>(`/api/quests?${qs}`, signal);
  },
  quest: (id: number, signal?: AbortSignal) => get<QuestDetail>(`/api/quests/${id}`, signal),
  player: (address: string, signal?: AbortSignal) => get<PlayerProfile>(`/api/players/${address}`, signal),
  leaderboard: (by: "xp" | "earned" = "xp", limit = 20, signal?: AbortSignal) =>
    get<LeaderRow[]>(`/api/leaderboard?by=${by}&limit=${limit}`, signal),
  activity: (limit = 20, signal?: AbortSignal) => get<ActivityItem[]>(`/api/activity?limit=${limit}`, signal),
  stats: (signal?: AbortSignal) => get<Stats>("/api/stats", signal),
};
