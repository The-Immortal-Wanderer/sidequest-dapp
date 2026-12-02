import { Router } from "express";
import { env } from "../config/env.ts";
import type { ChainReader } from "../lib/chain.ts";
import type { Db } from "../lib/db.ts";
import { loadWorld } from "../services/world.ts";
import type { Stats } from "./dto.ts";

export function systemRouter(db: Db, chain: ChainReader, getLastConfirmedBlock: () => Promise<number>) {
  const r = Router();

  // Liveness: the process is up.
  r.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Readiness: dependencies reachable (use for load balancers / orchestrators).
  r.get("/ready", async (_req, res) => {
    const withTimeout = <T>(p: Promise<T>) => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 5_000))]);
    const [dbOk, head] = await Promise.allSettled([withTimeout(db.$queryRaw`SELECT 1`), withTimeout(chain.getBlockNumber())]);
    const ok = dbOk.status === "fulfilled" && head.status === "fulfilled";
    res.status(ok ? 200 : 503).json({ ok, database: dbOk.status === "fulfilled", rpc: head.status === "fulfilled" });
  });

  // GET /api/stats -> global numbers + indexer sync status
  r.get("/api/stats", async (_req, res) => {
    const [world, lastConfirmedBlock, head] = await Promise.all([
      loadWorld(db),
      getLastConfirmedBlock(),
      chain.getBlockNumber().catch(() => null),
    ]);
    const sum = (qs: { rewardWei: string }[]) => qs.reduce((t, q) => t + BigInt(q.rewardWei), 0n).toString();
    const completed = world.quests.filter((q) => q.status === "completed");
    const stats: Stats = {
      quests: world.quests.length,
      open: world.quests.filter((q) => q.status === "open" && !q.expired).length,
      completed: completed.length,
      players: world.players.size,
      totalBountyWei: sum(world.quests),
      totalPaidWei: sum(completed),
      chainId: env.chainId,
      contract: env.contractAddress,
      sync: { lastConfirmedBlock, chainHead: head, lagBlocks: head === null ? null : head - lastConfirmedBlock, webhookEnabled: env.webhookEnabled },
    };
    res.json(stats);
  });

  return r;
}
