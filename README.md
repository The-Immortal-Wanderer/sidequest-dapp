# SIDEQUEST - On-chain Quest Board

SIDEQUEST is an on-chain task bounty board (assignment idea #8, Task Bounties) with the stretch goal of deadlines and refunds built in.
Students and clubs post small real tasks ("fix my CSS", "design a club poster", "summarise 3 papers") as **quests**, each with an ETH
reward locked in the `QuestBoard` contract. A **hunter** claims the quest and turns in proof (a link); the poster approves it, the reward
is credited to the hunter, and the hunter withdraws it. If nobody finishes before the deadline, the poster cancels the quest and takes a refund.

The board is gamified: every completed quest earns **XP**, which gives **levels**, **rank titles** and **badges**, shown on player cards
and on a **Hall of Fame** leaderboard. All of this is derived by the backend purely from contract events; the backend never trusts the
frontend for any game state.

## Team

| Name | Roll no. | Responsibility |
|---|---|---|
| Hammad Masood | 23I-0127 | Smart contract, backend, frontend (sole member) |

## Architecture

```mermaid
flowchart LR
    C[QuestBoard.sol<br/>Sepolia] -- "7 events in logs" --> R[Reconciler<br/>eth_getLogs polling]
    R -- "decode and project" --> P[(PostgreSQL<br/>event rows)]
    P -- "derive state on read" --> A[Express API<br/>/api/*]
    A -- "JSON" --> F[React frontend<br/>TanStack Query]
    F -- "write txs via MetaMask<br/>(ethers v6)" --> C
```

Quest state machine (on-chain; "expired" is a derived flag, not a state):

```mermaid
stateDiagram-v2
    [*] --> Open: postQuest
    Open --> Claimed: claimQuest
    Claimed --> Submitted: submitWork
    Submitted --> Claimed: rejectWork
    Submitted --> Completed: approveWork
    Open --> Cancelled: cancelQuest
    Claimed --> Cancelled: cancelQuest (after deadline)
    Completed --> [*]
    Cancelled --> [*]
```

**Reorg-safe derived state.** The database stores one immutable row per contract event, each pointing at the chain event that created it
(`onDelete: Cascade`). Quest status, hunter, proof, XP and badges are not stored columns; they are computed on read by folding the activity
rows in `(blockNumber, logIndex)` order. If a chain reorg removes an event, its row cascades away and the derived state is correct again
without any repair logic. Viva line: status is a function of the events, so the backend cannot disagree with the chain for long.

## Smart contract

- **Contract:** `QuestBoard`
- **Network:** Sepolia (chain id 11155111), deploy block 12258896
- **Address:** `0xB8b08ca199bA46b71DD52314fa2DD689B0556fd0`
- **Etherscan:** https://sepolia.etherscan.io/address/0xB8b08ca199bA46b71DD52314fa2DD689B0556fd0
- **Source:** `contracts/contracts/QuestBoard.sol` (Solidity 0.8.28, optimizer on, 200 runs)

### Functions

| Function | Who can call | Effect |
|---|---|---|
| `postQuest(title, description, category, deadline) payable` | Anyone (poster); `msg.value` is the reward | Creates a quest in `Open`; locks the ETH in the contract |
| `claimQuest(questId)` | Anyone except the poster (hunter), quest must be `Open` and before deadline | `Open` to `Claimed`; sets the hunter |
| `submitWork(questId, proof)` | The hunter only, quest must be `Claimed` and before deadline | `Claimed` to `Submitted`; proof is a link or note (max 200 bytes) |
| `approveWork(questId)` | The poster only, quest must be `Submitted` | `Submitted` to `Completed`; credits the reward to the hunter (pull payment, no ETH sent) |
| `rejectWork(questId, reason)` | The poster only, quest must be `Submitted` | `Submitted` to `Claimed`; hunter may resubmit before the deadline |
| `cancelQuest(questId)` | The poster only; allowed when `Open`, or `Claimed` after the deadline | `Cancelled`; credits the refund to the poster |
| `withdraw()` | Anyone with a positive `credits` balance | Zeroes the balance, then sends the ETH (CEI order) |
| `getQuest(questId)`, `questCount()`, `credits(address)` | Anyone (view) | Reads state |

### Events (7)

| Event | Emitted by |
|---|---|
| `QuestPosted(questId, poster, reward, deadline, category, title, description)` | `postQuest` |
| `QuestClaimed(questId, hunter)` | `claimQuest` |
| `WorkSubmitted(questId, hunter, proof)` | `submitWork` |
| `SubmissionRejected(questId, hunter, reason)` | `rejectWork` |
| `QuestCompleted(questId, hunter, reward)` | `approveWork` |
| `QuestCancelled(questId, poster, refund)` | `cancelQuest` |
| `Withdrawn(account, amount)` | `withdraw` |

### Custom errors (15)

`ZeroReward`, `InvalidTitle`, `InvalidDescription`, `InvalidCategory`, `InvalidDeadline`, `InvalidNote`, `QuestNotFound(questId)`,
`WrongStatus(questId, current)`, `NotPoster`, `NotHunter`, `CannotClaimOwnQuest`, `DeadlinePassed(questId)`, `CannotCancelYet(questId)`,
`NothingToWithdraw`, `TransferFailed`.

## API

Base URL locally: `http://localhost:4000`. Every input is validated with zod; invalid input returns 400, unknown quest or player ids return 404.

| Method & path | Query parameters | Returns |
|---|---|---|
| `GET /api/quests` | `status` (open, claimed, submitted, completed, cancelled, expired), `category` (0-4), `poster`, `hunter`, `sort` (newest, reward, deadline), `page` (pageSize 12) | Paged list of quest summaries |
| `GET /api/quests/:id` | none | Quest detail with description, proof, reject count and timeline |
| `GET /api/players/:address` | none | Player profile: XP, level, rank title, stats, withdrawable balance, badges, posted and hunting quests |
| `GET /api/leaderboard` | `by` (xp, earned), `limit` (1-50) | Ranked rows for the Hall of Fame |
| `GET /api/activity` | `limit` (1-50) | Newest-first activity feed, including POSTED and WITHDRAWN |
| `GET /api/stats` | none | Totals, chain id, contract address and indexer sync lag |
| `GET /health`, `GET /ready` | none | Liveness, and readiness (checks database and RPC reachability, 503 if either fails) |

Status, XP, levels and badges are derived on every read from the stored event rows, so they are always consistent with the events that
were ingested.

## Indexing on Sepolia: reconciler only

Events are indexed by a **reconciler** that polls `eth_getLogs` in block ranges, waits for `CONFIRMATIONS` blocks before treating an event
as final, and writes rows in order. The starter also contains an **Alchemy webhook** endpoint (`/webhooks/alchemy`, signed deliveries),
but it is **not configured**: Alchemy must call a public HTTPS URL, which needs a tunnel such as ngrok, and we did not set one up.
The webhook is mounted only when `ALCHEMY_WEBHOOK_SIGNING_KEY` is set, and that value is left empty. The trade-off is that events appear
after the next reconciler tick (about 30-60 seconds on Sepolia) instead of immediately. This is accepted with a penalty in the brief, and
the UI shows such events as **pending** until they are confirmed.

## Run it locally

Prerequisites: Node 22+, Docker (for PostgreSQL). Run all commands from the repository root unless noted.

```bash
# 1. Install dependencies (npm workspaces: contracts, backend, frontend)
npm install

# 2. Start PostgreSQL in Docker
npm run db:up

# 3. Create the env files (local values are already set in the examples)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. Start a local Hardhat chain (keep this terminal open)
npm run chain

# 5. In a second terminal: deploy, export the ABI/address, seed demo data
npm run deploy:local
npm run export:local
npm run seed:local

# 6. Apply the database schema (use db:reset to wipe and re-apply)
npm run db:migrate
# npm run db:reset

# 7. Start the backend and the frontend (separate terminals)
npm run backend
npm run frontend

# 8. Run all tests (contracts, backend, frontend)
npm test
```

Local backend `backend/.env` values: `RPC_URL=http://127.0.0.1:8545`, `CONFIRMATIONS=0`, `LOG_CHUNK_BLOCKS=1000`.

### Sepolia

Set the secrets in the Hardhat keystore (run from the `contracts/` folder; use a practice wallet only):

```bash
cd contracts
npx hardhat keystore set SEPOLIA_RPC_URL      # https://eth-sepolia.g.alchemy.com/v2/<KEY>
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
cd ..

npm run deploy:sepolia
npm run export
```

Then set `backend/.env` to the Sepolia values: `RPC_URL` (Alchemy URL), `CONFIRMATIONS=2`, `LOG_CHUNK_BLOCKS=10`
(the Alchemy free plan allows 10 blocks per `eth_getLogs` request), and `ALCHEMY_WEBHOOK_SIGNING_KEY` left empty. Then run
`npm run db:reset`, `npm run backend` and `npm run frontend`.

## Screenshots

| Screen | Image |
|---|---|
| Quest Board | ![Quest Board](docs/screenshots/board.png) <!-- TODO: user --> |
| Quest page | ![Quest page](docs/screenshots/quest.png) <!-- TODO: user --> |
| Transaction pending, then confirmed | ![Transaction status](docs/screenshots/tx-pending-confirmed.png) <!-- TODO: user --> |
| Player card with badges | ![Player card](docs/screenshots/player.png) <!-- TODO: user --> |
| Hall of Fame | ![Hall of Fame](docs/screenshots/hall-of-fame.png) <!-- TODO: user --> |

## Demo video

<!-- TODO: user --> Link: `https://...`

## What I learned / what was hard

**Reorg-safe derived state.** Storing a mutable `status` column looked simpler, but a quest changes status several times and a reorg
could leave it wrong. Storing one immutable row per event and deriving everything on read means a reorg only deletes rows, and the
derived state follows automatically. The cost is that the API loads the whole (small) world per request and filters in memory.

**Pull payments and CEI.** `approveWork` only credits `credits[hunter]`; no ETH moves. `withdraw` zeroes the balance before the
external call (checks-effects-interactions). The re-entrancy test uses a mock hunter whose `receive()` tries to withdraw again: the inner
call fails with `NothingToWithdraw`, and the mock receives exactly one reward.

**Reconciler-only indexing.** Webhooks need a public URL, and a local project cannot receive them without a tunnel. Polling with a
confirmation depth gives the same final result with more latency, and it works on any machine. The starter's webhook code stays in the
repository but is not configured.

**Limitations.**
- A poster can leave a `Submitted` quest unresolved indefinitely (there is no auto-approve), so the hunter's reward is stuck until the poster acts.
- The API loads the whole world per request and filters in memory; this does not scale beyond a course-sized dataset.
- Strings (titles, descriptions, proofs) live only in events, not in contract storage, so the chain cannot serve them to other contracts.

**Viva pointers.**
- Function and event: `approveWork` emits `QuestCompleted`.
- Where it is stored: `backend/src/indexer/decode.ts`, then `project()` in `backend/src/indexer/ingest.ts`, which writes `QuestActivity` rows.
- Where status comes from: `backend/src/game/questState.ts`.
- One test: the re-entrancy test in `contracts/test/QuestBoard.ts`.

**Test counts.** 39 contract tests (Hardhat, mocha/chai), 36 backend tests (Vitest, against PostgreSQL), 15 frontend tests (Vitest).
CI runs all three suites, the typecheck and the frontend production build on every push and pull request: `.github/workflows/ci.yml`.
