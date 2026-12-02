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
