import { Router } from "express";
import { z } from "zod";
import type { Db } from "../lib/db.ts";
import { loadWorld, toSummary } from "../services/world.ts";
import type { Page, QuestSummary } from "./dto.ts";
import { address } from "./validation.ts";

const PAGE_SIZE = 12;
const listQuery = z.object({
  status: z.enum(["open", "claimed", "submitted", "completed", "cancelled", "expired"]).optional(),
  category: z.coerce.number().int().min(0).max(4).optional(),
  poster: address.optional(),
  hunter: address.optional(),
  sort: z.enum(["newest", "reward", "deadline"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
});
const idParam = z.object({ id: z.coerce.number().int().positive() });

const cmpBig = (a: bigint, b: bigint) => (a < b ? -1 : a > b ? 1 : 0);

export function questsRouter(db: Db) {
  const r = Router();

  // GET /api/quests?status=&category=&poster=&hunter=&sort=&page=
  r.get("/", async (req, res) => {
    const q = listQuery.parse(req.query);
    const { quests } = await loadWorld(db);
    const matches = quests.filter((x) => {
      if (q.status === "expired") {
        if (!x.expired) return false;
      } else if (q.status === "open" || q.status === "claimed") {
        if (x.status !== q.status || x.expired) return false;
      } else if (q.status && x.status !== q.status) return false;
      if (q.category !== undefined && x.category !== q.category) return false;
      if (q.poster && x.poster !== q.poster) return false;
      if (q.hunter && x.hunter !== q.hunter) return false;
      return true;
    });
    matches.sort((a, b) =>
      q.sort === "reward" ? cmpBig(BigInt(b.rewardWei), BigInt(a.rewardWei)) || b.id - a.id
      : q.sort === "deadline" ? a.deadline.localeCompare(b.deadline) || b.id - a.id
      : b.id - a.id,
    );
    const body: Page<QuestSummary> = {
      items: matches.slice((q.page - 1) * PAGE_SIZE, q.page * PAGE_SIZE).map(toSummary),
      total: matches.length,
      page: q.page,
      pageSize: PAGE_SIZE,
    };
    res.json(body);
  });

  // GET /api/quests/:id
  r.get("/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { quests } = await loadWorld(db);
    const found = quests.find((x) => x.id === id);
    if (!found) {
      res.status(404).json({ error: `quest ${id} not found` });
      return;
    }
    const { firstSubmittedAt: _f, claimedAtDate: _c, wasRejected: _w, ...detail } = found;
    res.json(detail);
  });

  return r;
}
