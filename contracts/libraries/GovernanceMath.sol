// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title GovernanceMath
 * @notice Pure deterministic voting, quorum, supermajority, and concentration limit math.
 */
library GovernanceMath {
    uint256 internal constant BPS_DENOMINATOR = 10_000;

    /**
     * @notice Ceiling quorum calculation: ceil(quorumBps * eligibleVoters / 10_000).
     * For quorumBps = 6000 (60%), ceil(60 * E / 100).
     */
    function calculateQuorum(uint32 eligibleVoters, uint16 quorumBps) internal pure returns (uint32) {
        if (eligibleVoters == 0) return 0;
        uint256 numerator = uint256(eligibleVoters) * uint256(quorumBps);
        return uint32((numerator + BPS_DENOMINATOR - 1) / BPS_DENOMINATOR);
    }

    /**
     * @notice Ceiling 2/3 supermajority: ceil(2 * totalVotesCast / 3).
     */
    function calculateTwoThirdsRequired(uint32 totalVotesCast) internal pure returns (uint32) {
        if (totalVotesCast == 0) return 0;
        return uint32((uint256(totalVotesCast) * 2 + 2) / 3);
    }

    /**
     * @notice Ceiling BPS supermajority: ceil(thresholdBps * totalVotesCast / 10_000).
     */
    function calculateBpsRequired(uint32 totalVotesCast, uint16 thresholdBps) internal pure returns (uint32) {
        if (totalVotesCast == 0) return 0;
        uint256 numerator = uint256(totalVotesCast) * uint256(thresholdBps);
        return uint32((numerator + BPS_DENOMINATOR - 1) / BPS_DENOMINATOR);
    }

    function passesRoutineMajority(
        uint32 yesVotes,
        uint32 noVotes,
        uint32 eligibleVoters,
        uint16 quorumBps
    ) internal pure returns (bool) {
        uint32 totalVotes = yesVotes + noVotes;
        uint32 quorum = calculateQuorum(eligibleVoters, quorumBps);
        return totalVotes > 0 && totalVotes >= quorum && yesVotes > noVotes;
    }

    function passesTwoThirdsMajority(
        uint32 yesVotes,
        uint32 noVotes,
        uint32 eligibleVoters,
        uint16 quorumBps
    ) internal pure returns (bool) {
        uint32 totalVotes = yesVotes + noVotes;
        uint32 quorum = calculateQuorum(eligibleVoters, quorumBps);
        uint32 requiredYes = calculateTwoThirdsRequired(totalVotes);
        return totalVotes > 0 && totalVotes >= quorum && yesVotes >= requiredYes && yesVotes > noVotes;
    }

    function passesBpsMajority(
        uint32 yesVotes,
        uint32 noVotes,
        uint32 eligibleVoters,
        uint16 quorumBps,
        uint16 thresholdBps
    ) internal pure returns (bool) {
        uint32 totalVotes = yesVotes + noVotes;
        uint32 quorum = calculateQuorum(eligibleVoters, quorumBps);
        uint32 requiredYes = calculateBpsRequired(totalVotes, thresholdBps);
        return totalVotes > 0 && totalVotes >= quorum && yesVotes >= requiredYes && yesVotes > noVotes;
    }

    /**
     * @notice Verifies new + existing exposure to a recipient stays within maxConcentrationBps
     * of total group capital (available + reserved + invested).
     */
    function withinConcentrationLimit(
        uint256 currentRecipientExposure,
        uint256 requestedCapital,
        uint256 totalGroupCapital,
        uint16 maxConcentrationBps
    ) internal pure returns (bool) {
        if (totalGroupCapital == 0) return false;
        uint256 maxAllowed = (totalGroupCapital * uint256(maxConcentrationBps)) / BPS_DENOMINATOR;
        return currentRecipientExposure + requestedCapital <= maxAllowed;
    }

    function maxSingleInvestment(
        uint256 totalGroupCapital,
        uint16 maxConcentrationBps
    ) internal pure returns (uint256) {
        return (totalGroupCapital * uint256(maxConcentrationBps)) / BPS_DENOMINATOR;
    }
}
