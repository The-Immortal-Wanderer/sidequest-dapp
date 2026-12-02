// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {QuestBoard} from "../QuestBoard.sol";

/// @notice Test double: a hunter that tries to re-enter QuestBoard.withdraw() from its receive() hook.
/// @dev Used to prove that withdraw() zeroes credits before the ETH transfer (checks-effects-interactions).
contract ReentrantHunter {
    bool public reentered;
    bool private _attempted;

    function claim(QuestBoard board, uint256 questId) external {
        board.claimQuest(questId);
    }

    function submit(QuestBoard board, uint256 questId, string calldata proof) external {
        board.submitWork(questId, proof);
    }

    function cashOut(QuestBoard board) external {
        board.withdraw();
    }

    receive() external payable {
        if (!_attempted) {
            _attempted = true;
            try QuestBoard(msg.sender).withdraw() {
                reentered = true;
            } catch {}
        }
    }
}
