import { Router } from "express";
import { z } from "zod";
import type { Db } from "../lib/db.ts";
import { emptyProfile, loadWorld } from "../services/world.ts";
import type { LeaderRow } from "./dto.ts";
import { address } from "./validation.ts";

const leaderQuery = z.object({
  by: z.enum(["xp", "earned"]).default("xp"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export function playersRouter(db: Db) {
  const r = Router();

  // GET /api/players/:address  (unknown but valid address -> zeroed profile)
  r.get("/players/:address", async (req, res) => {
    const addr = address.parse(req.params.address);
    const { players } = await loadWorld(db);
    res.json(players.get(addr) ?? emptyProfile(addr));
  });

  // GET /api/leaderboard?by=xp|earned&limit=20
  r.get("/leaderboard", async (req, res) => {
    const q = leaderQuery.parse(req.query);
    const { players } = await loadWorld(db);
    const sorted = [...players.values()].sort((a, b) => {
      if (q.by === "earned") {
        const d = BigInt(b.stats.earnedWei) - BigInt(a.stats.earnedWei);
        if (d !== 0n) return d > 0n ? 1 : -1;
      }
      return b.xp - a.xp || a.address.localeCompare(b.address);
    });
    const rows: LeaderRow[] = sorted.slice(0, q.limit).map((p, i) => ({
      rank: i + 1, address: p.address, xp: p.xp, level: p.level, rankTitle: p.rankTitle,
      completed: p.stats.completed, earnedWei: p.stats.earnedWei, badgeCount: p.badges.filter((b) => b.earned).length,
    }));
    res.json(rows);
  });

  return r;
}
