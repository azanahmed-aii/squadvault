// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ISquadVaultTypes} from "./ISquadVaultTypes.sol";

/**
 * @title IGroupVault
 * @notice External interface for SquadVault consumed by TypeChain, tests, and the React frontend.
 */
interface IGroupVault is ISquadVaultTypes {
    // Membership & Reputation
    function registerMember(
        address wallet,
        string calldata displayName,
        uint256 contributionQuota,
        uint256 requiredCollateral,
        RiskPreference riskPreference
    ) external;
    function updateRiskPreference(RiskPreference riskPreference) external;
    function checkAndAdvanceMember(address memberAddr) external;
    function closeInitialSetup() external;

    // Contributions & Collateral
    function depositContribution() external payable;
    function depositCollateral() external payable;
    function withdrawExcessCollateral(uint256 amount) external;
    function advanceCycle() external;
    function requestHardship(uint256 cycleId, string calldata reason) external;
    function assessPenalty(address memberAddr, uint256 cycleId) external;
    function finalizePenalty(uint256 penaltyId) external;

    // Governance & Two-Key Investments
    function createProposal(
        ProposalType proposalType,
        string calldata title,
        uint64 votingDuration,
        address targetAddress,
        uint256 targetAmount,
        bool targetFlag,
        uint256 referenceId,
        RuleChangeAction calldata ruleAction,
        InvestmentMetadata calldata investment
    ) external returns (uint256 proposalId);
    function castVote(uint256 proposalId, bool support) external;
    function finalizeProposal(uint256 proposalId) external;
    function challengeInvestment(
        uint256 proposalId,
        string calldata reason,
        string calldata evidenceHash
    ) external;
    function resolveChallenge(
        uint256 proposalId,
        bool uphold,
        string calldata resolutionNote
    ) external;
    function executeInvestment(uint256 proposalId) external;
    function recordInvestmentReturn(uint256 proposalId, uint256 principalReturned) external payable;

    // Commitment Marketplace
    function createMarketplaceOffer(
        address beneficiary,
        ArrangementType arrangementType,
        uint256 amount,
        string calldata conditions,
        string calldata repaymentOrOwnershipTerms,
        uint64 repaymentDeadline
    ) external payable returns (uint256 offerId);
    function acceptMarketplaceOffer(uint256 offerId) external;
    function repayMarketplaceAdvance(uint256 offerId) external payable;
    function cancelMarketplaceOffer(uint256 offerId) external;

    // Disputes
    function openDispute(
        DisputeCategory category,
        address subjectMember,
        uint256 referenceId,
        string calldata evidenceHash
    ) external returns (uint256 disputeId);
    function resolveDispute(
        uint256 disputeId,
        bool uphold,
        string calldata resolutionNote
    ) external;
    function appealDispute(uint256 disputeId, string calldata evidenceHash) external returns (uint256 proposalId);

    // Emergency Guardians
    function approveGuardianPause(bool targetPaused) external;

    // Exit & Dissolution
    function requestExit() external;
    function claimExitSettlement() external;
    function claimIlliquidExitShare(address memberAddr) external;
    function startReactivationWindow() external;
    function reactivateGroup() external;
    function triggerInactivityDissolution() external;
    function claimDissolutionShare() external;

    // Views
    function getGroupConfig() external view returns (GroupConfig memory);
    function getTreasurySnapshot() external view returns (TreasurySnapshot memory);
    function getMember(address wallet) external view returns (Member memory);
    function getAllMembers() external view returns (Member[] memory);
    function getProposal(uint256 proposalId) external view returns (Proposal memory);
    function getCycle(uint256 cycleId) external view returns (CycleInfo memory);
    function getPenalty(uint256 penaltyId) external view returns (PenaltyRecord memory);
    function getDispute(uint256 disputeId) external view returns (Dispute memory);
    function getMarketplaceOffer(uint256 offerId) external view returns (MarketplaceOffer memory);
    function getExitSettlement(address memberAddr) external view returns (ExitSettlement memory);
    function getProposalChallenges(uint256 proposalId) external view returns (ChallengeRecord[] memory);
    function isApprovedRecipient(address recipient) external view returns (bool);
    function getAdvancementConfig(MembershipLevel targetLevel) external view returns (AdvancementConfig memory);
    function getPenaltyTiers() external view returns (PenaltyTier[] memory);
}
