import { Contract, Interface, type Signer } from "ethers";
import { CONTRACT_ABI, CONTRACT_ADDRESS } from "../generated/contract";

export const contractInterface = new Interface(CONTRACT_ABI);
export const isContractConfigured = !/^0x0{40}$/.test(CONTRACT_ADDRESS);

export function appContract(signer: Signer) {
  return new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
}

export const FRIENDLY: Record<string, string> = {
  ZeroReward: "A quest needs some loot — enter a reward above 0.",
  InvalidTitle: "Title must be 1–80 characters.",
  InvalidDescription: "Description must be at most 500 characters.",
  InvalidCategory: "Pick one of the five quest categories.",
  InvalidDeadline: "Deadline must be in the future, at most 90 days away.",
  InvalidNote: "Proof / reason must be 1–200 characters (a reason may be empty).",
  QuestNotFound: "This quest does not exist.",
  WrongStatus: "This quest has moved on — refresh to see its current state.",
  NotPoster: "Only the quest poster can do that.",
  NotHunter: "Only the hunter on this quest can do that.",
  CannotClaimOwnQuest: "You can't accept your own quest.",
  DeadlinePassed: "This quest's deadline has passed.",
  CannotCancelYet: "A hunter is on this quest — you can cancel only after the deadline.",
  NothingToWithdraw: "No loot to claim yet.",
  TransferFailed: "The payout transfer failed. Try again.",
};

/** Turn wallet / RPC / contract errors into a sentence a user understands. */
export function explainError(err: unknown): string {
  const e = err as { code?: string | number; data?: string; info?: { error?: { data?: string; code?: number } }; shortMessage?: string; message?: string };
  if (e.code === "ACTION_REJECTED" || e.code === 4001 || e.info?.error?.code === 4001) return "You rejected the request in your wallet.";
  if (e.code === "INSUFFICIENT_FUNDS") return "Not enough ETH to pay for this transaction.";
  const data = e.data ?? e.info?.error?.data;
  if (typeof data === "string" && data.startsWith("0x") && data.length >= 10) {
    try {
      const parsed = contractInterface.parseError(data);
      if (parsed) return FRIENDLY[parsed.name] ?? `Contract rejected the transaction: ${parsed.name}`;
    } catch {
      /* not one of our errors */
    }
  }
  return e.shortMessage ?? e.message ?? "Something went wrong.";
}
