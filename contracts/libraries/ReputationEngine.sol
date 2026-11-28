// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ISquadVaultTypes} from "../interfaces/ISquadVaultTypes.sol";

/**
 * @title ReputationEngine
 * @notice Deterministic wealth-independent reliability score, bounded penalty tier math,
 *         and membership tier advancement checks.
 */
library ReputationEngine {
    uint8 internal constant INITIAL_RELIABILITY = 70;
    uint8 internal constant MAX_RELIABILITY = 100;
    uint8 internal constant ON_TIME_BONUS = 3;
    uint8 internal constant CYCLE_COMPLETION_BONUS = 5;
    uint8 internal constant GRACE_LATE_PENALTY = 2;
    uint8 internal constant DEFAULT_PENALTY = 12;
    uint8 internal constant VIOLATION_PENALTY = 10;

    function increaseScore(uint8 currentScore, uint8 delta) internal pure returns (uint8) {
        uint16 sum = uint16(currentScore) + uint16(delta);
        return sum > MAX_RELIABILITY ? MAX_RELIABILITY : uint8(sum);
    }

    function decreaseScore(uint8 currentScore, uint8 delta) internal pure returns (uint8) {
        return currentScore > delta ? currentScore - delta : 0;
    }

    /**
     * @notice Computes bounded penalty bps based on days past grace, reliability score,
     *         consecutive defaults, and hard cap (maxPenaltyBps).
     */
    function calculatePenaltyBps(
        uint16 daysPastGrace,
        uint8 reliabilityScore,
        uint16 consecutiveDefaults,
        uint16 maxPenaltyBps,
        ISquadVaultTypes.PenaltyTier[] memory tiers
    ) internal pure returns (uint16) {
        uint16 baseBps = 0;
        for (uint256 i = 0; i < tiers.length; i++) {
            if (daysPastGrace >= tiers[i].minDaysPastGrace && daysPastGrace <= tiers[i].maxDaysPastGrace) {
                baseBps = tiers[i].penaltyBps;
                break;
            }
        }
        if (baseBps == 0 && tiers.length > 0) {
            baseBps = tiers[tiers.length - 1].penaltyBps;
        }

        // Adjust downward by 100 bps (1%) for high reliability (>=85), keeping at least 50 bps
        uint256 adjusted = baseBps;
        if (reliabilityScore >= 85 && adjusted > 100) {
            adjusted -= 100;
        }

        // Adjust upward by 100 bps per consecutive default, strictly bounded by maxPenaltyBps
        adjusted += uint256(consecutiveDefaults) * 100;
        if (adjusted > maxPenaltyBps) {
            adjusted = maxPenaltyBps;
        }

        return uint16(adjusted);
    }

    function meetsAdvancement(
        uint64 joinedAt,
        uint64 currentTime,
        uint16 completedCycles,
        uint8 reliabilityScore,
        ISquadVaultTypes.AdvancementConfig memory cfg
    ) internal pure returns (bool) {
        if (currentTime < joinedAt) return false;
        uint64 tenure = currentTime - joinedAt;
        return
            tenure >= cfg.minMembershipDuration &&
            completedCycles >= cfg.minCompletedCycles &&
            reliabilityScore >= cfg.minReliabilityScore;
    }
}
