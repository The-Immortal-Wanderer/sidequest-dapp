# SIDEQUEST — Build Plan (handoff for the implementing session)

> **Status: FINAL (reviewed).** The implementing agent (Sonnet 5.5, main/orchestrator) follows this file top to bottom.
> Decisions here are frozen; change them only for a material gap or contradiction, and note the change in §13 (Change log).

---

## 0. Kickoff prompt (paste into the new session)

```
Read C:\Users\madha\source\repos\BC_Assign3\PLAN.md fully and implement it end to end.
You are the MAIN agent: you own every sequential step (M-steps) and all integration.
Delegate only the work packages marked WP-* to `worker` subagents with model "haiku", using the briefs in §10,
at the moment §9 says. Verify every worker result yourself (run its checks, read its diff) before building on it.
Stop and ask me only at the USER GATES (§11), all at once. I'm a solo group. Commit after each M-step (no secrets, no .env).
```

---

## 1. Context

- Assignment: *Build Your Own Small DApp* (FAST-NUCES Blockchain, Dr. Noshina Tariq; set by Taha Naqvi).
  Course repo: https://github.com/TahaNaqv/blockchain-dapp-lab — brief `ASSIGNMENT.md`, guide `docs/04-build-your-dapp.md`,
  starter app in `dapp/` (Voting DApp). **We adapt the starter; we do not write infrastructure from scratch.**
- Stack (mandatory): Hardhat 3 + Solidity → Sepolia (Ignition) · Express 5 + Prisma 7 + PostgreSQL · React 19 + Vite + TanStack Query + ethers v6 · 100% TypeScript.
- Machine: Windows 11, PowerShell primary (Git Bash also available), Node v22.23.1, npm 11.17, Docker 28.5 present.
- Repo root = `C:\Users\madha\source\repos\BC_Assign3` (currently only this file). The **contents** of the starter's `dapp/` go into the root.

### Grading targets (what we optimize for)
| Part | Pts | How this plan hits it |
|---|---|---|
| Contract logic/events/errors/access control | 15 | 7 state-changing fns, 7 events, 14 custom errors, poster/hunter role checks, CEI + pull payments |
| Contract tests ≥8, ≥3 reverts | 10 | ~24 tests, ≥12 revert cases, + a re-entrancy test |
| Backend indexing + API | 25 | 3 app tables projected from events, reorg-safe derived state, 6 endpoints, rewritten indexing tests |
| Frontend wallet + API data + ≥2 tx with status | 25 | 7 write actions, all through `useTransaction` + restyled `TxStatus` |
| README + demo | 15 | README template filled (WP-E draft); demo video is the user's |
| Code quality + clean git | 10 | one commit per M-step, CI, no secrets |
| Bonus | +6 | Stretch "deadlines & refunds" (+4, built into the core design) · CI green (+2, starter's CI file, no extra work) |

**Excluded (do not build):** WalletConnect, Alchemy webhook + ngrok, Etherscan verification, online deployment, Solidity fuzz tests, component showcase page.
Indexing on Sepolia is **reconciler-only** (the brief accepts it at −5; the README must say so and why). The starter's webhook code and its tests stay untouched; it is simply not configured (`ALCHEMY_WEBHOOK_SIGNING_KEY` left empty).

---

## 2. The idea — SIDEQUEST: a gamified on-chain bounty board

Assignment idea **#8 Task Bounties**, with its stretch (**deadlines and refunds**) built in, plus a gamification layer.

> Students and clubs post small real tasks ("fix my CSS", "design a club poster", "summarise 3 papers") as **quests** with an
> ETH reward locked in the contract. A **hunter** accepts the quest, turns in proof (a link), and the poster approves → the reward is
> credited to the hunter, who withdraws it. If nobody finishes before the deadline, the poster cancels and gets a refund.
> Every completed quest earns **XP**, **levels**, **rank titles** and **badges**, shown on player cards and a Hall of Fame leaderboard —
> all derived by the backend **purely from contract events**.

Why this idea: it is practical (escrowed micro-payments for real tasks), naturally gamified, has a clean state machine that is easy
to explain in the viva, and every gamified number is a good demonstration of "the backend knows only what events tell it".

Roles: **Poster** (creates/approves/rejects/cancels), **Hunter** (claims/submits), **anyone** (withdraws own credits, reads everything).

Quest state machine (on-chain):
```
            claimQuest                submitWork               approveWork
   Open ───────────────► Claimed ───────────────► Submitted ───────────────► Completed  (reward → hunter credits)
    │                      ▲  │                      │
    │ cancelQuest          │  │ cancelQuest          │ rejectWork(reason)
    │ (any time)           │  │ (only after deadline)│
    ▼                      │  ▼                      │
 Cancelled ◄───────────────┼──┘                      │
 (reward → poster credits) └─────────────────────────┘
```
"Expired" is **not** an on-chain state: the UI/API show `expired: true` when status is Open/Claimed and `now >= deadline`.

---

## 3. Theme — Neo-brutalism × Arcade Cartridge

Neo-brutalist base (flat colour, thick ink borders, hard offset shadows, no gradients/blur) with an **arcade-cartridge twist**:
quest cards look like game cartridges/trading cards with a coloured label strip, statuses are **rubber stamps**, XP/levels use a
**pixel font**, every player gets a generated **pixel sigil** avatar, and a **live ticker** of on-chain events scrolls across the top
like an arcade attract screen. Buttons physically "press" (shadow collapses).

### Design tokens (`frontend/src/styles.css` `:root`) — frozen
```css
--paper:#FFF6E5; --paper-2:#F3E9D2; --ink:#111111; --muted:#4A4A4A;
--yellow:#FFE14D; --pink:#FF5CA8; --blue:#4D6BFE; --mint:#2EE6A6; --orange:#FF8A3D; --red:#FF4D4D; --grey:#D9D4C7;
--bw:3px;                 /* border width */
--shadow:5px 5px 0 var(--ink); --shadow-lg:8px 8px 0 var(--ink); --shadow-press:1px 1px 0 var(--ink);
--font-display:"Archivo Black", system-ui, sans-serif;   /* headings, uppercase */
--font-body:"Space Grotesk", system-ui, sans-serif;
--font-mono:"Space Mono", ui-monospace, monospace;       /* addresses, amounts, hashes */
--font-pixel:"Press Start 2P", monospace;               /* levels, XP numbers, LEVEL/RANK labels only */
```
Category colours (label strip + chips): `0 CODE → --blue`, `1 DESIGN → --pink`, `2 WRITING → --yellow`, `3 RESEARCH → --mint`, `4 OTHER → --orange`.
Status stamps: `OPEN mint` · `CLAIMED yellow` · `IN REVIEW blue (white text)` · `COMPLETED ink bg + yellow text` · `CANCELLED grey, struck through` · `EXPIRED red`.

### Rules
- Body background `--paper` with a subtle halftone dot pattern (`radial-gradient(var(--paper-2) 1.2px, transparent 1.2px) 0 0/14px 14px`).
- Cards: `border:var(--bw) solid var(--ink); box-shadow:var(--shadow); border-radius:0`. Quest cards in the grid are tilted
  alternately (`nth-child(odd) rotate(-0.6deg)`, `even rotate(0.5deg)`); on hover → `rotate(0) translate(-2px,-2px)` + `--shadow-lg`.
- Buttons: primary = yellow bg / ink text; danger = red; secondary = paper. `:active` → `translate(4px,4px)` + `--shadow-press`.
  Disabled = grey bg, no shadow, `cursor:not-allowed`.
- Stamps: uppercase mono, double border (`border:3px double`), `rotate(-6deg)`, slight opacity 0.92.
- Headings: display font, uppercase, `letter-spacing:-0.02em`; page H1 has `text-shadow:3px 3px 0 var(--pink)`.
- Focus: `outline:3px dashed var(--blue); outline-offset:3px` on all interactive elements. Contrast: never white text on yellow/mint.
- `@media (prefers-reduced-motion: reduce)` → no tilt, no ticker animation, no transitions.
- Responsive: single column under 720px; header wraps; ticker stays.
- Fonts via `@fontsource/archivo-black`, `@fontsource/space-grotesk`, `@fontsource/space-mono`, `@fontsource/press-start-2p`
  (imported in `main.tsx`; **no** Google Fonts CDN). No Tailwind, no UI library.
- Copy is gamified: "Quest Board", "Post a quest", "Accept quest", "Turn in proof", "Approve & pay", "Send back",
  "Cancel & refund", "Claim loot" (withdraw), "Hall of Fame", "Player card".

---

## 4. Smart contract — `contracts/contracts/QuestBoard.sol` (the layer that links frontend and backend)

The contract is the single source of truth: the **frontend writes** to it (MetaMask), the **backend reads** its events. The bridge
file between the three layers is the generated `generated/contract.ts` (ABI + address + chainId + deploy block) that
`npm run export` / `export:local` writes into **both** `backend/src/generated/` and `frontend/src/generated/`. Never hand-edit it.

### Reference implementation (implement exactly; comments may be expanded)
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title QuestBoard - escrowed task bounties ("quests") with deadlines, refunds and pull payments.
/// @notice Every state change emits an event; the backend rebuilds all state (and all XP/badges) from these events.
contract QuestBoard {
    enum Status { None, Open, Claimed, Submitted, Completed, Cancelled }

    struct Quest {
        address poster;
        address hunter;
        uint256 reward;
        uint64 deadline;
        uint8 category;
        Status status;
    }

    uint8 public constant CATEGORY_COUNT = 5;        // 0 Code, 1 Design, 2 Writing, 3 Research, 4 Other
    uint256 public constant MAX_TITLE = 80;          // bytes
    uint256 public constant MAX_DESCRIPTION = 500;   // bytes
    uint256 public constant MAX_NOTE = 200;          // bytes (proof / reject reason)
    uint64 public constant MAX_DURATION = 90 days;

    uint256 public questCount;
    mapping(uint256 => Quest) private _quests;
    mapping(address => uint256) public credits;      // withdrawable ETH (rewards earned + refunds)

    event QuestPosted(uint256 indexed questId, address indexed poster, uint256 reward, uint64 deadline, uint8 category, string title, string description);
    event QuestClaimed(uint256 indexed questId, address indexed hunter);
    event WorkSubmitted(uint256 indexed questId, address indexed hunter, string proof);
    event SubmissionRejected(uint256 indexed questId, address indexed hunter, string reason);
    event QuestCompleted(uint256 indexed questId, address indexed hunter, uint256 reward);
    event QuestCancelled(uint256 indexed questId, address indexed poster, uint256 refund);
    event Withdrawn(address indexed account, uint256 amount);

    error ZeroReward();
    error InvalidTitle();
    error InvalidDescription();
    error InvalidCategory();
    error InvalidDeadline();
    error InvalidNote();
    error QuestNotFound(uint256 questId);
    error WrongStatus(uint256 questId, Status current);
    error NotPoster();
    error NotHunter();
    error CannotClaimOwnQuest();
    error DeadlinePassed(uint256 questId);
    error CannotCancelYet(uint256 questId);
    error NothingToWithdraw();
    error TransferFailed();

    function postQuest(string calldata title, string calldata description, uint8 category, uint64 deadline)
        external payable returns (uint256 questId)
    {
        if (msg.value == 0) revert ZeroReward();
        uint256 tl = bytes(title).length;
        if (tl == 0 || tl > MAX_TITLE) revert InvalidTitle();
        if (bytes(description).length > MAX_DESCRIPTION) revert InvalidDescription();
        if (category >= CATEGORY_COUNT) revert InvalidCategory();
        if (deadline <= block.timestamp || deadline > block.timestamp + MAX_DURATION) revert InvalidDeadline();

        questId = ++questCount; // ids start at 1
        _quests[questId] = Quest({poster: msg.sender, hunter: address(0), reward: msg.value, deadline: deadline, category: category, status: Status.Open});
        emit QuestPosted(questId, msg.sender, msg.value, deadline, category, title, description);
    }

    function claimQuest(uint256 questId) external {
        Quest storage q = _get(questId);
        if (q.status != Status.Open) revert WrongStatus(questId, q.status);
        if (msg.sender == q.poster) revert CannotClaimOwnQuest();
        if (block.timestamp >= q.deadline) revert DeadlinePassed(questId);
        q.hunter = msg.sender;
        q.status = Status.Claimed;
        emit QuestClaimed(questId, msg.sender);
    }

    function submitWork(uint256 questId, string calldata proof) external {
        Quest storage q = _get(questId);
        if (q.status != Status.Claimed) revert WrongStatus(questId, q.status);
        if (msg.sender != q.hunter) revert NotHunter();
        if (block.timestamp >= q.deadline) revert DeadlinePassed(questId);
        uint256 pl = bytes(proof).length;
        if (pl == 0 || pl > MAX_NOTE) revert InvalidNote();
        q.status = Status.Submitted;
        emit WorkSubmitted(questId, msg.sender, proof);
    }

    function approveWork(uint256 questId) external {
        Quest storage q = _get(questId);
        if (msg.sender != q.poster) revert NotPoster();
        if (q.status != Status.Submitted) revert WrongStatus(questId, q.status);
        q.status = Status.Completed;
        credits[q.hunter] += q.reward;                         // pull payment: no ETH sent here
        emit QuestCompleted(questId, q.hunter, q.reward);
    }

    function rejectWork(uint256 questId, string calldata reason) external {
        Quest storage q = _get(questId);
        if (msg.sender != q.poster) revert NotPoster();
        if (q.status != Status.Submitted) revert WrongStatus(questId, q.status);
        if (bytes(reason).length > MAX_NOTE) revert InvalidNote();
        q.status = Status.Claimed;                             // hunter may resubmit before the deadline
        emit SubmissionRejected(questId, q.hunter, reason);
    }

    function cancelQuest(uint256 questId) external {
        Quest storage q = _get(questId);
        if (msg.sender != q.poster) revert NotPoster();
        bool open = q.status == Status.Open;
        bool abandoned = q.status == Status.Claimed && block.timestamp >= q.deadline;
        if (!open && !abandoned) {
            if (q.status == Status.Claimed) revert CannotCancelYet(questId);
            revert WrongStatus(questId, q.status);
        }
        q.status = Status.Cancelled;
        credits[q.poster] += q.reward;
        emit QuestCancelled(questId, q.poster, q.reward);
    }

    function withdraw() external {
        uint256 amount = credits[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        credits[msg.sender] = 0;                               // Effects BEFORE Interaction (re-entrancy safe)
        emit Withdrawn(msg.sender, amount);
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function getQuest(uint256 questId) external view returns (Quest memory) {
        return _get(questId);
    }

    function _get(uint256 questId) private view returns (Quest storage q) {
        q = _quests[questId];
        if (q.status == Status.None) revert QuestNotFound(questId);
    }
}
```
**Known limitations (put in README "What was hard / limitations", good viva material):** a poster can stall a `Submitted` quest or
keep rejecting; a production version would add a review window after which the hunter can self-approve, or an arbiter. Strings
(title/description/proof) live only in events, not storage, to save gas.

### Contracts workspace changes
- Delete `contracts/Voting.sol`, `test/Voting.ts`, `test/Voting.t.sol`, `ignition/modules/Voting.ts`, `scripts/create-election.ts`.
- `ignition/modules/QuestBoard.ts`: `buildModule("QuestBoardModule", (m) => ({ questBoard: m.contract("QuestBoard") }))`.
- `scripts/dapp.config.ts`: `CONTRACT_NAME = "QuestBoard"`, `IGNITION_MODULE = "QuestBoardModule"`.
- `contracts/package.json`: point `deploy:*` at `ignition/modules/QuestBoard.ts`; replace `election:*` with
  `"seed:local": "hardhat run scripts/seed.ts --network localhost"`, `"fund:sepolia": "hardhat run scripts/fund.ts --network sepolia"`
  (`fund.ts` reads `TO` and `ETH` from env vars — `hardhat run` doesn't forward CLI args — and sends ETH from the deployer; added in M7, see §11). Root `package.json`: same rename (`seed:local`, drop `election:*`).
- `scripts/seed.ts` (model on old `create-election.ts`; reads `ignition/deployments/chain-<id>/deployed_addresses.json`, key `QuestBoardModule#QuestBoard`).
  Uses signers #0 (poster "Guild Master"), #1, #2 (hunters). Produces demo data that exercises **every event**:
  1. #0 posts Q1 "Fix the navbar overflow on the society site" (CODE, 0.02 ETH, +3 days),
     Q2 "Design a poster for Blockchain Week" (DESIGN, 0.05 ETH, +5 days), Q3 "Summarise 3 papers on rollups" (RESEARCH, 0.01 ETH, +2 days),
     Q4 "Proofread the club newsletter" (WRITING, 0.005 ETH, +4 days), Q5 "Find a venue for the hackathon" (OTHER, 0.008 ETH, +1 day).
  2. #1 claims Q1 → submits "https://github.com/example/pr/1" → #0 approves → #1 withdraws.
  3. #2 claims Q2 → submits → #0 rejects "Needs the event date" → #2 resubmits (Q2 ends **Submitted**).
  4. #0 cancels Q3. #1 claims Q5 (ends **Claimed**). Q4 stays **Open**.
  Print a one-line summary per step. (Local only; never run it against Sepolia.)

### Contract tests — `contracts/test/QuestBoard.ts` (WP-C; ≥ 22 tests, ≥ 12 revert cases)
Style as in the guide (`const { ethers, networkHelpers } = await network.create();`, `loadFixture`, `networkHelpers.time.increaseTo/increase`,
`revertedWithCustomError(...).withArgs(...)`, `changeEtherBalance(ethers, ...)`). Required cases:
- post: emits `QuestPosted` with all args & stores quest (`getQuest`); ids increment; reverts `ZeroReward`, `InvalidTitle` (empty and 81 bytes), `InvalidDescription` (501 bytes), `InvalidCategory` (5), `InvalidDeadline` (past, and > 90 days).
- claim: success emits `QuestClaimed`; reverts `CannotClaimOwnQuest`, `WrongStatus` (already claimed), `DeadlinePassed`, `QuestNotFound(99)`.
- submit: success; reverts `NotHunter`, `InvalidNote` (empty), `DeadlinePassed`, `WrongStatus` (on Open quest).
- approve: credits hunter (`credits(hunter) == reward`), emits `QuestCompleted`; reverts `NotPoster`, `WrongStatus` (not submitted).
- reject: back to Claimed, hunter can resubmit; reverts `NotPoster`.
- cancel: Open → refund credited + event; Claimed before deadline → `CannotCancelYet`; Claimed after deadline → ok; Completed → `WrongStatus`; non-poster → `NotPoster`.
- withdraw: `changeEtherBalance` for hunter, credits zeroed, emits `Withdrawn`; reverts `NothingToWithdraw`; credits from two quests accumulate.
- re-entrancy: `contracts/contracts/mocks/ReentrantHunter.sol` — a contract that acts as a hunter via pass-through functions
  `claim(board, id)`, `submit(board, id, proof)`, `cashOut(board)`; its `receive()` does
  `try board.withdraw() { reentered = true; } catch {}` (once, guarded by a flag). Test: mock completes a quest, `cashOut` succeeds,
  mock's ETH balance increased by **exactly one** reward, `reentered == false` (inner call hit `NothingToWithdraw` because credits
  were zeroed before the transfer — CEI), contract balance decreased by exactly one reward.

---

## 5. Backend (`backend/`)

### 5.1 Design decision: **reorg-safe derived state**
The starter's reorg safety comes from every read-model row pointing at the `ChainEvent` that created it (`onDelete: Cascade`).
A quest's **status changes many times**, so we do **not** store a mutable `status` column. Instead:
- `Quest` row ← `QuestPosted` (immutable facts).
- `QuestActivity` row ← each of `QuestClaimed / WorkSubmitted / SubmissionRejected / QuestCompleted / QuestCancelled` (one row per event).
- `Withdrawal` row ← `Withdrawn`.
- Current status, hunter, proof, XP, badges, balances are **computed on read** by pure functions folding the activity rows in
  `(blockNumber, logIndex)` order. If a reorg deletes an event, its row cascades away and the derived state is automatically correct.
  (Viva line: "status is a function of the events, so the backend can never disagree with the chain for long.")
- Scale note: the API loads the whole (small) world per request (`loadWorld`) and filters in memory. Fine for a course DApp;
  documented as a limitation.

### 5.2 Prisma schema (`backend/prisma/schema.prisma`)
Keep `ChainEvent`, `WebhookDelivery`, `SyncState`, `EventSource` exactly. Remove `Election`, `Vote`, `Voter` and their back-relations.
```prisma
// in model ChainEvent, replace the old back-relations with:
  quest      Quest?         @relation("QuestPostedEvent")
  activity   QuestActivity? @relation("QuestActivityEvent")
  withdrawal Withdrawal?    @relation("WithdrawalEvent")

enum ActivityKind {
  CLAIMED
  SUBMITTED
  REJECTED
  COMPLETED
  CANCELLED
}

model Quest {
  id            Int        @id // on-chain questId
  poster        String // lower-case
  title         String
  description   String
  category      Int
  rewardWei     String // uint256 as text
  deadline      DateTime
  postedAt      DateTime
  postedEventId String     @unique
  postedEvent   ChainEvent @relation("QuestPostedEvent", fields: [postedEventId], references: [id], onDelete: Cascade)
  activities    QuestActivity[]

  @@index([poster])
}

model QuestActivity {
  id          String       @id // = ChainEvent.id
  event       ChainEvent   @relation("QuestActivityEvent", fields: [id], references: [id], onDelete: Cascade)
  questId     Int
  quest       Quest        @relation(fields: [questId], references: [id], onDelete: Cascade)
  kind        ActivityKind
  actor       String // lower-case: hunter for CLAIMED/SUBMITTED/REJECTED/COMPLETED, poster for CANCELLED
  note        String? // proof (SUBMITTED) or reason (REJECTED)
  amountWei   String? // reward (COMPLETED) or refund (CANCELLED)
  blockNumber Int
  logIndex    Int
  at          DateTime

  @@index([questId, blockNumber, logIndex])
  @@index([actor])
}

model Withdrawal {
  id        String     @id // = ChainEvent.id
  event     ChainEvent @relation("WithdrawalEvent", fields: [id], references: [id], onDelete: Cascade)
  account   String // lower-case
  amountWei String
  at        DateTime

  @@index([account])
}
```
Delete `backend/prisma/migrations/`, then `npm run db:migrate -- --name questboard` (Postgres via `npm run db:up`).

### 5.3 `src/indexer/decode.ts`
`AppEvent` union (addresses lower-case, uint256 → `string`, questId/category/deadline → `number`):
```ts
| { name: "QuestPosted"; args: { questId: number; poster: string; reward: string; deadline: number; category: number; title: string; description: string } }
| { name: "QuestClaimed"; args: { questId: number; hunter: string } }
| { name: "WorkSubmitted"; args: { questId: number; hunter: string; proof: string } }
| { name: "SubmissionRejected"; args: { questId: number; hunter: string; reason: string } }
| { name: "QuestCompleted"; args: { questId: number; hunter: string; reward: string } }
| { name: "QuestCancelled"; args: { questId: number; poster: string; refund: string } }
| { name: "Withdrawn"; args: { account: string; amount: string } }
```

### 5.4 `src/indexer/ingest.ts` → `project()`
Keep `ingest()` untouched. All writes are upserts (idempotent):
- `QuestPosted` → `quest.upsert` by `id` (create all fields + `postedEventId: ev.id`, `deadline: new Date(deadline*1000)`, `postedAt: new Date(ev.blockTimestamp*1000)`; update same data).
- Five quest-activity events → if the quest row doesn't exist → `return defer(ev)`; else `questActivity.upsert({ where:{id:ev.id}, create:{ id, questId, kind, actor, note, amountWei, blockNumber, logIndex, at }, update:{} })`.
  Mapping: Claimed→CLAIMED actor=hunter · WorkSubmitted→SUBMITTED note=proof · SubmissionRejected→REJECTED note=reason ·
  QuestCompleted→COMPLETED amountWei=reward · QuestCancelled→CANCELLED actor=poster amountWei=refund.
- `Withdrawn` → `withdrawal.upsert` (no parent needed).

### 5.5 Game + state module `backend/src/game/` (WP-B, pure functions, no Prisma imports)
`questState.ts`
```ts
export type QuestStatus = "open" | "claimed" | "submitted" | "completed" | "cancelled";
export interface ActivityLike { kind: "CLAIMED"|"SUBMITTED"|"REJECTED"|"COMPLETED"|"CANCELLED"; actor: string; note: string | null; amountWei: string | null; blockNumber: number; logIndex: number; at: Date }
export interface DerivedQuest { status: QuestStatus; hunter: string | null; proof: string | null; rejectCount: number;
  claimedAt: Date | null; firstSubmittedAt: Date | null; submittedAt: Date | null; completedAt: Date | null; cancelledAt: Date | null;
  wasRejected: boolean; expired: boolean }
export function deriveQuest(deadline: Date, activities: ActivityLike[], now: Date): DerivedQuest
```
Fold in `(blockNumber, logIndex)` order: CLAIMED → claimed, hunter=actor, claimedAt · SUBMITTED → submitted, proof=note, submittedAt
(`submittedAt` = latest, `firstSubmittedAt` = first) · REJECTED → claimed, rejectCount++ · COMPLETED → completed, completedAt · CANCELLED → cancelled.
`expired = (status === "open" || status === "claimed") && now >= deadline`.

`xp.ts`
```ts
export const HUNTER_BASE_XP = 100;          // per completed quest
export const HUNTER_BONUS_CAP = 400;        // + 1 XP per 0.001 ETH of reward, capped
export const POSTER_POST_XP = 10;           // per quest posted that was not cancelled
export const POSTER_COMPLETED_XP = 30;      // per posted quest that got completed
export function questXp(rewardWei: string): number            // 100 + min(floor(reward / 1e15), 400), BigInt math
export function xpForLevel(level: number): number             // 50 * L * (L - 1): L1=0, L2=100, L3=300, L4=600, L5=1000 ...
export function levelFor(xp: number): { level: number; floorXp: number; nextXp: number; progress: number /*0..1*/ }
export function rankTitle(level: number): string              // 1 "Wanderer", 2-3 "Apprentice", 4-5 "Adventurer", 6-7 "Veteran", 8-9 "Champion", 10+ "Legend"
```
`badges.ts` — all badges always returned with `earned: boolean` (UI shows locked ones greyed):
| id | name | rule |
|---|---|---|
| `first-blood` | First Blood | ≥ 1 completed quest as hunter |
| `hat-trick` | Hat Trick | ≥ 3 completed quests as hunter |
| `polymath` | Polymath | completed quests in ≥ 3 different categories |
| `speedrunner` | Speedrunner | a completed quest whose **first** submission came < 1 h after its claim |
| `comeback` | Comeback Kid | completed a quest that had been rejected at least once |
| `patron` | Guild Patron | posted ≥ 3 quests (not cancelled) |
| `high-roller` | High Roller | posted a single quest with reward ≥ 0.05 ETH |
```ts
export interface PlayerFacts {
  completed: { rewardWei: string; category: number; claimedAt: Date; firstSubmittedAt: Date; wasRejected: boolean }[];
  posted: { rewardWei: string; status: QuestStatus }[];
}
export function computeBadges(f: PlayerFacts): { id: string; name: string; description: string; earned: boolean }[]
export function computeXp(f: PlayerFacts): number
```
Tests: `backend/test/game.test.ts` — level boundaries (0→L1, 99→L1, 100→L2, 300→L3), XP cap, each badge earned/not earned,
deriveQuest folds (claim→submit→reject→submit→complete; cancel; expired flag; out-of-order input array gets sorted).

### 5.6 API (`backend/src/api/`) — **frozen contract with the frontend**
`src/services/world.ts`: `loadWorld(db, now)` → loads all quests with activities (+ `postedEvent.confirmed/txHash`, each activity's `event.confirmed/txHash`)
and all withdrawals; returns `{ quests: QuestView[], players: Map<address, PlayerView> }` using `game/*`. Every router uses it.
Pending flag: a quest is `pending` if its posted event or any activity event has `confirmed: false`.

DTOs (`src/api/dto.ts`; mirror verbatim in `frontend/src/lib/types.ts`). All dates ISO strings, wei as strings, addresses lower-case.
```ts
export type QuestStatus = "open" | "claimed" | "submitted" | "completed" | "cancelled";
export interface QuestSummary { id: number; title: string; category: number; poster: string; hunter: string | null;
  rewardWei: string; deadline: string; postedAt: string; status: QuestStatus; expired: boolean; pending: boolean; xpReward: number }
export type ActivityKindDto = "POSTED" | "CLAIMED" | "SUBMITTED" | "REJECTED" | "COMPLETED" | "CANCELLED" | "WITHDRAWN";
export interface ActivityItem { id: string; questId: number | null; questTitle: string | null; kind: ActivityKindDto; actor: string;
  note: string | null; amountWei: string | null; at: string; txHash: string; confirmed: boolean }
export interface QuestDetail extends QuestSummary { description: string; proof: string | null; rejectCount: number;
  claimedAt: string | null; submittedAt: string | null; completedAt: string | null; cancelledAt: string | null; timeline: ActivityItem[] }
export interface Badge { id: string; name: string; description: string; earned: boolean }
export interface PlayerProfile { address: string; xp: number; level: number; rankTitle: string; levelFloorXp: number; nextLevelXp: number; progress: number;
  stats: { completed: number; posted: number; active: number; earnedWei: string; spentWei: string };
  withdrawableWei: string; badges: Badge[]; posted: QuestSummary[]; hunting: QuestSummary[] }
export interface LeaderRow { rank: number; address: string; xp: number; level: number; rankTitle: string; completed: number; earnedWei: string; badgeCount: number }
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface Stats { quests: number; open: number; completed: number; players: number; totalBountyWei: string; totalPaidWei: string;
  chainId: number; contract: string; sync: { lastConfirmedBlock: number; chainHead: number | null; lagBlocks: number | null; webhookEnabled: boolean } }
```
Derived money rules: `earnedWei` = Σ COMPLETED rewards as hunter · `spentWei` = Σ rewards of posted quests that are completed ·
`withdrawableWei` = Σ COMPLETED rewards (as hunter) + Σ CANCELLED refunds (as poster) − Σ withdrawals. `active` = quests the player is
hunting in status claimed/submitted. A "player" is any address that posted, claimed or withdrew.

Endpoints (zod-validate every input; invalid → 400 via existing error middleware; unknown id/player → 404):
| Method & path | Query | Returns |
|---|---|---|
| `GET /api/quests` | `status` (`open\|claimed\|submitted\|completed\|cancelled\|expired`, optional; `open` and `claimed` exclude expired ones; `expired` = open/claimed past deadline) · `category` 0-4 · `poster` · `hunter` · `sort` (`newest`\|`reward`\|`deadline`, default newest) · `page` ≥1 (pageSize 12) | `Page<QuestSummary>` |
| `GET /api/quests/:id` | — | `QuestDetail` (timeline starts with a synthesized `POSTED` item) |
| `GET /api/players/:address` | — | `PlayerProfile` (unknown but valid address → 200 with zeroed profile, level 1, all badges locked) |
| `GET /api/leaderboard` | `by` (`xp`\|`earned`, default xp) · `limit` 1-50 (default 20) | `LeaderRow[]` |
| `GET /api/activity` | `limit` 1-50 (default 20) | `ActivityItem[]` newest first, incl. POSTED and WITHDRAWN |
| `GET /api/stats` | — | `Stats` (edit `system.ts`) |
Plus existing `/health`, `/ready`, `/webhooks/alchemy` untouched.

Files: create `api/quests.ts`, `api/players.ts` (players + leaderboard), `api/activity.ts`; edit `api/system.ts`, `app.ts`; rewrite `api/dto.ts`;
delete `api/elections.ts`, `api/accounts.ts`. Remove `isElectionAdmin` from `lib/chain.ts` and `FakeChain` in `test/helpers.ts`.

### 5.7 Backend tests (`backend/test/indexing.test.ts`, rewrite; keep `signature.test.ts`)
Keep the infrastructure tests ("rejects forged deliveries", "idempotent retry", reconciler backfill/confirm, "reorg removes stale event"), adapted to quest events. Add:
1. Full lifecycle via webhook: posted → claimed → submitted → completed → `/api/quests/1` status `completed`, `/api/players/<hunter>` xp = 100 + bonus, badge `first-blood` earned, `withdrawableWei` = reward; then Withdrawn → `withdrawableWei` "0".
2. **Reorg rolls back a claim**: claim delivered by webhook (unconfirmed) is absent from the canonical chain at reconcile → status back to `open`, hunter null.
3. Out-of-order: `QuestClaimed` before `QuestPosted` → deferred (no activity row) → reconciler applies both in order.
4. Validation: `/api/quests?status=bogus` → 400; `/api/players/0x123` → 400; `/api/quests/999` → 404.
5. Filters: `status=expired`, `category`, `hunter` work.

---

## 6. Frontend (`frontend/src/`)

Keep untouched: `wallet/`, `hooks/useTransaction.ts`, `components/ConnectButton.tsx` (restyle via CSS only), `config.ts`, `generated/`.

### 6.1 Data layer
- `lib/types.ts` = DTOs from §5.6 verbatim + `CATEGORIES = [{id:0,label:"CODE",color:"blue"},…]`.
- `lib/api.ts`: `quests(params, signal)`, `quest(id)`, `player(address)`, `leaderboard(by, limit)`, `activity(limit)`, `stats()`.
- `hooks/queries.ts`: `useQuests(params)` (refetch 15 s), `useQuest(id)` (5 s while `pending` or status claimed/submitted, else 30 s),
  `usePlayer(address)`, `useLeaderboard(by)`, `useActivity()` (10 s), `useStats()` (15 s).
- `lib/contract.ts` `FRIENDLY`: one sentence per custom error, gamified tone, e.g.
  `ZeroReward: "A quest needs some loot — enter a reward above 0."`, `CannotClaimOwnQuest: "You can't accept your own quest."`,
  `CannotCancelYet: "A hunter is on this quest — you can cancel only after the deadline."`, `NothingToWithdraw: "No loot to claim yet."`,
  `DeadlinePassed: "This quest's deadline has passed."`, `WrongStatus: "This quest has moved on — refresh to see its current state."`,
  `NotPoster`, `NotHunter`, `InvalidTitle` (1–80 chars), `InvalidDescription` (≤500), `InvalidCategory`, `InvalidDeadline` (future, ≤90 days),
  `InvalidNote` (1–200 chars), `QuestNotFound`, `TransferFailed`. Delete the Voting entries.
- `lib/format.ts` (WP-A): `shortAddr`, `formatEth(wei: string, maxDp = 4)` via `formatEther(BigInt(wei))`, `timeLeft(deadlineIso, now)` ("2d 4h left" / "expired"), `relTime(iso)`.

### 6.2 UI kit `src/ui/` (WP-A; presentational only, no data fetching, no wallet)
`Button` (variant primary|secondary|danger, `loading`), `Card`, `QuestCard` (props: `QuestSummary`; cartridge look, category strip,
stamp, reward in mono, xpReward "+120 XP" in pixel font, timeLeft, poster sigil), `Stamp` (status + expired + pending → "PENDING" ghost stamp),
`Chip` (toggle), `XpBar` (10 chunky segments, `progress` 0..1, label "LV 3 · 240 / 300 XP"), `Sigil` (deterministic 5×5 mirrored pixel avatar
from the address: hash bytes → cells + one of the 6 palette colours; pure SVG, `size` prop), `Address` (sigil + shortAddr + copy button),
`EthAmount`, `Countdown`, `Ticker` (props `items: ActivityItem[]`; CSS marquee, duplicated track for seamless loop, paused on hover),
`BadgeTile` (earned vs locked; simple inline-SVG/emoji icon per badge id), `Podium` (top-3 for leaderboard), `EmptyState`, `Skeleton`.
Also restyle `components/TxStatus.tsx` **markup is owned by main**; WP-A provides CSS classes `.tx-steps` (3 steps: WALLET → PENDING → CONFIRMED, failed = red step).

### 6.3 Pages & routes (`main.tsx`, owned by main)
| Route | Page | Owner | Data | Writes |
|---|---|---|---|---|
| `/` | `BoardPage` — H1 "QUEST BOARD", stats strip (open quests, total bounty, paid out, players), filter chips (status, category), sort select, grid of `QuestCard`, pagination | main | `useQuests`, `useStats` | — |
| `/quests/new` | `NewQuestPage` — form: title, description, category picker (5 coloured tiles), reward ETH, deadline (date-time input, default +3 days), live preview `QuestCard` | main | — | **postQuest** (payable) |
| `/quests/:id` | `QuestPage` — header card, description, reward/deadline/XP, timeline (with Etherscan tx links + pending marks), **ActionPanel** | main | `useQuest` | claim, submit, approve, reject, cancel |
| `/leaderboard` | `LeaderboardPage` — "HALL OF FAME", tabs XP / Loot earned, `Podium` + table | WP-D | `useLeaderboard` | — |
| `/players/:address` | `PlayerPage` — player card (big sigil, rank title, level in pixel font, `XpBar`), stats, badge grid, tabs Posted / Hunting; renders `<WithdrawPanel/>` slot when the address is the connected account | WP-D (page) + main (`WithdrawPanel`) | `usePlayer` | **withdraw** |
| `/me` | redirect to `/players/<account>` or "Connect your wallet" | main | — | — |

`ActionPanel` matrix (viewer = connected account; all disabled with a reason when not connected / wrong chain):
| Status | Poster | Hunter | Anyone else |
|---|---|---|---|
| open, not expired | Cancel & refund | — | **Accept quest** |
| open, expired | Cancel & refund | — | "Deadline passed" |
| claimed, not expired | "Hunter at work" | **Turn in proof** (text input 1–200) | — |
| claimed, expired | Cancel & refund | "Deadline passed" | — |
| submitted | **Approve & pay** / **Send back** (reason input ≤200) | "Waiting for review" | — |
| completed | — | "Loot credited → Claim it on your player card" (link) | — |
| cancelled | — | — | — |
Each action uses its own `useTransaction()` + `<TxStatus>`. Client-side pre-validation mirrors contract limits (but the contract is the authority).

`components/Layout.tsx` (WP-D writes it; main reviews): brand "SIDEQUEST" (display font, yellow block, pixel "v1" tag), nav (Board · Post a quest ·
Hall of Fame · My card), `ConnectButton`, `<Ticker items={useActivity().data}/>` under the header, footer with `useStats` (quests · players ·
indexed to block N (lag) · contract address → Etherscan link via `config.ts` chain).
Delete `pages/Election*.tsx`, `pages/MyVotesPage.tsx`, `pages/CreateElectionPage.tsx`, `components/StatusBadge.tsx`. `index.html` title "SIDEQUEST — on-chain quest board".
Update the "no contract address" fallback in `main.tsx` to the new brand. Etherscan links: only when `CHAIN_ID === 11155111`.

### 6.4 Frontend test
`test/contract.test.ts`: `explainError` on `contractInterface.encodeErrorResult("NothingToWithdraw", [])` → FRIENDLY text; on
`WrongStatus` with args; user-rejected (code 4001). Add `test/format.test.ts` (WP-A) for `formatEth`, `timeLeft`, and `Sigil`'s cell generator determinism.

---

## 7. Repository layout (end state)
```
BC_Assign3/                     (git root = old dapp/ contents)
├─ contracts/  contracts/QuestBoard.sol, contracts/mocks/ReentrantHunter.sol, ignition/modules/QuestBoard.ts, scripts/{seed,export-to-apps,print-webhook-query,dapp.config,fund}.ts, test/QuestBoard.ts
├─ backend/    prisma/schema.prisma (+ new migration), src/{api/{quests,players,activity,system,dto}.ts, game/{questState,xp,badges}.ts, services/world.ts, indexer/{decode,ingest,reconciler}.ts, ...}, test/{indexing,game,signature}.test.ts
├─ frontend/   src/{ui/*, pages/*, components/{Layout,TxStatus,ConnectButton,ActionPanel,WithdrawPanel}.tsx, lib/{types,api,contract,format}.ts, hooks/*, styles.css}
├─ .github/workflows/ci.yml     (from starter; update postgres creds only if needed)
├─ docker-compose.yml, package.json (workspaces), .gitignore
├─ README.md                    (submission README, §12)
└─ docs/PLAN.md                 (this file, moved here in M0)
```

---

## 8. Verification gates (main runs these; "done" = all green)
| Gate | Command(s) | Pass |
|---|---|---|
| G0 starter healthy | `npm install`, `npm run db:up`, `npm run test -w contracts` | unchanged starter tests pass before any edit |
| G1 contract | `npm run test -w contracts`, `npm run coverage -w contracts` | ≥22 passing, all functions covered |
| G2 local deploy | `npm run chain` (bg), `npm run deploy:local`, `npm run export:local`, `npm run seed:local` | seed prints all steps |
| G3 backend | `npm run db:migrate -- --name questboard`, `npm run test -w backend` | all pass |
| G4 API on local chain | backend `.env` local mode (`RPC_URL=http://127.0.0.1:8545`, `CONFIRMATIONS=0`, `LOG_CHUNK_BLOCKS=1000`); `npm run backend`; `curl` each endpoint | Q1 completed, Q2 submitted (rejectCount 1), Q3 cancelled, Q4 open, Q5 claimed; signer #1 has `first-blood`, withdrawable "0"; activity has WITHDRAWN |
| G5 frontend | `npm run test -w frontend`, `npm run typecheck`, `npm run build -w frontend` | green |
| G6 leftovers | the guide's grep for `election\|voting\|vote` (excluding generated) | no hits |
| G7 UI smoke | `npm run frontend`; open `/`, `/quests/1`, `/leaderboard`, `/players/<#1>` (use claude-in-chrome screenshots if available, else ask the user) | renders with real data, no console errors |
| G8 Sepolia (after user gates) | `deploy:sepolia` → `export` → `db:reset` → backend → one real post + claim from the UI | event appears pending → confirmed |

---

## 9. Execution order — main (sequential) vs Haiku workers (parallel)

Legend: **M** = main Sonnet agent, does it itself, in order. **WP** = delegate to `worker` subagent with `model: "haiku"` (brief in §10).
Main never edits files a running WP owns; WPs never touch files outside their ownership list.

```
M0 ─► [spawn WP-A, WP-B] ─► M1 ─► [spawn WP-C] ─► M2 ─► (wait WP-B) ─► M3 ─► (wait WP-C) ─► M4 ─► [spawn WP-D] ─► M5 ─► (wait WP-A, WP-D) ─► M6 ─► USER GATES ─► M7 ─► [spawn WP-E] ─► M8
         ║ WP-A (design system + UI kit) ═══════════════════════════════════════════════════════════════════╝
         ║ WP-B (game module + tests) ════════════════╝
                       ║ WP-C (contract tests) ═════════════════════╝
                                                                   ║ WP-D (Layout, Leaderboard, Player pages) ═╝
```

| Step | Who | Work | Exit check |
|---|---|---|---|
| **M0** Bootstrap | M | `git clone --depth 1 https://github.com/TahaNaqv/blockchain-dapp-lab` into a **scratch dir outside the repo**; copy contents of `dapp/` (incl. dot-files `.gitignore`, `.github/`, `.dockerignore`; excl. `node_modules`) into repo root; move `PLAN.md` → `docs/PLAN.md`; `git init -b main`; `npm install`; `npm install -w frontend @fontsource/archivo-black @fontsource/space-grotesk @fontsource/space-mono @fontsource/press-start-2p`; copy `backend/.env.example`→`backend/.env`, `frontend/.env.example`→`frontend/.env` (local values); `npm run db:up`; G0. Commit "chore: import course starter". Then overwrite `frontend/src/lib/types.ts` with the §5.6 DTOs + `CATEGORIES` (old election pages stop compiling — expected until M4) so WP-A can import them. | G0 green |
| spawn | M | **WP-A** and **WP-B** in background (they only need the starter + this plan). | — |
| **M1** Contract | M | §4: write `QuestBoard.sol`, ignition module, `dapp.config.ts`, package scripts, delete Voting files, `seed.ts`; `npm run build -w contracts`; quick smoke test file not needed (WP-C writes tests). G2 (deploy:local, export:local, seed:local). Commit "feat(contracts): QuestBoard contract, module, seed". | compiles; seed runs; `generated/contract.ts` updated in both apps |
| spawn | M | **WP-C** (contract tests + ReentrantHunter mock). | — |
| **M2** Indexing | M | §5.2–5.4: schema, delete old migrations, migrate, `decode.ts`, `ingest.ts`. | `npm run typecheck -w backend` passes except API files (fine until M3) |
| wait | M | Accept **WP-B** (run `npx vitest run test/game.test.ts` in backend, read diff). | WP-B green |
| **M3** API | M | §5.6–5.7: `services/world.ts`, routers, `dto.ts`, `system.ts`, `app.ts`, chain/helpers cleanup, `indexing.test.ts`. G3, G4. Commit "feat(backend): quest indexing, game layer, API". | G3 + G4 |
| wait | M | Accept **WP-C** (`npm run test -w contracts`, count ≥22, coverage). Commit "test(contracts): QuestBoard suite". | G1 |
| **M4** Frontend data | M | §6.1: `types.ts`, `api.ts`, `queries.ts`, `contract.ts` FRIENDLY, `main.tsx` routes (import pages that WP-D/WP-A will create — create **stub** files `pages/LeaderboardPage.tsx`, `pages/PlayerPage.tsx`, `components/Layout.tsx` exporting placeholder components so it compiles; WP-D overwrites them), delete election pages, `index.html`. | `npm run typecheck -w frontend` |
| spawn | M | **WP-D** (needs §6.1 files + WP-A's `ui/` — if WP-A isn't done yet, wait for WP-A first). | — |
| **M5** Write flows | M | `BoardPage`, `NewQuestPage`, `QuestPage`, `components/ActionPanel.tsx`, `components/WithdrawPanel.tsx`, `TxStatus.tsx` markup (`.tx-steps`), `/me` redirect, frontend tests. | typecheck |
| wait | M | Accept **WP-A** and **WP-D** (typecheck, build, read diffs, check token usage matches §3). | G5 |
| **M6** Local integration | M | Full local run: chain + deploy + export + `db:reset` + seed + backend + frontend; G4, G6, G7. Fix issues. Commit "feat(frontend): SIDEQUEST UI". | G4–G7 |
| **USER GATES** | user | §11 "At M7" items, asked together in one message. | — |
| **M7** Sepolia | M | `npm run deploy:sepolia` → `npm run export` → backend `.env` Sepolia values (`ALCHEMY_WEBHOOK_SIGNING_KEY` empty, `CONFIRMATIONS=2`, `LOG_CHUNK_BLOCKS=10`) → `npm run db:reset` → backend + frontend → user does post/claim/submit/approve/withdraw in MetaMask → G8 (events appear once the reconciler reaches them, ~30–60 s). Commit "chore: Sepolia deployment" (only `generated/` + ignition deployment files; never `.env`). | G8 |
| spawn | M | **WP-E** README draft. | — |
| **M8** Finish | M | Review README (fill real address, endpoints verified by curl), screenshots list for the user, CI file check, final `npm run test && npm run typecheck && npm run build`, `git status` clean of secrets, final commit. Create the private GitHub repo and push (§11), capture screenshots, ask for name + roll number for the README. | all gates |

Rules for the main agent:
- Delegation brief = the WP text in §10 **verbatim** + "the full plan is at docs/PLAN.md; read only the sections listed".
- Haiku workers run their own focused checks; main re-runs them and inspects diffs before accepting. A failed WP → send one focused correction via SendMessage to the same worker; if it fails again, main fixes it directly.
- Never let a worker run `git commit`, `deploy:sepolia`, or touch `.env` files. Main owns git and all deployment.
- Main does not edit `styles.css` or `ui/**` until WP-A is accepted; M5 pages compose WP-A components/classes by the names in §6.2.
  Import `ui/fonts.ts` in `main.tsx` once WP-A has created it.
- Backend test DBs are auto-named from a hash of the migrations (`vitest.config.ts`), so replacing migrations in M2 cannot clash with WP-B's test runs.
- If a starter detail differs from this plan (e.g. a Hardhat 3 command name), follow the starter and log it in §13.

---

## 10. Work-package briefs (copy into the `worker` prompt)

### WP-A — Design system + UI kit (Haiku)
**Outcome:** the full neo-brutalist × arcade visual system and presentational components, so pages only compose them.
**Read:** `docs/PLAN.md` §3, §5.6 (DTO types only), §6.2. Look at the existing `frontend/src/styles.css` class names (`.card`, `.error`, `.muted`, `.banner`, `.tx`, `form`, `label`, `input`) — keep those class names working, restyled.
**Own (create/overwrite only these):** `frontend/src/styles.css`, `frontend/src/ui/**`, `frontend/src/lib/format.ts`, `frontend/test/format.test.ts`.
**Do not touch:** anything else (no `package.json`, no `main.tsx`, no other pages). Fonts are already installed; import them at the top of `styles.css` is NOT possible for fontsource — instead export a file `frontend/src/ui/fonts.ts` containing the 4 `import "@fontsource/..."` lines (main imports it).
**Types:** import DTO types from `frontend/src/lib/types.ts` (main wrote it in M0; read-only for you). Use `EXPLORER` from `frontend/src/config.ts` for any Etherscan link.
**Acceptance:** `npx tsc --noEmit -p frontend` passes (run from repo root: `npm run typecheck -w frontend` — failures only in files you don't own are acceptable, list them); `npm run test -w frontend` passes `format.test.ts`; every token in §3 is defined and used; reduced-motion rule present; no external URLs.
**Stop/escalate:** if a component needs data fetching or wallet access, stop and report — that belongs to main.

### WP-B — Game & derived-state module (Haiku)
**Outcome:** pure, tested functions for quest state folding, XP, levels, ranks, badges.
**Read:** `docs/PLAN.md` §5.1, §5.5.
**Own:** `backend/src/game/questState.ts`, `backend/src/game/xp.ts`, `backend/src/game/badges.ts`, `backend/test/game.test.ts`.
**Constraints:** no Prisma/Express imports; BigInt for all wei math; ESM `.ts` import specifiers like the rest of the backend (`import { x } from "./xp.ts"`); exact names/signatures from §5.5.
**Acceptance:** from `backend/`: `npx vitest run test/game.test.ts` passes (Postgres is running; the global setup needs it) with ≥15 tests covering every rule in §5.5; `npx tsc --noEmit` shows no errors in your files.
**Stop/escalate:** if a rule in §5.5 is ambiguous, implement the most literal reading and list it in your report.

### WP-C — Contract test suite (Haiku)
**Outcome:** ≥22 Hardhat tests for `QuestBoard`, ≥12 revert cases, plus the re-entrancy mock.
**Read:** `docs/PLAN.md` §4 (contract + test list); the contract `contracts/contracts/QuestBoard.sol`; the starter style in git history (`git show HEAD~1:contracts/test/Voting.ts` if needed) and the guide snippet in §4.
**Own:** `contracts/test/QuestBoard.ts`, `contracts/contracts/mocks/ReentrantHunter.sol`.
**Do not modify `QuestBoard.sol`.** If a test reveals a contract bug, report it with the failing test; main decides.
**Acceptance:** `npm run test -w contracts` all green; report test count and `npm run coverage -w contracts` summary.

### WP-D — Layout + read-only pages (Haiku)
**Outcome:** `Layout` (header, nav, ticker, footer), `LeaderboardPage`, `PlayerPage` built from the WP-A UI kit and main's data hooks.
**Read:** `docs/PLAN.md` §3, §6.2, §6.3; files `frontend/src/lib/types.ts`, `frontend/src/hooks/queries.ts`, `frontend/src/ui/*`, `frontend/src/wallet/WalletProvider.tsx` (read-only use of `useWallet`).
**Own:** `frontend/src/components/Layout.tsx`, `frontend/src/pages/LeaderboardPage.tsx`, `frontend/src/pages/PlayerPage.tsx` (overwrite main's stubs).
`PlayerPage` must render `<WithdrawPanel />` (import from `../components/WithdrawPanel`, already created by main) only when `useWallet().account === address` (lower-case compare).
**Constraints:** no new CSS files (add a few page-specific classes to the end of `styles.css` under a `/* pages: WP-D */` comment only if unavoidable), no new dependencies, loading → `Skeleton`, errors → `.error.banner`, empty → `EmptyState`.
**Acceptance:** `npm run typecheck -w frontend` and `npm run build -w frontend` pass.

### WP-E — README draft (Haiku, after M7)
**Outcome:** `README.md` at repo root following the course template (§12), using real values main passes in the brief (Sepolia address, Etherscan link, endpoints, commands).
**Own:** `README.md` only. Mermaid diagram of contract → events → reconciler → Postgres → API → React, plus the quest state machine from §2.
Team table has one row (solo: the user owns contract + backend + frontend); leave `<!-- TODO: user -->` placeholders only for name/roll number (if main hasn't passed them) and the demo video link. **Acceptance:** every command in "Run it locally" exists in `package.json`.

---

## 11. USER GATES (minimal; solo project — the user is the only group member)
Everything that does not need the user's identity or private key is done by the agent. The agent asks **once**, at the start of M7,
for all of the items below together, and never sees the private key.

**Before M7 the user has (≈15 min, once):** a MetaMask practice wallet with ~0.05 SepoliaETH (faucet), a free Alchemy account (needed only for its Sepolia RPC URL). Before M8: their name + roll number.

**At M7 the user does only these:**
1. Paste the Alchemy Sepolia HTTPS URL in chat (not a wallet secret; the agent writes it into `backend/.env` and runs
   `npx hardhat keystore set SEPOLIA_RPC_URL` for them via stdin if the keystore supports it, otherwise asks the user to run it).
2. Run **one** command for the key (interactive, agent never sees it): `! cd contracts; npx hardhat keystore set SEPOLIA_PRIVATE_KEY`.

**The agent handles itself (no user step):**
- **Second account for the hunter role:** the agent adds `contracts/scripts/fund.ts` (`$env:TO="0x…"; $env:ETH="0.005"; npm run fund:sepolia -w contracts`, sends
  from the deployer key in the keystore) and funds the second MetaMask account (user just creates "Account 2" in MetaMask and gives its address) with 0.005 ETH.
- **GitHub:** if `gh auth status` is logged in, the agent creates a **private** repo `sidequest-dapp` with `gh repo create --private --source . --push`
  and gives the user the URL (user makes it public/shares it when submitting). If `gh` isn't logged in, ask the user to run `! gh auth login`.
- **Screenshots:** the agent captures them with claude-in-chrome (Board, Quest page, Player card, Hall of Fame) into `docs/screenshots/`.
  The pending → confirmed transaction screenshot needs MetaMask, so the user adds that one.
- **Demo video:** out of scope for the agent; the user handles it.

---

## 12. README
README sections exactly as the course template: App name + paragraph · Team table · Architecture (mermaid) · Smart contract (address, Etherscan, functions/who can call, events, errors) · API table · Run it locally (exact commands) · Screenshots (Board, Quest page with pending → confirmed tx, Player card with badges, Hall of Fame) · Demo video · What I learned / what was hard (reorg-safe derived state, pull payments/CEI, reconciler-only indexing and why, limitations from §4).


Viva prep pointers (put in README "What I learned"): one function + its event (`approveWork` → `QuestCompleted`), where it's stored (`decode.ts` → `ingest.ts project()` → `QuestActivity`), where status comes from (`game/questState.ts`), one test (re-entrancy).

---

## 13. Change log (implementing agent appends here)
- M0: `npm install` needed no extra flags; Postgres container is `bc_assign3-db-1` (credentials remain the starter's `voting/voting`).
- WP-A moved the Sigil cell generator to `ui/sigilCells.ts` (case-clash with `Sigil.tsx` on Windows); `XpBar` takes a ready-made label; `Podium` takes `{rows, by}`.
- Contract tests: 39 tests (WP-C), ~98% line coverage of QuestBoard; `TransferFailed` branch not covered.
- Frontend: `getFunction(name)(...)` is used for contract calls (ethers' dynamic typing); Etherscan links gated on `CHAIN_ID === 11155111`.
- G7 visual smoke could not run (Chrome extension not connected); pages were verified to compile/serve, and typecheck/test/build are green.
