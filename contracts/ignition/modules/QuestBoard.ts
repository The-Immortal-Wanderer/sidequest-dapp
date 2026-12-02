import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("QuestBoardModule", (m) => ({ questBoard: m.contract("QuestBoard") }));
