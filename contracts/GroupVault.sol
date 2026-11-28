// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IGroupVault} from "./interfaces/IGroupVault.sol";
import {GroupVaultStorage} from "./GroupVaultStorage.sol";
import {GovernanceMath} from "./libraries/GovernanceMath.sol";
import {ReputationEngine} from "./libraries/ReputationEngine.sol";
import {VaultGovernanceLib} from "./libraries/VaultGovernanceLib.sol";
import {VaultOperationsLib} from "./libraries/VaultOperationsLib.sol";

/**
 * @title GroupVault
 * @notice Unified SquadVault core contract coordinating segregated treasury accounting,
 *         membership, governance, Two-Key investments, Cooling-Off Vault, Commitment Marketplace,
 *         disputes, multi-guardian pause controls, and exit/dissolution.
 */
contract GroupVault is GroupVaultStorage, IGroupVault, ReentrancyGuard, Pausable {
    modifier onlyActiveMember() {
        Member storage m = _state.members[msg.sender];
        if (m.wallet == address(0)) revert NotMember();
        if (!m.isActive || m.exiting) revert MemberInactiveOrExiting();
        _;
    }

    modifier onlyAnyMember() {
        if (_state.members[msg.sender].wallet == address(0)) revert NotMember();
        _;
    }

    modifier notDissolved() {
        if (_state.config.dissolved) revert GroupAlreadyDissolved();
        _;
    }

    constructor(
        GroupConfigInit memory cfg,
        string memory founderName,
        uint256 founderQuota,
        uint256 founderRequiredCollateral,
        address[] memory initialApprovedRecipients,
        PenaltyTier[] memory initialPenaltyTiers,
        GenesisGuardianInit[] memory initialExtraGuardians
    ) {
        if (
            bytes(cfg.groupName).length == 0 ||
            cfg.cycleDuration == 0 ||
            cfg.quorumBps < 5000 ||
            cfg.quorumBps > 10_000 ||
            cfg.exceptionMajorityBps < 6667 ||
            cfg.exceptionMajorityBps > 10_000 ||
            cfg.maxConcentrationBps == 0 ||
            cfg.maxConcentrationBps > 10_000 ||
            cfg.maxPenaltyBps > 5000 ||
            cfg.guardianThreshold == 0
        ) {
            revert InvalidConfiguration();
        }

        uint64 contribWindow = cfg.contributionWindow == 0 ? cfg.cycleDuration : cfg.contributionWindow;
        if (contribWindow > cfg.cycleDuration) revert InvalidConfiguration();

        uint64 nowTs = uint64(block.timestamp);
        _state.config = GroupConfig({
            groupName: cfg.groupName,
            founder: msg.sender,
            createdAt: nowTs,
            lastActivityAt: nowTs,
            cycleDuration: cfg.cycleDuration,
            contributionWindow: contribWindow,
            gracePeriod: cfg.gracePeriod,
            votingMaturityPeriod: cfg.votingMaturityPeriod,
            coolingOffDuration: cfg.coolingOffDuration,
            inactivityThreshold: cfg.inactivityThreshold,
            reactivationWindow: cfg.reactivationWindow,
            quorumBps: cfg.quorumBps,
            exceptionMajorityBps: cfg.exceptionMajorityBps,
            maxConcentrationBps: cfg.maxConcentrationBps,
            maxPenaltyBps: cfg.maxPenaltyBps,
            maxChallengesPerProposal: cfg.maxChallengesPerProposal,
            guardianThreshold: cfg.guardianThreshold,
            dissolved: false,
            reactivationDeadline: 0
        });

        _state.advancementConfigs[MembershipLevel.Active] = AdvancementConfig({
            minMembershipDuration: 14 days,
            minCompletedCycles: 1,
            minReliabilityScore: 65
        });
        _state.advancementConfigs[MembershipLevel.Established] = AdvancementConfig({
            minMembershipDuration: 90 days,
            minCompletedCycles: 2,
            minReliabilityScore: 80
        });
        _state.advancementConfigs[MembershipLevel.Veteran] = AdvancementConfig({
            minMembershipDuration: 180 days,
            minCompletedCycles: 4,
            minReliabilityScore: 90
        });

        if (initialPenaltyTiers.length == 0) {
            _state.penaltyTiers.push(
                PenaltyTier({minDaysPastGrace: 1, maxDaysPastGrace: 7, penaltyBps: 200})
            );
            _state.penaltyTiers.push(
                PenaltyTier({minDaysPastGrace: 8, maxDaysPastGrace: 21, penaltyBps: 500})
            );
            _state.penaltyTiers.push(
                PenaltyTier({minDaysPastGrace: 22, maxDaysPastGrace: type(uint16).max, penaltyBps: 1000})
            );
        } else {
            for (uint256 i = 0; i < initialPenaltyTiers.length; i++) {
                _state.penaltyTiers.push(initialPenaltyTiers[i]);
            }
        }

        for (uint256 i = 0; i < initialApprovedRecipients.length; i++) {
            if (initialApprovedRecipients[i] == address(0)) revert InvalidAddress();
            _state.approvedRecipients[initialApprovedRecipients[i]] = true;
        }

        _state.currentCycleId = 1;
        _state.cycles[1] = CycleInfo({
            cycleId: 1,
            startAt: nowTs,
            dueAt: nowTs + contribWindow,
            endAt: nowTs + cfg.cycleDuration,
            finalized: false
        });

        _createMember(
            msg.sender,
            founderName,
            MembershipLevel.Veteran,
            nowTs,
            true,
            founderQuota,
            founderRequiredCollateral,
            RiskPreference.Balanced
        );

        for (uint256 i = 0; i < initialExtraGuardians.length; i++) {
            GenesisGuardianInit memory g = initialExtraGuardians[i];
            if (g.wallet == address(0)) revert InvalidAddress();
            if (_state.members[g.wallet].wallet != address(0)) revert AlreadyMember();
            _createMember(
                g.wallet,
                bytes(g.displayName).length > 0 ? g.displayName : "Genesis Guardian",
                MembershipLevel.Veteran,
                nowTs,
                true,
                g.contributionQuota,
                g.requiredCollateral,
                g.riskPreference
            );
        }

        _state.nextPenaltyId = 1;
        _state.nextProposalId = 1;
        _state.nextOfferId = 1;
        _state.nextDisputeId = 1;

        emit GroupInitialized(cfg.groupName, msg.sender, nowTs);
    }

    receive() external payable {}

    // -------------------------------------------------------------------------
    // Membership & Reputation
    // -------------------------------------------------------------------------

    function registerMember(
        address wallet,
        string calldata displayName,
        uint256 contributionQuota,
        uint256 requiredCollateral,
        RiskPreference riskPreference
    ) external override notDissolved whenNotPaused {
        if (wallet == address(0)) revert InvalidAddress();
        if (_state.members[wallet].wallet != address(0)) revert AlreadyMember();

        bool allowedDuringSetup = !_state.initialSetupClosed && msg.sender == _state.config.founder;
        if (!allowedDuringSetup && !_state.approvedOnboarding[wallet]) {
            revert UnauthorizedOnboarding();
        }
        _state.approvedOnboarding[wallet] = false;

        uint64 votingEligibleAt = uint64(block.timestamp) + _state.config.votingMaturityPeriod;
        _createMember(
            wallet,
            displayName,
            MembershipLevel.Probationary,
            votingEligibleAt,
            false,
            contributionQuota,
            requiredCollateral,
            riskPreference
        );
        _touchActivity();
    }

    function closeInitialSetup() external override onlyActiveMember notDissolved {
        if (msg.sender != _state.config.founder) revert UnauthorizedOnboarding();
        _state.initialSetupClosed = true;
    }

    function updateRiskPreference(RiskPreference riskPreference) external override onlyActiveMember {
        _state.members[msg.sender].riskPreference = riskPreference;
    }

    function checkAndAdvanceMember(address memberAddr) external override notDissolved {
        Member storage m = _state.members[memberAddr];
        if (m.wallet == address(0)) revert NotMember();
        if (!m.isActive || m.exiting) revert MemberInactiveOrExiting();

        MembershipLevel current = m.level;
        MembershipLevel nextLevel = current;
        uint64 nowTs = uint64(block.timestamp);

        if (
            current == MembershipLevel.Probationary &&
            ReputationEngine.meetsAdvancement(
                m.joinedAt,
                nowTs,
                m.completedCycles,
                m.reliabilityScore,
                _state.advancementConfigs[MembershipLevel.Active]
            )
        ) {
            nextLevel = MembershipLevel.Active;
        }
        if (
            nextLevel == MembershipLevel.Active &&
            ReputationEngine.meetsAdvancement(
                m.joinedAt,
                nowTs,
                m.completedCycles,
                m.reliabilityScore,
                _state.advancementConfigs[MembershipLevel.Established]
            )
        ) {
            nextLevel = MembershipLevel.Established;
        }
        if (
            nextLevel == MembershipLevel.Established &&
            ReputationEngine.meetsAdvancement(
                m.joinedAt,
                nowTs,
                m.completedCycles,
                m.reliabilityScore,
                _state.advancementConfigs[MembershipLevel.Veteran]
            )
        ) {
            nextLevel = MembershipLevel.Veteran;
        }

        if (nextLevel != current) {
            m.level = nextLevel;
            emit MemberAdvanced(memberAddr, current, nextLevel);
        }
    }

    // -------------------------------------------------------------------------
    // Contributions, Cycles, Collateral & Penalties
    // -------------------------------------------------------------------------

    function depositContribution() external payable override onlyActiveMember notDissolved whenNotPaused {
        if (msg.value == 0) revert InvalidZeroAmount();

        Member storage m = _state.members[msg.sender];
        uint256 cycleId = _state.currentCycleId;
        CycleInfo storage cycle = _state.cycles[cycleId];

        m.totalContributed += msg.value;
        _state.totalGroupContributed += msg.value;
        _state.availableCapital += msg.value;

        uint256 obligationDrop = msg.value > m.outstandingObligation ? m.outstandingObligation : msg.value;
        m.outstandingObligation -= obligationDrop;
        _state.totalOutstandingObligations -= obligationDrop;

        _state.cyclePaid[cycleId][msg.sender] += msg.value;

        bool onTime = block.timestamp <= cycle.dueAt;
        uint256 quota = _state.cycleQuota[cycleId][msg.sender];
        if (
            !_state.cycleCredited[cycleId][msg.sender] &&
            quota > 0 &&
            _state.cyclePaid[cycleId][msg.sender] >= quota
        ) {
            _state.cycleCredited[cycleId][msg.sender] = true;
            if (onTime) {
                m.onTimeContributions += 1;
                m.consecutiveDefaults = 0;
                m.reliabilityScore = ReputationEngine.increaseScore(
                    m.reliabilityScore,
                    ReputationEngine.ON_TIME_BONUS
                );
            } else if (block.timestamp <= cycle.dueAt + _state.config.gracePeriod) {
                m.reliabilityScore = ReputationEngine.decreaseScore(
                    m.reliabilityScore,
                    ReputationEngine.GRACE_LATE_PENALTY
                );
            }
        }

        _touchActivity();
        emit ContributionRecorded(cycleId, msg.sender, msg.value, onTime, m.reliabilityScore);
    }

    function depositCollateral() external payable override onlyActiveMember notDissolved {
        if (msg.value == 0) revert InvalidZeroAmount();
        Member storage m = _state.members[msg.sender];
        m.collateralBalance += msg.value;
        _state.totalSecurityCollateral += msg.value;
        _touchActivity();
        emit CollateralDeposited(msg.sender, msg.value, m.collateralBalance);
    }

    function withdrawExcessCollateral(
        uint256 amount
    ) external override onlyActiveMember notDissolved nonReentrant {
        if (amount == 0) revert InvalidZeroAmount();
        Member storage m = _state.members[msg.sender];
        if (m.outstandingObligation > 0) revert OutstandingObligationsExist();
        if (m.collateralBalance < m.lockedDisputeCollateral) revert CollateralLockedInDispute();

        uint256 unlocked = m.collateralBalance - m.lockedDisputeCollateral;
        if (unlocked < m.requiredCollateral || unlocked - m.requiredCollateral < amount) {
            revert InsufficientUnlockedCollateral();
        }

        m.collateralBalance -= amount;
        _state.totalSecurityCollateral -= amount;
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit CollateralWithdrawn(msg.sender, amount, m.collateralBalance);
    }

    function advanceCycle() external override notDissolved whenNotPaused {
        VaultOperationsLib.advanceCycle(_state);
    }

    function requestHardship(
        uint256 cycleId,
        string calldata reason
    ) external override onlyActiveMember notDissolved {
        CycleInfo storage cycle = _state.cycles[cycleId];
        if (cycle.cycleId == 0) revert InvalidConfiguration();
        if (block.timestamp > cycle.dueAt + _state.config.gracePeriod) {
            revert GracePeriodNotExpired();
        }

        _state.hardshipRequests[cycleId][msg.sender] = HardshipRequest({
            cycleId: cycleId,
            member: msg.sender,
            reason: reason,
            requestedAt: uint64(block.timestamp),
            pending: true,
            approved: false
        });

        _touchActivity();
        emit HardshipRequested(cycleId, msg.sender, reason);
    }

    function assessPenalty(
        address memberAddr,
        uint256 cycleId
    ) external override onlyActiveMember notDissolved whenNotPaused {
        VaultOperationsLib.assessPenalty(_state, memberAddr, cycleId);
    }

    function finalizePenalty(uint256 penaltyId) external override notDissolved whenNotPaused {
        VaultOperationsLib.finalizePenalty(_state, penaltyId);
    }

    // -------------------------------------------------------------------------
    // Governance & Two-Key Investments
    // -------------------------------------------------------------------------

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
    ) external override onlyActiveMember notDissolved whenNotPaused returns (uint256) {
        return
            VaultGovernanceLib.createProposal(
                _state,
                msg.sender,
                proposalType,
                title,
                votingDuration,
                targetAddress,
                targetAmount,
                targetFlag,
                referenceId,
                ruleAction,
                investment
            );
    }

    function castVote(
        uint256 proposalId,
        bool support
    ) external override onlyActiveMember notDissolved whenNotPaused {
        VaultGovernanceLib.castVote(_state, msg.sender, proposalId, support);
    }

    function finalizeProposal(uint256 proposalId) external override notDissolved whenNotPaused {
        VaultGovernanceLib.finalizeProposal(_state, proposalId);
    }

    function challengeInvestment(
        uint256 proposalId,
        string calldata reason,
        string calldata evidenceHash
    ) external override onlyActiveMember notDissolved whenNotPaused {
        VaultGovernanceLib.challengeInvestment(_state, msg.sender, proposalId, reason, evidenceHash);
    }

    function resolveChallenge(
        uint256 proposalId,
        bool uphold,
        string calldata resolutionNote
    ) external override onlyActiveMember notDissolved whenNotPaused {
        VaultGovernanceLib.resolveChallenge(_state, msg.sender, proposalId, uphold, resolutionNote);
    }

    function executeInvestment(
        uint256 proposalId
    ) external override notDissolved whenNotPaused nonReentrant {
        VaultGovernanceLib.executeInvestment(_state, proposalId);
    }

    function recordInvestmentReturn(
        uint256 proposalId,
        uint256 principalReturned
    ) external payable override notDissolved nonReentrant {
        VaultGovernanceLib.recordInvestmentReturn(_state, proposalId, principalReturned, msg.value);
    }

    // -------------------------------------------------------------------------
    // Commitment Marketplace
    // -------------------------------------------------------------------------

    function createMarketplaceOffer(
        address beneficiary,
        ArrangementType arrangementType,
        uint256 amount,
        string calldata conditions,
        string calldata repaymentOrOwnershipTerms,
        uint64 repaymentDeadline
    ) external payable override onlyActiveMember notDissolved whenNotPaused returns (uint256) {
        return
            VaultOperationsLib.createMarketplaceOffer(
                _state,
                msg.sender,
                beneficiary,
                arrangementType,
                amount,
                msg.value,
                conditions,
                repaymentOrOwnershipTerms,
                repaymentDeadline
            );
    }

    function acceptMarketplaceOffer(
        uint256 offerId
    ) external override onlyActiveMember notDissolved whenNotPaused {
        VaultOperationsLib.acceptMarketplaceOffer(_state, msg.sender, offerId);
    }

    function repayMarketplaceAdvance(uint256 offerId) external payable override notDissolved nonReentrant {
        VaultOperationsLib.repayMarketplaceAdvance(_state, offerId, msg.value);
    }

    function cancelMarketplaceOffer(uint256 offerId) external override nonReentrant {
        VaultOperationsLib.cancelMarketplaceOffer(_state, msg.sender, offerId);
    }

    // -------------------------------------------------------------------------
    // Disputes & Conflict-Free Resolution
    // -------------------------------------------------------------------------

    function openDispute(
        DisputeCategory category,
        address subjectMember,
        uint256 referenceId,
        string calldata evidenceHash
    ) external override onlyAnyMember notDissolved returns (uint256) {
        return
            VaultOperationsLib.openDispute(
                _state,
                msg.sender,
                category,
                subjectMember,
                referenceId,
                evidenceHash
            );
    }

    function resolveDispute(
        uint256 disputeId,
        bool uphold,
        string calldata resolutionNote
    ) external override onlyActiveMember notDissolved {
        VaultOperationsLib.resolveDispute(_state, msg.sender, disputeId, uphold, resolutionNote);
    }

    function appealDispute(
        uint256 disputeId,
        string calldata evidenceHash
    ) external override onlyAnyMember notDissolved returns (uint256) {
        return VaultOperationsLib.appealDispute(_state, msg.sender, disputeId, evidenceHash);
    }

    // -------------------------------------------------------------------------
    // Emergency Guardians (Pause-Only Multi-Sig)
    // -------------------------------------------------------------------------

    function approveGuardianPause(bool targetPaused) external override {
        Member storage m = _state.members[msg.sender];
        if (!m.isActive || !m.isGuardian) revert UnauthorizedGuardian();

        uint256 nonce = _state.pauseActionNonce;
        if (!_state.pauseApprovedBy[nonce][targetPaused][msg.sender]) {
            _state.pauseApprovedBy[nonce][targetPaused][msg.sender] = true;
            _state.pauseApprovalCount[nonce][targetPaused] += 1;
        }

        uint8 count = _state.pauseApprovalCount[nonce][targetPaused];
        emit GuardianPauseApproved(nonce, msg.sender, targetPaused, count);

        if (count >= _state.config.guardianThreshold) {
            _state.pauseActionNonce += 1;
            if (targetPaused && !paused()) {
                _pause();
            } else if (!targetPaused && paused()) {
                _unpause();
            }
        }
    }

    // -------------------------------------------------------------------------
    // Member Exit & Group Dissolution
    // -------------------------------------------------------------------------

    function requestExit() external override onlyActiveMember notDissolved {
        VaultOperationsLib.requestExit(_state, msg.sender);
    }

    function claimExitSettlement() external override nonReentrant {
        VaultOperationsLib.claimExitSettlement(_state, msg.sender);
    }

    function claimIlliquidExitShare(address memberAddr) external override nonReentrant {
        VaultOperationsLib.claimIlliquidExitShare(_state, memberAddr);
    }

    function startReactivationWindow() external override notDissolved {
        if (block.timestamp < _state.config.lastActivityAt + _state.config.inactivityThreshold) {
            revert InactivityThresholdNotMet();
        }
        if (_state.config.reactivationDeadline == 0) {
            _state.config.reactivationDeadline =
                uint64(block.timestamp) +
                _state.config.reactivationWindow;
            emit ReactivationStarted(_state.config.reactivationDeadline);
        }
    }

    function reactivateGroup() external override onlyActiveMember notDissolved {
        _state.config.reactivationDeadline = 0;
        _touchActivity();
        emit GroupReactivated(msg.sender);
    }

    function triggerInactivityDissolution() external override notDissolved {
        VaultOperationsLib.triggerInactivityDissolution(_state);
    }

    function claimDissolutionShare() external override onlyAnyMember nonReentrant {
        VaultOperationsLib.claimDissolutionShare(_state, msg.sender);
    }

    // -------------------------------------------------------------------------
    // View Functions
    // -------------------------------------------------------------------------

    function getGroupConfig() external view override returns (GroupConfig memory) {
        return _state.config;
    }

    function getTreasurySnapshot() external view override returns (TreasurySnapshot memory) {
        uint256 totalPool = _state.availableCapital + _state.reservedCapital + _state.investedCapital;
        return
            TreasurySnapshot({
                availableCapital: _state.availableCapital,
                reservedCapital: _state.reservedCapital,
                investedCapital: _state.investedCapital,
                totalSecurityCollateral: _state.totalSecurityCollateral,
                pendingExitCapital: _state.pendingExitCapital,
                marketplaceEscrow: _state.marketplaceEscrow,
                totalOutstandingObligations: _state.totalOutstandingObligations,
                maxSingleInvestmentAllowed: GovernanceMath.maxSingleInvestment(
                    totalPool,
                    _state.config.maxConcentrationBps
                ),
                vaultBalance: address(this).balance
            });
    }

    function getMember(address wallet) external view override returns (Member memory) {
        return _state.members[wallet];
    }

    function getAllMembers() external view override returns (Member[] memory) {
        Member[] memory result = new Member[](_state.memberList.length);
        for (uint256 i = 0; i < _state.memberList.length; i++) {
            result[i] = _state.members[_state.memberList[i]];
        }
        return result;
    }

    function getProposal(uint256 proposalId) external view override returns (Proposal memory) {
        return _state.proposals[proposalId];
    }

    function getCycle(uint256 cycleId) external view override returns (CycleInfo memory) {
        return _state.cycles[cycleId];
    }

    function getPenalty(uint256 penaltyId) external view override returns (PenaltyRecord memory) {
        return _state.penalties[penaltyId];
    }

    function getDispute(uint256 disputeId) external view override returns (Dispute memory) {
        return _state.disputes[disputeId];
    }

    function getMarketplaceOffer(uint256 offerId) external view override returns (MarketplaceOffer memory) {
        return _state.offers[offerId];
    }

    function getExitSettlement(address memberAddr) external view override returns (ExitSettlement memory) {
        return _state.exitSettlements[memberAddr];
    }

    function getProposalChallenges(
        uint256 proposalId
    ) external view override returns (ChallengeRecord[] memory) {
        return _state.proposalChallenges[proposalId];
    }

    function isApprovedRecipient(address recipient) external view override returns (bool) {
        return _state.approvedRecipients[recipient];
    }

    function getAdvancementConfig(
        MembershipLevel targetLevel
    ) external view override returns (AdvancementConfig memory) {
        return _state.advancementConfigs[targetLevel];
    }

    function getPenaltyTiers() external view override returns (PenaltyTier[] memory) {
        return _state.penaltyTiers;
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    function _createMember(
        address wallet,
        string memory displayName,
        MembershipLevel level,
        uint64 votingEligibleAt,
        bool isGuardian,
        uint256 contributionQuota,
        uint256 requiredCollateral,
        RiskPreference riskPreference
    ) internal {
        uint64 nowTs = uint64(block.timestamp);
        _state.memberList.push(wallet);
        _state.members[wallet] = Member({
            wallet: wallet,
            displayName: displayName,
            level: level,
            joinedAt: nowTs,
            votingEligibleAt: votingEligibleAt,
            isActive: true,
            isGuardian: isGuardian,
            exiting: false,
            contributionQuota: contributionQuota,
            outstandingObligation: contributionQuota,
            completedCycles: 0,
            missedContributions: 0,
            onTimeContributions: 0,
            consecutiveDefaults: 0,
            collateralBalance: 0,
            requiredCollateral: requiredCollateral,
            lockedDisputeCollateral: 0,
            reliabilityScore: ReputationEngine.INITIAL_RELIABILITY,
            ruleViolations: 0,
            experienceRating: 1,
            riskPreference: riskPreference,
            proposalsCreated: 0,
            votesParticipated: 0,
            totalContributed: 0,
            allocatedInvestmentCapital: 0,
            realizedPnL: 0
        });

        _state.cycleQuota[_state.currentCycleId][wallet] = contributionQuota;
        _state.totalOutstandingObligations += contributionQuota;

        emit MemberRegistered(wallet, displayName, level, contributionQuota);
    }

    function _touchActivity() internal {
        _state.config.lastActivityAt = uint64(block.timestamp);
        if (_state.config.reactivationDeadline != 0) {
            _state.config.reactivationDeadline = 0;
        }
    }
}
