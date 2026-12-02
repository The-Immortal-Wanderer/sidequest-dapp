import { describe, expect, it } from "vitest";
import { computeBadges, computeXp, type PlayerFacts } from "../src/game/badges.ts";
import { type ActivityLike, deriveQuest } from "../src/game/questState.ts";
import {
  levelFor,
  questXp,
  rankTitle,
  xpForLevel,
} from "../src/game/xp.ts";

const HOUR = 60 * 60 * 1000;
const DEADLINE = new Date("2030-01-01T00:00:00Z");
const NOW = new Date("2029-01-01T00:00:00Z");
const T0 = new Date("2028-06-01T00:00:00Z");

function act(
  kind: ActivityLike["kind"],
  blockNumber: number,
  at: Date,
  extra: Partial<ActivityLike> = {},
): ActivityLike {
  return { kind, actor: "0xhunter", note: null, amountWei: null, blockNumber, logIndex: 0, at, ...extra };
}

function badge(facts: PlayerFacts, id: string): boolean {
  const b = computeBadges(facts).find((x) => x.id === id);
  if (!b) throw new Error(`missing badge ${id}`);
  return b.earned;
}

const completed = (over: Partial<PlayerFacts["completed"][number]> = {}): PlayerFacts["completed"][number] => ({
  rewardWei: "1000000000000000",
  category: 0,
  claimedAt: T0,
  firstSubmittedAt: new Date(T0.getTime() + 2 * HOUR),
  wasRejected: false,
  ...over,
});

describe("levels", () => {
  it("xpForLevel follows 50 * L * (L - 1)", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(xpForLevel(4)).toBe(600);
    expect(xpForLevel(5)).toBe(1000);
  });

  it("0 XP is level 1", () => {
    expect(levelFor(0).level).toBe(1);
  });

  it("99 XP is still level 1", () => {
    const l = levelFor(99);
    expect(l.level).toBe(1);
    expect(l.nextXp).toBe(100);
    expect(l.progress).toBeCloseTo(0.99, 5);
  });

  it("100 XP is level 2", () => {
    const l = levelFor(100);
    expect(l.level).toBe(2);
    expect(l.floorXp).toBe(100);
    expect(l.nextXp).toBe(300);
    expect(l.progress).toBe(0);
  });

  it("300 XP is level 3", () => {
    expect(levelFor(300).level).toBe(3);
    expect(levelFor(599).level).toBe(3);
    expect(levelFor(600).level).toBe(4);
  });

  it("rank titles map by level band", () => {
    expect(rankTitle(1)).toBe("Wanderer");
    expect(rankTitle(2)).toBe("Apprentice");
    expect(rankTitle(3)).toBe("Apprentice");
    expect(rankTitle(4)).toBe("Adventurer");
    expect(rankTitle(6)).toBe("Veteran");
    expect(rankTitle(8)).toBe("Champion");
    expect(rankTitle(10)).toBe("Legend");
  });
});

describe("questXp and computeXp", () => {
  it("bonus is 1 XP per 0.001 ETH and is capped at 400", () => {
    expect(questXp("0")).toBe(100);
    expect(questXp("999999999999999")).toBe(100); // just under 0.001 ETH
    expect(questXp("1000000000000000")).toBe(101); // 0.001 ETH
    expect(questXp("100000000000000000")).toBe(200); // 0.1 ETH
    expect(questXp("400000000000000000")).toBe(500); // 0.4 ETH = cap reached
    expect(questXp("10000000000000000000000")).toBe(500); // huge reward still capped
  });

  it("computeXp sums hunter XP and poster XP (cancelled posts give nothing)", () => {
    const xp = computeXp({
      completed: [completed({ rewardWei: "1000000000000000" })], // 101
      posted: [
        { rewardWei: "1", status: "completed" }, // 10 + 30
        { rewardWei: "1", status: "open" }, // 10
        { rewardWei: "1", status: "cancelled" }, // 0
      ],
    });
    expect(xp).toBe(101 + 40 + 10);
    expect(levelFor(xp).level).toBe(2);
  });
});

describe("badges", () => {
  const none: PlayerFacts = { completed: [], posted: [] };

  it("returns all seven badges, all locked for empty facts", () => {
    const all = computeBadges(none);
    expect(all.map((b) => b.id).sort()).toEqual(
      ["comeback", "first-blood", "hat-trick", "high-roller", "patron", "polymath", "speedrunner"].sort(),
    );
    expect(all.every((b) => b.earned === false)).toBe(true);
  });

  it("first-blood: earned with 1 completion, not with 0", () => {
    expect(badge(none, "first-blood")).toBe(false);
    expect(badge({ ...none, completed: [completed()] }, "first-blood")).toBe(true);
  });

  it("hat-trick: needs 3 completions", () => {
    expect(badge({ ...none, completed: [completed(), completed()] }, "hat-trick")).toBe(false);
    expect(badge({ ...none, completed: [completed(), completed(), completed()] }, "hat-trick")).toBe(true);
  });

  it("polymath: needs 3 distinct categories", () => {
    const two = { ...none, completed: [completed({ category: 1 }), completed({ category: 2 }), completed({ category: 1 })] };
    const three = { ...none, completed: [...two.completed, completed({ category: 3 })] };
    expect(badge(two, "polymath")).toBe(false);
    expect(badge(three, "polymath")).toBe(true);
  });

  it("speedrunner: first submission strictly under 1 hour after claim", () => {
    const slow = completed({ firstSubmittedAt: new Date(T0.getTime() + HOUR) }); // exactly 1h -> not earned
    const fast = completed({ firstSubmittedAt: new Date(T0.getTime() + HOUR - 1) });
    expect(badge({ ...none, completed: [slow] }, "speedrunner")).toBe(false);
    expect(badge({ ...none, completed: [fast] }, "speedrunner")).toBe(true);
  });

  it("comeback: completed a quest that had been rejected", () => {
    expect(badge({ ...none, completed: [completed({ wasRejected: false })] }, "comeback")).toBe(false);
    expect(badge({ ...none, completed: [completed({ wasRejected: true })] }, "comeback")).toBe(true);
  });

  it("patron: needs 3 posted quests that were not cancelled", () => {
    const two = { ...none, posted: [{ rewardWei: "1", status: "open" as const }, { rewardWei: "1", status: "cancelled" as const }, { rewardWei: "1", status: "open" as const }] };
    const three = { ...none, posted: [...two.posted, { rewardWei: "1", status: "completed" as const }] };
    expect(badge(two, "patron")).toBe(false);
    expect(badge(three, "patron")).toBe(true);
  });

  it("high-roller: a single post with reward >= 0.05 ETH", () => {
    expect(badge({ ...none, posted: [{ rewardWei: "49999999999999999", status: "open" }] }, "high-roller")).toBe(false);
    expect(badge({ ...none, posted: [{ rewardWei: "50000000000000000", status: "open" }] }, "high-roller")).toBe(true);
  });
});

describe("deriveQuest", () => {
  it("folds claim -> submit -> reject -> submit -> complete", () => {
    const acts = [
      act("CLAIMED", 10, new Date("2028-06-01T01:00:00Z"), { actor: "0xA", logIndex: 0 }),
      act("SUBMITTED", 11, new Date("2028-06-01T02:00:00Z"), { note: "proof1", logIndex: 0 }),
      act("REJECTED", 12, new Date("2028-06-01T03:00:00Z"), { logIndex: 0 }),
      act("SUBMITTED", 13, new Date("2028-06-01T04:00:00Z"), { note: "proof2", logIndex: 0 }),
      act("COMPLETED", 14, new Date("2028-06-01T05:00:00Z"), { logIndex: 0 }),
    ];
    const q = deriveQuest(DEADLINE, acts, NOW);
    expect(q.status).toBe("completed");
    expect(q.hunter).toBe("0xA");
    expect(q.proof).toBe("proof2");
    expect(q.rejectCount).toBe(1);
    expect(q.wasRejected).toBe(true);
    expect(q.claimedAt?.toISOString()).toBe("2028-06-01T01:00:00.000Z");
    expect(q.firstSubmittedAt?.toISOString()).toBe("2028-06-01T02:00:00.000Z");
    expect(q.submittedAt?.toISOString()).toBe("2028-06-01T04:00:00.000Z");
    expect(q.completedAt?.toISOString()).toBe("2028-06-01T05:00:00.000Z");
    expect(q.cancelledAt).toBeNull();
    expect(q.expired).toBe(false);
  });

  it("status is claimed after a rejection, before resubmission", () => {
    const q = deriveQuest(DEADLINE, [
      act("CLAIMED", 1, T0),
      act("SUBMITTED", 2, T0, { note: "p" }),
      act("REJECTED", 3, T0),
    ], NOW);
    expect(q.status).toBe("claimed");
    expect(q.rejectCount).toBe(1);
  });

  it("cancel sets cancelled status and cancelledAt", () => {
    const q = deriveQuest(DEADLINE, [act("CANCELLED", 5, T0)], NOW);
    expect(q.status).toBe("cancelled");
    expect(q.cancelledAt).toEqual(T0);
    expect(q.hunter).toBeNull();
    expect(q.expired).toBe(false);
  });

  it("open quest past deadline is expired; claimed past deadline is expired; submitted is not", () => {
    expect(deriveQuest(DEADLINE, [], DEADLINE).expired).toBe(true);
    expect(deriveQuest(DEADLINE, [act("CLAIMED", 1, T0)], new Date(DEADLINE.getTime() + 1)).expired).toBe(true);
    expect(deriveQuest(DEADLINE, [act("CLAIMED", 1, T0), act("SUBMITTED", 2, T0, { note: "x" })], new Date(DEADLINE.getTime() + 1)).expired).toBe(false);
    expect(deriveQuest(DEADLINE, [], new Date(DEADLINE.getTime() - 1)).expired).toBe(false);
  });

  it("sorts out-of-order input by (blockNumber, logIndex) and does not mutate it", () => {
    const completedAct = act("COMPLETED", 20, T0, { logIndex: 0 });
    const submitted = act("SUBMITTED", 15, T0, { note: "late-in-array", logIndex: 1 });
    const claimed = act("CLAIMED", 15, T0, { actor: "0xB", logIndex: 0 });
    const input = [completedAct, submitted, claimed];
    const q = deriveQuest(DEADLINE, input, NOW);
    expect(q.status).toBe("completed");
    expect(q.hunter).toBe("0xB");
    expect(q.proof).toBe("late-in-array");
    expect(input[0]).toBe(completedAct); // input array untouched
  });

  it("uses logIndex to order events within the same block", () => {
    const q = deriveQuest(DEADLINE, [
      act("COMPLETED", 7, T0, { logIndex: 2 }),
      act("CANCELLED", 7, T0, { logIndex: 1 }),
    ], NOW);
    expect(q.status).toBe("completed");
  });

  it("firstSubmittedAt stays at the first submission while submittedAt tracks the latest", () => {
    const q = deriveQuest(DEADLINE, [
      act("SUBMITTED", 1, new Date("2028-06-01T00:00:00Z"), { note: "a" }),
      act("SUBMITTED", 2, new Date("2028-06-02T00:00:00Z"), { note: "b" }),
    ], NOW);
    expect(q.firstSubmittedAt?.toISOString()).toBe("2028-06-01T00:00:00.000Z");
    expect(q.submittedAt?.toISOString()).toBe("2028-06-02T00:00:00.000Z");
    expect(q.proof).toBe("b");
  });
});
