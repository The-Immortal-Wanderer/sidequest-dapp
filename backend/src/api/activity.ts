import { Router } from "express";
import { z } from "zod";
import type { Db } from "../lib/db.ts";
import { loadWorld } from "../services/world.ts";

const query = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) });

export function activityRouter(db: Db) {
  const r = Router();

  // GET /api/activity?limit=20 -> newest first
  r.get("/activity", async (req, res) => {
    const { limit } = query.parse(req.query);
    const { activity } = await loadWorld(db);
    res.json(activity.slice(0, limit));
  });

  return r;
}
