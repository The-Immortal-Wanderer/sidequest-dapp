// Seed demo data on the LOCAL Hardhat node (never run against Sepolia). Exercises every QuestBoard event.
//   npm run chain  ->  npm run deploy:local  ->  npm run seed:local
import { readFileSync } from "node:fs";
import path from "node:path";
import { network } from "hardhat";

const { ethers } = await network.create();
const { chainId } = await ethers.provider.getNetwork();
if (chainId !== 31337n) throw new Error("seed.ts is for the local chain only");

const deployed = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, `../ignition/deployments/chain-${chainId}/deployed_addresses.json`), "utf8"),
);
const board = await ethers.getContractAt("QuestBoard", deployed["QuestBoardModule#QuestBoard"]);
const [master, hunter1, hunter2] = await ethers.getSigners();
const as = (s: typeof master) => board.connect(s);

const DAY = 86400;
const now = (await ethers.provider.getBlock("latest"))!.timestamp;
const eth = ethers.parseEther;
const step = async (label: string, tx: Promise<{ wait(): Promise<unknown> }>) => {
  await (await tx).wait();
  console.log(`✔ ${label}`);
};

const quests: [string, string, number, string, number][] = [
  ["Fix the navbar overflow on the society site", "The mobile nav wraps badly under 400px.", 0, "0.02", 3],
  ["Design a poster for Blockchain Week", "A3 poster, club colours, PDF + source.", 1, "0.05", 5],
  ["Summarise 3 papers on rollups", "One paragraph per paper.", 3, "0.01", 2],
  ["Proofread the club newsletter", "Check grammar and links.", 2, "0.005", 4],
  ["Find a venue for the hackathon", "Capacity 80, near campus.", 4, "0.008", 1],
];
for (const [i, [title, desc, cat, reward, days]] of quests.entries()) {
  await step(`Q${i + 1} posted: ${title}`, as(master).postQuest(title, desc, cat, now + days * DAY, { value: eth(reward) }));
}

await step("Q1 claimed by hunter #1", as(hunter1).claimQuest(1));
await step("Q1 work submitted", as(hunter1).submitWork(1, "https://github.com/example/pr/1"));
await step("Q1 approved", as(master).approveWork(1));
await step("hunter #1 withdrew loot", as(hunter1).withdraw());

await step("Q2 claimed by hunter #2", as(hunter2).claimQuest(2));
await step("Q2 work submitted", as(hunter2).submitWork(2, "https://example.com/poster-v1.pdf"));
await step("Q2 sent back", as(master).rejectWork(2, "Needs the event date"));
await step("Q2 resubmitted", as(hunter2).submitWork(2, "https://example.com/poster-v2.pdf"));

await step("Q3 cancelled & refunded", as(master).cancelQuest(3));
await step("Q5 claimed by hunter #1", as(hunter1).claimQuest(5));
console.log("Done: Q1 completed, Q2 submitted, Q3 cancelled, Q4 open, Q5 claimed.");
