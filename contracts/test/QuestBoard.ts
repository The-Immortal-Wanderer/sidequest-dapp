// TypeScript tests: how the backend/frontend experience QuestBoard (events, custom errors, pull payments).
import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const DAY = 86400;
const REWARD = ethers.parseEther("0.01");

describe("QuestBoard", function () {
  async function deployFixture() {
    const [poster, hunter, other] = await ethers.getSigners();
    const board = await ethers.deployContract("QuestBoard");
    const now = await networkHelpers.time.latest();
    return { board, poster, hunter, other, deadline: BigInt(now + 3 * DAY) };
  }

  async function postedFixture() {
    const f = await deployFixture();
    await f.board.connect(f.poster).postQuest("Fix navbar", "Overflow on mobile", 0, f.deadline, { value: REWARD });
    return f;
  }

  async function claimedFixture() {
    const f = await postedFixture();
    await f.board.connect(f.hunter).claimQuest(1);
    return f;
  }

  async function submittedFixture() {
    const f = await claimedFixture();
    await f.board.connect(f.hunter).submitWork(1, "https://github.com/example/pr/1");
    return f;
  }

  describe("postQuest", function () {
    it("emits QuestPosted with all args, stores the quest and escrows the reward", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(board.connect(poster).postQuest("Fix navbar", "Overflow", 0, deadline, { value: REWARD }))
        .to.emit(board, "QuestPosted")
        .withArgs(1n, poster.address, REWARD, deadline, 0n, "Fix navbar", "Overflow");
      const q = await board.getQuest(1);
      expect(q.poster).to.equal(poster.address);
      expect(q.hunter).to.equal(ethers.ZeroAddress);
      expect(q.reward).to.equal(REWARD);
      expect(q.deadline).to.equal(deadline);
      expect(q.category).to.equal(0n);
      expect(q.status).to.equal(1n); // Open
      expect(await ethers.provider.getBalance(await board.getAddress())).to.equal(REWARD);
    });

    it("increments quest ids starting at 1", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await board.connect(poster).postQuest("A", "", 1, deadline, { value: REWARD });
      await board.connect(poster).postQuest("B", "", 2, deadline, { value: REWARD });
      expect(await board.questCount()).to.equal(2n);
      expect((await board.getQuest(2)).category).to.equal(2n);
    });

    it("accepts boundary lengths (80-byte title, 500-byte description)", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(board.connect(poster).postQuest("t".repeat(80), "d".repeat(500), 4, deadline, { value: REWARD })).to.emit(
        board,
        "QuestPosted",
      );
    });

    it("reverts ZeroReward when no ETH is sent", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(board.connect(poster).postQuest("Fix", "", 0, deadline, { value: 0 })).to.be.revertedWithCustomError(
        board,
        "ZeroReward",
      );
    });

    it("reverts InvalidTitle for an empty title", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(board.connect(poster).postQuest("", "", 0, deadline, { value: REWARD })).to.be.revertedWithCustomError(
        board,
        "InvalidTitle",
      );
    });

    it("reverts InvalidTitle for an 81-byte title", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(
        board.connect(poster).postQuest("t".repeat(81), "", 0, deadline, { value: REWARD }),
      ).to.be.revertedWithCustomError(board, "InvalidTitle");
    });

    it("reverts InvalidDescription for a 501-byte description", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(
        board.connect(poster).postQuest("Fix", "d".repeat(501), 0, deadline, { value: REWARD }),
      ).to.be.revertedWithCustomError(board, "InvalidDescription");
    });

    it("reverts InvalidCategory for category 5", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      await expect(board.connect(poster).postQuest("Fix", "", 5, deadline, { value: REWARD })).to.be.revertedWithCustomError(
        board,
        "InvalidCategory",
      );
    });

    it("reverts InvalidDeadline for a deadline in the past", async function () {
      const { board, poster } = await networkHelpers.loadFixture(deployFixture);
      const now = await networkHelpers.time.latest();
      await expect(
        board.connect(poster).postQuest("Fix", "", 0, BigInt(now - 1), { value: REWARD }),
      ).to.be.revertedWithCustomError(board, "InvalidDeadline");
    });

    it("reverts InvalidDeadline for a deadline more than 90 days ahead", async function () {
      const { board, poster } = await networkHelpers.loadFixture(deployFixture);
      const now = await networkHelpers.time.latest();
      await expect(
        board.connect(poster).postQuest("Fix", "", 0, BigInt(now + 91 * DAY), { value: REWARD }),
      ).to.be.revertedWithCustomError(board, "InvalidDeadline");
    });
  });

  describe("claimQuest", function () {
    it("emits QuestClaimed and sets the hunter", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(hunter).claimQuest(1)).to.emit(board, "QuestClaimed").withArgs(1n, hunter.address);
      const q = await board.getQuest(1);
      expect(q.hunter).to.equal(hunter.address);
      expect(q.poster).to.equal(poster.address);
      expect(q.status).to.equal(2n); // Claimed
    });

    it("reverts CannotClaimOwnQuest when the poster claims", async function () {
      const { board, poster } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(poster).claimQuest(1)).to.be.revertedWithCustomError(board, "CannotClaimOwnQuest");
    });

    it("reverts WrongStatus when the quest is already claimed", async function () {
      const { board, other } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(other).claimQuest(1)).to.be.revertedWithCustomError(board, "WrongStatus").withArgs(1n, 2n);
    });

    it("reverts DeadlinePassed after the deadline", async function () {
      const { board, hunter, deadline } = await networkHelpers.loadFixture(postedFixture);
      await networkHelpers.time.increaseTo(deadline);
      await expect(board.connect(hunter).claimQuest(1)).to.be.revertedWithCustomError(board, "DeadlinePassed").withArgs(1n);
    });

    it("reverts QuestNotFound for an unknown id", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(hunter).claimQuest(99)).to.be.revertedWithCustomError(board, "QuestNotFound").withArgs(99n);
    });
  });

  describe("submitWork", function () {
    it("emits WorkSubmitted and moves the quest to Submitted", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(hunter).submitWork(1, "https://github.com/example/pr/1"))
        .to.emit(board, "WorkSubmitted")
        .withArgs(1n, hunter.address, "https://github.com/example/pr/1");
      expect((await board.getQuest(1)).status).to.equal(3n); // Submitted
    });

    it("reverts NotHunter when someone else submits", async function () {
      const { board, other } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(other).submitWork(1, "proof")).to.be.revertedWithCustomError(board, "NotHunter");
    });

    it("reverts InvalidNote for an empty proof", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(hunter).submitWork(1, "")).to.be.revertedWithCustomError(board, "InvalidNote");
    });

    it("reverts InvalidNote for a 201-byte proof", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(hunter).submitWork(1, "p".repeat(201))).to.be.revertedWithCustomError(board, "InvalidNote");
    });

    it("reverts DeadlinePassed after the deadline", async function () {
      const { board, hunter, deadline } = await networkHelpers.loadFixture(claimedFixture);
      await networkHelpers.time.increaseTo(deadline);
      await expect(board.connect(hunter).submitWork(1, "proof")).to.be.revertedWithCustomError(board, "DeadlinePassed").withArgs(1n);
    });

    it("reverts WrongStatus on an Open quest", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(hunter).submitWork(1, "proof")).to.be.revertedWithCustomError(board, "WrongStatus").withArgs(1n, 1n);
    });
  });

  describe("approveWork", function () {
    it("credits the hunter (pull payment), emits QuestCompleted and completes the quest", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await expect(board.connect(poster).approveWork(1))
        .to.emit(board, "QuestCompleted")
        .withArgs(1n, hunter.address, REWARD);
      expect(await board.credits(hunter.address)).to.equal(REWARD);
      expect((await board.getQuest(1)).status).to.equal(4n); // Completed
    });

    it("reverts NotPoster when the hunter approves", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await expect(board.connect(hunter).approveWork(1)).to.be.revertedWithCustomError(board, "NotPoster");
    });

    it("reverts WrongStatus when the work was not submitted", async function () {
      const { board, poster } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(poster).approveWork(1)).to.be.revertedWithCustomError(board, "WrongStatus").withArgs(1n, 2n);
    });
  });

  describe("rejectWork", function () {
    it("returns the quest to Claimed so the hunter can resubmit", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await expect(board.connect(poster).rejectWork(1, "Needs the event date"))
        .to.emit(board, "SubmissionRejected")
        .withArgs(1n, hunter.address, "Needs the event date");
      expect((await board.getQuest(1)).status).to.equal(2n); // Claimed
      await expect(board.connect(hunter).submitWork(1, "resubmitted")).to.emit(board, "WorkSubmitted");
      expect((await board.getQuest(1)).status).to.equal(3n);
    });

    it("reverts NotPoster when the hunter rejects", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await expect(board.connect(hunter).rejectWork(1, "no")).to.be.revertedWithCustomError(board, "NotPoster");
    });

    it("reverts WrongStatus when the quest is not submitted", async function () {
      const { board, poster } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(poster).rejectWork(1, "no")).to.be.revertedWithCustomError(board, "WrongStatus").withArgs(1n, 2n);
    });

    it("reverts InvalidNote for a 201-byte reason", async function () {
      const { board, poster } = await networkHelpers.loadFixture(submittedFixture);
      await expect(board.connect(poster).rejectWork(1, "r".repeat(201))).to.be.revertedWithCustomError(board, "InvalidNote");
    });
  });

  describe("cancelQuest", function () {
    it("refunds an Open quest to the poster's credits and emits QuestCancelled", async function () {
      const { board, poster } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(poster).cancelQuest(1))
        .to.emit(board, "QuestCancelled")
        .withArgs(1n, poster.address, REWARD);
      expect(await board.credits(poster.address)).to.equal(REWARD);
      expect((await board.getQuest(1)).status).to.equal(5n); // Cancelled
    });

    it("reverts CannotCancelYet for a Claimed quest before its deadline", async function () {
      const { board, poster } = await networkHelpers.loadFixture(claimedFixture);
      await expect(board.connect(poster).cancelQuest(1)).to.be.revertedWithCustomError(board, "CannotCancelYet").withArgs(1n);
    });

    it("allows cancelling an abandoned Claimed quest after its deadline", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(claimedFixture);
      await networkHelpers.time.increaseTo(deadline);
      await expect(board.connect(poster).cancelQuest(1)).to.emit(board, "QuestCancelled").withArgs(1n, poster.address, REWARD);
      expect(await board.credits(poster.address)).to.equal(REWARD);
    });

    it("reverts WrongStatus for a Completed quest", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await board.connect(poster).approveWork(1);
      await expect(board.connect(poster).cancelQuest(1)).to.be.revertedWithCustomError(board, "WrongStatus").withArgs(1n, 4n);
      expect(await board.credits(hunter.address)).to.equal(REWARD);
    });

    it("reverts NotPoster when a non-poster cancels", async function () {
      const { board, hunter } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(hunter).cancelQuest(1)).to.be.revertedWithCustomError(board, "NotPoster");
    });
  });

  describe("withdraw", function () {
    it("pays the hunter, zeroes credits and emits Withdrawn", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await board.connect(poster).approveWork(1);
      await expect(board.connect(hunter).withdraw()).to.changeEtherBalance(ethers, hunter, REWARD);
      expect(await board.credits(hunter.address)).to.equal(0n);
    });

    it("emits Withdrawn with the amount paid", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await board.connect(poster).approveWork(1);
      await expect(board.connect(hunter).withdraw()).to.emit(board, "Withdrawn").withArgs(hunter.address, REWARD);
    });

    it("reverts NothingToWithdraw when there are no credits", async function () {
      const { board, other } = await networkHelpers.loadFixture(postedFixture);
      await expect(board.connect(other).withdraw()).to.be.revertedWithCustomError(board, "NothingToWithdraw");
    });

    it("reverts NothingToWithdraw on a second withdrawal", async function () {
      const { board, poster, hunter } = await networkHelpers.loadFixture(submittedFixture);
      await board.connect(poster).approveWork(1);
      await board.connect(hunter).withdraw();
      await expect(board.connect(hunter).withdraw()).to.be.revertedWithCustomError(board, "NothingToWithdraw");
    });

    it("accumulates credits from two quests into one withdrawal", async function () {
      const { board, poster, hunter, deadline } = await networkHelpers.loadFixture(submittedFixture);
      await board.connect(poster).approveWork(1);
      await board.connect(poster).postQuest("Second", "", 1, deadline, { value: REWARD * 2n });
      await board.connect(hunter).claimQuest(2);
      await board.connect(hunter).submitWork(2, "proof");
      await board.connect(poster).approveWork(2);
      expect(await board.credits(hunter.address)).to.equal(REWARD * 3n);
      await expect(board.connect(hunter).withdraw()).to.changeEtherBalance(ethers, hunter, REWARD * 3n);
    });
  });

  describe("re-entrancy", function () {
    it("blocks re-entry from receive(): one reward paid, inner withdraw fails under CEI", async function () {
      const { board, poster, deadline } = await networkHelpers.loadFixture(deployFixture);
      const mock = await ethers.deployContract("ReentrantHunter");
      const mockAddr = await mock.getAddress();
      const boardAddr = await board.getAddress();

      await board.connect(poster).postQuest("Fix", "", 0, deadline, { value: REWARD });
      await mock.claim(boardAddr, 1);
      await mock.submit(boardAddr, 1, "proof");
      await board.connect(poster).approveWork(1);

      const mockBefore = await ethers.provider.getBalance(mockAddr);
      const boardBefore = await ethers.provider.getBalance(boardAddr);
      await mock.cashOut(boardAddr);

      expect((await ethers.provider.getBalance(mockAddr)) - mockBefore).to.equal(REWARD);
      expect(boardBefore - (await ethers.provider.getBalance(boardAddr))).to.equal(REWARD);
      expect(await mock.reentered()).to.equal(false);
      expect(await board.credits(mockAddr)).to.equal(0n);
    });
  });
});
