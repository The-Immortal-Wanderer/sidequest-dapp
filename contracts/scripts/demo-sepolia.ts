// Scripted Sepolia demo: runs a full quest lifecycle with a throwaway hunter wallet (no second key needed).
//   npm run demo:sepolia -w contracts        (asks for your keystore password)
// Poster = deployer (keystore key). The hunter is a random wallet funded by the poster; leftovers are swept back.
import { readFileSync } from "node:fs";
import path from "node:path";
import { Wallet } from "ethers";
import { network } from "hardhat";

const { ethers } = await network.create();
const { chainId } = await ethers.provider.getNetwork();
if (chainId !== 11155111n) throw new Error("demo-sepolia.ts is for Sepolia only");

const deployed = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, `../ignition/deployments/chain-${chainId}/deployed_addresses.json`), "utf8"),
);
const board = await ethers.getContractAt("QuestBoard", deployed["QuestBoardModule#QuestBoard"]);
const [poster] = await ethers.getSigners();
const hunter = new Wallet(Wallet.createRandom().privateKey, ethers.provider);
const asHunter = board.connect(hunter);

const step = async (label: string, tx: Promise<{ wait(): Promise<unknown>; hash: string }>) => {
  const t = await tx;
  await t.wait();
  console.log(`✔ ${label}  https://sepolia.etherscan.io/tx/${t.hash}`);
};

const now = (await ethers.provider.getBlock("latest"))!.timestamp;
const DAY = 86400;
const reward = ethers.parseEther("0.001");
const firstId = Number(await board.questCount()) + 1;

await step(`fund hunter ${hunter.address}`, poster.sendTransaction({ to: hunter.address, value: ethers.parseEther("0.003") }));
await step(`Q${firstId} posted`, board.postQuest("Fix the navbar overflow on the society site", "The mobile nav wraps badly under 400px.", 0, now + 3 * DAY, { value: reward }));
await step(`Q${firstId + 1} posted (stays open)`, board.postQuest("Design a poster for Blockchain Week", "A3 poster, club colours, PDF + source.", 1, now + 5 * DAY, { value: reward }));
await step(`Q${firstId} claimed`, asHunter.claimQuest(firstId));
await step(`Q${firstId} proof submitted`, asHunter.submitWork(firstId, "https://github.com/example/pr/1"));
await step(`Q${firstId} approved`, board.approveWork(firstId));
await step("hunter withdrew loot", asHunter.withdraw());

// Sweep the hunter's remaining ETH back to the poster (best effort).
try {
  const fee = await ethers.provider.getFeeData();
  const gasPrice = (fee.maxFeePerGas ?? fee.gasPrice ?? 0n) * 2n;
  const balance = await ethers.provider.getBalance(hunter.address);
  const cost = 21_000n * gasPrice;
  if (balance > cost) {
    await step("swept leftovers back", hunter.sendTransaction({ to: poster.address, value: balance - cost, gasLimit: 21_000n, maxFeePerGas: gasPrice, maxPriorityFeePerGas: gasPrice / 2n }));
  }
} catch (e) {
  console.log("(sweep skipped:", (e as Error).message, ")");
}
console.log(`Done: Q${firstId} completed, Q${firstId + 1} open. Hunter ${hunter.address} now has the XP and badges.`);
