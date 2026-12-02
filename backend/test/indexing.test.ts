// End-to-end backend tests: Alchemy webhook -> PostgreSQL -> REST API, plus reconciler confirmation and reorg handling.
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { Reconciler } from "../src/indexer/reconciler.ts";
import { blockHash, db, encodeLog, FakeChain, now, resetDb, txHash, webhookDelivery } from "./helpers.ts";

const POSTER = "0x00000000000000000000000000000000000000a1";
const HUNTER = "0x00000000000000000000000000000000000000b2";
const REWARD = 20_000_000_000_000_000n; // 0.02 ETH -> hunter XP 100 + 20

function setup() {
  const chain = new FakeChain();
  const reconciler = new Reconciler(db, chain, { deployBlock: 100, confirmations: 2, logChunkBlocks: 10, maxBlocksPerTick: 1000, intervalMs: 1000 });
  const app = createApp({ db, chain, getLastConfirmedBlock: () => reconciler.lastConfirmedBlock() });
  return { chain, reconciler, app };
}

type Log = ReturnType<typeof encodeLog>;
const posted = (id: number, block: number, o: { category?: number; deadline?: number; reward?: bigint; title?: string } = {}, logIndex = 0) =>
  encodeLog("QuestPosted", [id, POSTER, o.reward ?? REWARD, o.deadline ?? now() + 3600, o.category ?? 0, o.title ?? `Quest ${id}`, "desc"], block, logIndex);
const claimed = (id: number, block: number, hash?: string) => encodeLog("QuestClaimed", [id, HUNTER], block, 0, hash);
const submitted = (id: number, block: number) => encodeLog("WorkSubmitted", [id, HUNTER, "https://proof"], block);
const completed = (id: number, block: number) => encodeLog("QuestCompleted", [id, HUNTER, REWARD], block);
const withdrawn = (block: number) => encodeLog("Withdrawn", [HUNTER, REWARD], block);

async function deliver(app: ReturnType<typeof setup>["app"], id: string, block: number, logs: Log[], hash?: string) {
  const { body, signature } = webhookDelivery(id, block, logs, hash);
  return request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", signature).send(body);
}

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("Alchemy webhook ingestion", () => {
  it("rejects forged deliveries", async () => {
    const { app } = setup();
    const { body } = webhookDelivery("whevt_x", 101, [posted(1, 101)]);
    const res = await request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", "00".repeat(32)).send(body);
    expect(res.status).toBe(401);
    expect(await db.quest.count()).toBe(0);
  });

  it("is idempotent: a retried delivery changes nothing", async () => {
    const { app } = setup();
    const logs = [posted(1, 101)];
    await deliver(app, "whevt_1", 101, logs);
    const again = await deliver(app, "whevt_1", 101, logs);
    expect(again.body).toEqual({ ok: true, duplicate: true });
    expect(await db.chainEvent.count()).toBe(1);
  });

  it("derives the full quest lifecycle, XP, badges and balances from events", async () => {
    const { app } = setup();
    await deliver(app, "w1", 101, [posted(1, 101)]);
    expect((await request(app).get("/api/quests/1")).body).toMatchObject({ status: "open", hunter: null, pending: true });
    await deliver(app, "w2", 102, [claimed(1, 102)]);
    await deliver(app, "w3", 103, [submitted(1, 103)]);
    expect((await request(app).get("/api/quests/1")).body).toMatchObject({ status: "submitted", hunter: HUNTER, proof: "https://proof" });
    await deliver(app, "w4", 104, [completed(1, 104)]);

    const quest = (await request(app).get("/api/quests/1")).body;
    expect(quest).toMatchObject({ status: "completed", xpReward: 120, rewardWei: REWARD.toString() });
    expect(quest.timeline.map((t: { kind: string }) => t.kind)).toEqual(["POSTED", "CLAIMED", "SUBMITTED", "COMPLETED"]);

    const hunter = (await request(app).get(`/api/players/${HUNTER}`)).body;
    expect(hunter.xp).toBe(120);
    expect(hunter.withdrawableWei).toBe(REWARD.toString());
    expect(hunter.badges.find((b: { id: string }) => b.id === "first-blood").earned).toBe(true);
    expect(hunter.stats.completed).toBe(1);
    const poster = (await request(app).get(`/api/players/${POSTER}`)).body;
    expect(poster.stats).toMatchObject({ posted: 1, spentWei: REWARD.toString() });

    await deliver(app, "w5", 105, [withdrawn(105)]);
    expect((await request(app).get(`/api/players/${HUNTER}`)).body.withdrawableWei).toBe("0");
    const feed = (await request(app).get("/api/activity?limit=3")).body;
    expect(feed[0].kind).toBe("WITHDRAWN");
    const board = (await request(app).get("/api/leaderboard")).body;
    expect(board[0]).toMatchObject({ rank: 1, address: HUNTER, xp: 120 });
    const stats = (await request(app).get("/api/stats")).body;
    expect(stats).toMatchObject({ quests: 1, completed: 1, players: 2, totalPaidWei: REWARD.toString() });
  });

  it("defers an activity that arrives before its quest, and the reconciler repairs it", async () => {
    const { app, chain, reconciler } = setup();
    const post = posted(1, 101);
    const claim = claimed(1, 102);
    await deliver(app, "whevt_c", 102, [claim]); // out of order
    expect(await db.questActivity.count()).toBe(0);

    chain.logs = [post, claim];
    chain.head = 110;
    await reconciler.tick();
    expect(await db.questActivity.count()).toBe(1);
    expect((await request(app).get("/api/quests/1")).body).toMatchObject({ status: "claimed", hunter: HUNTER, pending: false });
  });
});

describe("Reconciler", () => {
  it("backfills history from the deploy block and confirms events", async () => {
    const { chain, reconciler, app } = setup();
    chain.logs = [posted(1, 101), claimed(1, 105), submitted(1, 130)];
    chain.head = 131; // confirmations = 2 -> safe head 129
    const r = await reconciler.tick();
    expect(r).toMatchObject({ from: 100, to: 129 });
    expect((await request(app).get("/api/quests/1")).body.status).toBe("claimed"); // block 130 not final yet
    expect(await db.chainEvent.count({ where: { confirmed: false } })).toBe(0);

    chain.head = 140;
    await reconciler.tick();
    expect((await request(app).get("/api/quests/1")).body).toMatchObject({ status: "submitted", pending: false });
  });

  it("rolls back a claim that was reorged out of the canonical chain", async () => {
    const { app, chain, reconciler } = setup();
    const post = posted(1, 101);
    const orphanClaim = claimed(1, 105, blockHash(105, "f")); // on a fork
    await deliver(app, "whevt_p", 101, [post]);
    await deliver(app, "whevt_o", 105, [orphanClaim], blockHash(105, "f"));
    expect((await request(app).get("/api/quests/1")).body).toMatchObject({ status: "claimed", hunter: HUNTER });

    chain.logs = [post]; // canonical chain: the claim never happened
    chain.head = 120;
    const r = await reconciler.tick();
    expect(r?.removed).toBe(1);
    expect((await request(app).get("/api/quests/1")).body).toMatchObject({ status: "open", hunter: null });
  });

  it("ignores late webhook retries for blocks already finalized", async () => {
    const { app, chain, reconciler } = setup();
    chain.logs = [posted(1, 101)];
    chain.head = 150;
    await reconciler.tick(); // finalized up to 148
    await deliver(app, "whevt_late", 120, [encodeLog("QuestClaimed", [1, HUNTER], 120, 0, blockHash(120), txHash())]);
    expect(await db.questActivity.count()).toBe(0); // reconciler data is authoritative for finalized blocks
  });
});

describe("API filters", () => {
  it("filters quests by status (incl. expired), category and hunter", async () => {
    const { app, chain, reconciler } = setup();
    chain.logs = [
      posted(1, 101, { category: 0 }),
      posted(2, 102, { category: 1, deadline: now() - 60 }), // open but past deadline -> expired
      posted(3, 103, { category: 1 }),
      claimed(3, 104),
      posted(4, 105, { category: 2, reward: 1n }),
    ];
    chain.head = 120;
    await reconciler.tick();

    const ids = async (qs: string) => (await request(app).get(`/api/quests?${qs}`)).body.items.map((q: { id: number }) => q.id).sort();
    expect(await ids("status=open")).toEqual([1, 4]); // expired quest 2 excluded
    expect(await ids("status=expired")).toEqual([2]);
    expect(await ids("status=claimed")).toEqual([3]);
    expect(await ids("category=1")).toEqual([2, 3]);
    expect(await ids(`hunter=${HUNTER}`)).toEqual([3]);
    expect(await ids(`poster=${POSTER}`)).toEqual([1, 2, 3, 4]);
    const byReward = (await request(app).get("/api/quests?sort=reward")).body.items;
    expect(byReward[byReward.length - 1].id).toBe(4);
    expect((await request(app).get("/api/quests/2")).body.expired).toBe(true);
  });

  it("returns a zeroed profile for an unknown valid address", async () => {
    const { app } = setup();
    const res = await request(app).get(`/api/players/${HUNTER}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ xp: 0, level: 1, withdrawableWei: "0" });
    expect(res.body.badges.every((b: { earned: boolean }) => !b.earned)).toBe(true);
  });
});

describe("API validation", () => {
  it("returns 400 for invalid input and 404 for unknown resources", async () => {
    const { app } = setup();
    expect((await request(app).get("/api/quests?status=bogus")).status).toBe(400);
    expect((await request(app).get("/api/quests/abc")).status).toBe(400);
    expect((await request(app).get("/api/players/0x123")).status).toBe(400);
    expect((await request(app).get("/api/leaderboard?limit=1000")).status).toBe(400);
    expect((await request(app).get("/api/quests/999")).status).toBe(404);
    expect((await request(app).get("/api/nope")).status).toBe(404);
  });
});
