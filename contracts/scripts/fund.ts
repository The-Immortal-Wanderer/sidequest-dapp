// Send test ETH from the deployer to another account (Sepolia).
//   PowerShell: $env:TO="0x..."; $env:ETH="0.005"; npm run fund:sepolia -w contracts
import { network } from "hardhat";

const to = process.env.TO;
const amount = process.env.ETH ?? "0.005";
if (!to) throw new Error("Set TO=<address> (and optionally ETH=<amount>)");

const { ethers } = await network.create();
const [deployer] = await ethers.getSigners();
const tx = await deployer.sendTransaction({ to, value: ethers.parseEther(amount) });
console.log(`sending ${amount} ETH to ${to}... ${tx.hash}`);
await tx.wait();
console.log("✔ done");
