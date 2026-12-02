import { contractInterface, type RawLog } from "../lib/chain.ts";

export type AppEvent =
  | { name: "QuestPosted"; args: { questId: number; poster: string; reward: string; deadline: number; category: number; title: string; description: string } }
  | { name: "QuestClaimed"; args: { questId: number; hunter: string } }
  | { name: "WorkSubmitted"; args: { questId: number; hunter: string; proof: string } }
  | { name: "SubmissionRejected"; args: { questId: number; hunter: string; reason: string } }
  | { name: "QuestCompleted"; args: { questId: number; hunter: string; reward: string } }
  | { name: "QuestCancelled"; args: { questId: number; poster: string; refund: string } }
  | { name: "Withdrawn"; args: { account: string; amount: string } };

export type DecodedLog = AppEvent & {
  id: string; // `${txHash}:${logIndex}`
  blockNumber: number;
  blockHash: string;
  blockTimestamp: number;
  txHash: string;
  logIndex: number;
};

/** Decode one of OUR seven events; returns null for anything else (none expected). */
export function decodeLog(log: RawLog, blockTimestamp: number): DecodedLog | null {
  let parsed;
  try {
    parsed = contractInterface.parseLog({ topics: log.topics, data: log.data });
  } catch {
    return null;
  }
  if (!parsed) return null;

  const base = {
    id: `${log.transactionHash.toLowerCase()}:${log.logIndex}`,
    blockNumber: log.blockNumber,
    blockHash: log.blockHash.toLowerCase(),
    blockTimestamp,
    txHash: log.transactionHash.toLowerCase(),
    logIndex: log.logIndex,
  };
  const a = parsed.args;
  const addr = (v: unknown) => String(v).toLowerCase();
  switch (parsed.name) {
    case "QuestPosted":
      return {
        ...base,
        name: "QuestPosted",
        args: {
          questId: Number(a.questId),
          poster: addr(a.poster),
          reward: a.reward.toString(),
          deadline: Number(a.deadline),
          category: Number(a.category),
          title: String(a.title),
          description: String(a.description),
        },
      };
    case "QuestClaimed":
      return { ...base, name: "QuestClaimed", args: { questId: Number(a.questId), hunter: addr(a.hunter) } };
    case "WorkSubmitted":
      return { ...base, name: "WorkSubmitted", args: { questId: Number(a.questId), hunter: addr(a.hunter), proof: String(a.proof) } };
    case "SubmissionRejected":
      return { ...base, name: "SubmissionRejected", args: { questId: Number(a.questId), hunter: addr(a.hunter), reason: String(a.reason) } };
    case "QuestCompleted":
      return { ...base, name: "QuestCompleted", args: { questId: Number(a.questId), hunter: addr(a.hunter), reward: a.reward.toString() } };
    case "QuestCancelled":
      return { ...base, name: "QuestCancelled", args: { questId: Number(a.questId), poster: addr(a.poster), refund: a.refund.toString() } };
    case "Withdrawn":
      return { ...base, name: "Withdrawn", args: { account: addr(a.account), amount: a.amount.toString() } };
    default:
      return null;
  }
}
