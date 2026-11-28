// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ISquadVaultTypes} from "../interfaces/ISquadVaultTypes.sol";
import {GovernanceMath} from "./GovernanceMath.sol";
import {ReputationEngine} from "./ReputationEngine.sol";

/**
 * @title VaultOperationsLib
 * @notice Linked delegatecall library for cycles, penalties, Commitment Marketplace,
 *         disputes, member exit settlement, and inactivity dissolution.
 */
library VaultOperationsLib {
    uint256 private constant DEFAULT_DISPUTE_WINDOW = 3 days;
    uint256 private constant DEFAULT_APPEAL_WINDOW = 3 days;

    function advanceCycle(ISquadVaultTypes.VaultState storage s) external {
        ISquadVaultTypes.CycleInfo storage current = s.cycles[s.currentCycleId];
        if (block.timestamp < current.endAt) revert ISquadVaultTypes.CycleNotEnded();
        current.finalized = true;

        uint256 oldCycleId = s.currentCycleId;
        uint256 newCycleId = oldCycleId + 1;
        s.currentCycleId = newCycleId;

        uint64 nowTs = uint64(block.timestamp);
        uint64 dueAt = nowTs + s.config.contributionWindow;
        uint64 endAt = nowTs + s.config.cycleDuration;
        s.cycles[newCycleId] = ISquadVaultTypes.CycleInfo({
            cycleId: newCycleId,
            startAt: nowTs,
            dueAt: dueAt,
            endAt: endAt,
            finalized: false
        });

        for (uint256 i = 0; i < s.memberList.length; i++) {
            address addr = s.memberList[i];
            ISquadVaultTypes.Member storage m = s.members[addr];
            if (!m.isActive || m.exiting) continue;

            if (s.cyclePaid[oldCycleId][addr] >= s.cycleQuota[oldCycleId][addr]) {
                m.completedCycles += 1;
                m.reliabilityScore = ReputationEngine.increaseScore(
                    m.reliabilityScore,
                    ReputationEngine.CYCLE_COMPLETION_BONUS
                );
            }

            s.cycleQuota[newCycleId][addr] = m.contributionQuota;
            m.outstandingObligation += m.contributionQuota;
            s.totalOutstandingObligations += m.contributionQuota;
        }

        _touchActivity(s);
        emit ISquadVaultTypes.CycleAdvanced(newCycleId, nowTs, dueAt, endAt);
    }

    function assessPenalty(
        ISquadVaultTypes.VaultState storage s,
        address memberAddr,
        uint256 cycleId
    ) external {
        ISquadVaultTypes.Member storage m = s.members[memberAddr];
        if (m.wallet == address(0)) revert ISquadVaultTypes.NotMember();
        ISquadVaultTypes.CycleInfo storage cycle = s.cycles[cycleId];
        if (cycle.cycleId == 0) revert ISquadVaultTypes.InvalidConfiguration();
        if (block.timestamp <= cycle.dueAt + s.config.gracePeriod) {
            revert ISquadVaultTypes.GracePeriodNotExpired();
        }
        if (s.cycleMemberPenaltyId[cycleId][memberAddr] != 0) {
            revert ISquadVaultTypes.PenaltyAlreadyAssessed();
        }

        ISquadVaultTypes.HardshipRequest storage hr = s.hardshipRequests[cycleId][memberAddr];
        if (hr.pending || hr.approved) revert ISquadVaultTypes.HardshipPendingOrApproved();

        uint256 quota = s.cycleQuota[cycleId][memberAddr];
        uint256 paid = s.cyclePaid[cycleId][memberAddr];
        if (paid >= quota) revert ISquadVaultTypes.NoMissedObligation();

        uint256 missed = quota - paid;
        uint16 daysPastGrace = uint16((block.timestamp - (cycle.dueAt + s.config.gracePeriod)) / 1 days + 1);
        uint16 penaltyBps = ReputationEngine.calculatePenaltyBps(
            daysPastGrace,
            m.reliabilityScore,
            m.consecutiveDefaults,
            s.config.maxPenaltyBps,
            s.penaltyTiers
        );

        uint256 rawPenalty = (missed * penaltyBps) / GovernanceMath.BPS_DENOMINATOR;
        uint256 availableCollateral = m.collateralBalance > m.lockedDisputeCollateral
            ? m.collateralBalance - m.lockedDisputeCollateral
            : 0;
        uint256 penaltyAmount = rawPenalty > availableCollateral ? availableCollateral : rawPenalty;

        uint256 penaltyId = s.nextPenaltyId++;
        s.cycleMemberPenaltyId[cycleId][memberAddr] = penaltyId;
        m.lockedDisputeCollateral += penaltyAmount;

        s.penalties[penaltyId] = ISquadVaultTypes.PenaltyRecord({
            id: penaltyId,
            cycleId: cycleId,
            member: memberAddr,
            missedAmount: missed,
            penaltyAmount: penaltyAmount,
            penaltyBps: penaltyBps,
            assessedAt: uint64(block.timestamp),
            disputeWindowEnd: uint64(block.timestamp + DEFAULT_DISPUTE_WINDOW),
            status: ISquadVaultTypes.PenaltyStatus.Pending
        });

        emit ISquadVaultTypes.PenaltyAssessed(penaltyId, cycleId, memberAddr, penaltyAmount, penaltyBps);
    }

    function finalizePenalty(ISquadVaultTypes.VaultState storage s, uint256 penaltyId) external {
        ISquadVaultTypes.PenaltyRecord storage p = s.penalties[penaltyId];
        if (p.id == 0 || p.status != ISquadVaultTypes.PenaltyStatus.Pending) {
            revert ISquadVaultTypes.InvalidPenaltyState();
        }
        if (block.timestamp < p.disputeWindowEnd) revert ISquadVaultTypes.DisputeWindowActive();
        _applyPenaltyDeduction(s, p);
    }

    function createMarketplaceOffer(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        address beneficiary,
        ISquadVaultTypes.ArrangementType arrangementType,
        uint256 amount,
        uint256 msgValue,
        string calldata conditions,
        string calldata repaymentOrOwnershipTerms,
        uint64 repaymentDeadline
    ) external returns (uint256 offerId) {
        if (amount == 0) revert ISquadVaultTypes.InvalidZeroAmount();

        if (
            arrangementType == ISquadVaultTypes.ArrangementType.TemporaryAdvance ||
            arrangementType == ISquadVaultTypes.ArrangementType.AdditionalContribution
        ) {
            if (msgValue != amount) revert ISquadVaultTypes.OfferAmountMismatch();
            s.marketplaceEscrow += msgValue;
        } else {
            if (msgValue != 0) revert ISquadVaultTypes.OfferAmountMismatch();
            if (beneficiary == address(0) || s.members[beneficiary].wallet == address(0)) {
                revert ISquadVaultTypes.NotMember();
            }
        }

        offerId = s.nextOfferId++;
        s.offers[offerId] = ISquadVaultTypes.MarketplaceOffer({
            id: offerId,
            offeror: caller,
            beneficiary: beneficiary,
            amount: amount,
            repaidAmount: 0,
            arrangementType: arrangementType,
            conditions: conditions,
            repaymentOrOwnershipTerms: repaymentOrOwnershipTerms,
            repaymentDeadline: repaymentDeadline,
            accepted: false,
            fulfilled: false,
            cancelled: false
        });

        _touchActivity(s);
        emit ISquadVaultTypes.MarketplaceOfferCreated(
            offerId,
            caller,
            beneficiary,
            arrangementType,
            amount
        );
    }

    function acceptMarketplaceOffer(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 offerId
    ) external {
        ISquadVaultTypes.MarketplaceOffer storage offer = s.offers[offerId];
        if (offer.id == 0 || offer.accepted || offer.cancelled) revert ISquadVaultTypes.OfferNotOpen();

        if (offer.beneficiary != address(0) && caller != offer.beneficiary) {
            revert ISquadVaultTypes.OfferUnauthorizedCounterparty();
        }
        if (offer.beneficiary == address(0) && caller == offer.offeror) {
            revert ISquadVaultTypes.OfferUnauthorizedCounterparty();
        }

        offer.accepted = true;

        if (offer.arrangementType == ISquadVaultTypes.ArrangementType.TemporaryAdvance) {
            s.marketplaceEscrow -= offer.amount;
            s.availableCapital += offer.amount;
            if (offer.beneficiary != address(0)) {
                ISquadVaultTypes.Member storage ben = s.members[offer.beneficiary];
                uint256 drop = offer.amount > ben.outstandingObligation
                    ? ben.outstandingObligation
                    : offer.amount;
                ben.outstandingObligation -= drop;
                s.totalOutstandingObligations -= drop;
                s.cyclePaid[s.currentCycleId][offer.beneficiary] += offer.amount;
            }
        } else if (offer.arrangementType == ISquadVaultTypes.ArrangementType.AdditionalContribution) {
            s.marketplaceEscrow -= offer.amount;
            s.availableCapital += offer.amount;
            ISquadVaultTypes.Member storage offeror = s.members[offer.offeror];
            offeror.totalContributed += offer.amount;
            s.totalGroupContributed += offer.amount;
            offer.fulfilled = true;
        } else {
            ISquadVaultTypes.Member storage ben = s.members[offer.beneficiary];
            ISquadVaultTypes.Member storage offeror = s.members[offer.offeror];
            uint256 shift = offer.amount > ben.outstandingObligation
                ? ben.outstandingObligation
                : offer.amount;
            ben.outstandingObligation -= shift;
            offeror.outstandingObligation += shift;
            offer.fulfilled = true;
        }

        _touchActivity(s);
        emit ISquadVaultTypes.MarketplaceOfferAccepted(offerId, caller, offer.arrangementType);
    }

    function repayMarketplaceAdvance(
        ISquadVaultTypes.VaultState storage s,
        uint256 offerId,
        uint256 msgValue
    ) external {
        if (msgValue == 0) revert ISquadVaultTypes.InvalidZeroAmount();
        ISquadVaultTypes.MarketplaceOffer storage offer = s.offers[offerId];
        if (
            offer.id == 0 ||
            !offer.accepted ||
            offer.fulfilled ||
            offer.arrangementType != ISquadVaultTypes.ArrangementType.TemporaryAdvance
        ) {
            revert ISquadVaultTypes.OfferNotOpen();
        }

        offer.repaidAmount += msgValue;
        if (offer.repaidAmount >= offer.amount) {
            offer.fulfilled = true;
        }

        _transferAvax(offer.offeror, msgValue);
        emit ISquadVaultTypes.MarketplaceOfferFulfilled(offerId, msgValue);
    }

    function cancelMarketplaceOffer(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 offerId
    ) external {
        ISquadVaultTypes.MarketplaceOffer storage offer = s.offers[offerId];
        if (offer.id == 0 || offer.accepted || offer.cancelled) revert ISquadVaultTypes.OfferNotOpen();
        if (caller != offer.offeror) revert ISquadVaultTypes.OfferUnauthorizedCounterparty();

        offer.cancelled = true;
        if (
            offer.arrangementType == ISquadVaultTypes.ArrangementType.TemporaryAdvance ||
            offer.arrangementType == ISquadVaultTypes.ArrangementType.AdditionalContribution
        ) {
            s.marketplaceEscrow -= offer.amount;
            _transferAvax(offer.offeror, offer.amount);
        }

        emit ISquadVaultTypes.MarketplaceOfferCancelled(offerId);
    }

    function openDispute(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        ISquadVaultTypes.DisputeCategory category,
        address subjectMember,
        uint256 referenceId,
        string calldata evidenceHash
    ) external returns (uint256 disputeId) {
        if (s.members[subjectMember].wallet == address(0)) revert ISquadVaultTypes.NotMember();

        uint256 lockedAmt = 0;
        if (category == ISquadVaultTypes.DisputeCategory.Penalty) {
            ISquadVaultTypes.PenaltyRecord storage p = s.penalties[referenceId];
            if (
                p.id == 0 ||
                p.member != subjectMember ||
                p.status != ISquadVaultTypes.PenaltyStatus.Pending
            ) {
                revert ISquadVaultTypes.InvalidPenaltyState();
            }
            p.status = ISquadVaultTypes.PenaltyStatus.Disputed;
            lockedAmt = p.penaltyAmount;
        }

        disputeId = s.nextDisputeId++;
        s.disputes[disputeId] = ISquadVaultTypes.Dispute({
            id: disputeId,
            initiator: caller,
            subjectMember: subjectMember,
            category: category,
            referenceId: referenceId,
            lockedAmount: lockedAmt,
            evidenceHash: evidenceHash,
            reviewer: address(0),
            status: ISquadVaultTypes.DisputeStatus.Open,
            resolutionNote: "",
            appealDeadline: 0,
            appealed: false,
            appealProposalId: 0
        });

        _touchActivity(s);
        emit ISquadVaultTypes.DisputeOpened(disputeId, caller, subjectMember, category, lockedAmt);
    }

    function resolveDispute(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 disputeId,
        bool uphold,
        string calldata resolutionNote
    ) external {
        ISquadVaultTypes.Dispute storage d = s.disputes[disputeId];
        if (
            d.id == 0 ||
            (d.status != ISquadVaultTypes.DisputeStatus.Open &&
                d.status != ISquadVaultTypes.DisputeStatus.UnderReview)
        ) {
            revert ISquadVaultTypes.InvalidDisputeState();
        }
        ISquadVaultTypes.Member storage reviewer = s.members[caller];
        if (reviewer.level < ISquadVaultTypes.MembershipLevel.Established) {
            revert ISquadVaultTypes.InsufficientReviewerTier();
        }
        if (caller == d.initiator || caller == d.subjectMember) {
            revert ISquadVaultTypes.ConflictedReviewer();
        }

        d.reviewer = caller;
        d.resolutionNote = resolutionNote;

        if (uphold) {
            d.status = ISquadVaultTypes.DisputeStatus.Upheld;
            if (d.category == ISquadVaultTypes.DisputeCategory.Penalty) {
                ISquadVaultTypes.PenaltyRecord storage p = s.penalties[d.referenceId];
                p.status = ISquadVaultTypes.PenaltyStatus.Voided;
                s.members[d.subjectMember].lockedDisputeCollateral -= p.penaltyAmount;
            } else if (
                d.category == ISquadVaultTypes.DisputeCategory.InvestmentRule ||
                d.category == ISquadVaultTypes.DisputeCategory.Membership
            ) {
                ISquadVaultTypes.Member storage subj = s.members[d.subjectMember];
                subj.ruleViolations += 1;
                subj.reliabilityScore = ReputationEngine.decreaseScore(
                    subj.reliabilityScore,
                    ReputationEngine.VIOLATION_PENALTY
                );
            } else if (
                d.category == ISquadVaultTypes.DisputeCategory.Reputation && d.referenceId > 0
            ) {
                ISquadVaultTypes.Member storage subj = s.members[d.subjectMember];
                uint8 boost = d.referenceId > 100 ? 100 : uint8(d.referenceId);
                subj.reliabilityScore = ReputationEngine.increaseScore(subj.reliabilityScore, boost);
            }
        } else {
            d.status = ISquadVaultTypes.DisputeStatus.Rejected;
            d.appealDeadline = uint64(block.timestamp + DEFAULT_APPEAL_WINDOW);
            if (d.category == ISquadVaultTypes.DisputeCategory.Penalty) {
                _applyPenaltyDeduction(s, s.penalties[d.referenceId]);
            }
        }

        _touchActivity(s);
        emit ISquadVaultTypes.DisputeResolved(disputeId, caller, uphold, resolutionNote);
    }

    function appealDispute(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 disputeId,
        string calldata evidenceHash
    ) external returns (uint256 proposalId) {
        ISquadVaultTypes.Dispute storage d = s.disputes[disputeId];
        if (
            d.id == 0 ||
            d.status != ISquadVaultTypes.DisputeStatus.Rejected ||
            d.appealed ||
            block.timestamp > d.appealDeadline ||
            (caller != d.initiator && caller != d.subjectMember)
        ) {
            revert ISquadVaultTypes.AppealNotAllowed();
        }

        d.appealed = true;
        d.status = ISquadVaultTypes.DisputeStatus.Appealed;
        d.evidenceHash = evidenceHash;

        proposalId = s.nextProposalId++;
        uint32 eligibleCount = 0;
        for (uint256 i = 0; i < s.memberList.length; i++) {
            address mAddr = s.memberList[i];
            ISquadVaultTypes.Member storage m = s.members[mAddr];
            if (!m.isActive || m.exiting || block.timestamp < m.votingEligibleAt) continue;
            if (mAddr == d.reviewer || mAddr == d.subjectMember) continue;
            s.proposalEligibleVoter[proposalId][mAddr] = true;
            eligibleCount += 1;
        }
        if (eligibleCount == 0) revert ISquadVaultTypes.NotEligibleVoter();

        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        prop.id = proposalId;
        prop.proposer = caller;
        prop.proposalType = ISquadVaultTypes.ProposalType.Routine;
        prop.title = "Dispute Appeal Resolution";
        prop.createdAt = uint64(block.timestamp);
        prop.votingDeadline = uint64(block.timestamp + 3 days);
        prop.eligibleVoterSnapshot = eligibleCount;
        prop.status = ISquadVaultTypes.ProposalStatus.Active;
        prop.referenceId = disputeId;
        prop.targetFlag = true;

        d.appealProposalId = proposalId;
        emit ISquadVaultTypes.DisputeAppealed(disputeId, proposalId);
        emit ISquadVaultTypes.ProposalCreated(
            proposalId,
            caller,
            ISquadVaultTypes.ProposalType.Routine,
            prop.title,
            eligibleCount
        );
    }

    function requestExit(ISquadVaultTypes.VaultState storage s, address caller) external {
        ISquadVaultTypes.Member storage m = s.members[caller];
        m.exiting = true;
        m.isActive = false;
        m.isGuardian = false;

        int256 gross = int256(m.totalContributed) + m.realizedPnL;
        uint256 positiveGross = gross > 0 ? uint256(gross) : 0;

        uint256 deductedLiab = 0;
        uint256 netEntitlement = 0;
        if (positiveGross >= m.outstandingObligation) {
            netEntitlement = positiveGross - m.outstandingObligation;
            deductedLiab = m.outstandingObligation;
        } else {
            deductedLiab = positiveGross;
            uint256 remainingLiab = m.outstandingObligation - positiveGross;
            uint256 unlockedCollat = m.collateralBalance > m.lockedDisputeCollateral
                ? m.collateralBalance - m.lockedDisputeCollateral
                : 0;
            uint256 coverFromCollat = remainingLiab > unlockedCollat ? unlockedCollat : remainingLiab;
            m.collateralBalance -= coverFromCollat;
            s.totalSecurityCollateral -= coverFromCollat;
            s.availableCapital += coverFromCollat;
            deductedLiab += coverFromCollat;
        }
        s.totalOutstandingObligations -= m.outstandingObligation;
        m.outstandingObligation = 0;

        uint256 totalPool = s.availableCapital + s.reservedCapital + s.investedCapital;
        uint256 liquidShare = 0;
        if (totalPool > 0 && netEntitlement > 0) {
            liquidShare = (netEntitlement * s.availableCapital) / totalPool;
            if (liquidShare > s.availableCapital) {
                liquidShare = s.availableCapital;
            }
        }
        uint256 illiquidShare = netEntitlement - liquidShare;

        uint256 collateralReturn = m.collateralBalance > m.lockedDisputeCollateral
            ? m.collateralBalance - m.lockedDisputeCollateral
            : 0;
        m.collateralBalance -= collateralReturn;
        s.totalSecurityCollateral -= collateralReturn;

        s.availableCapital -= liquidShare;
        s.pendingExitCapital += liquidShare + collateralReturn;

        s.exitSettlements[caller] = ISquadVaultTypes.ExitSettlement({
            member: caller,
            requestedAt: uint64(block.timestamp),
            liquidEntitlement: liquidShare,
            collateralReturned: collateralReturn,
            deductedLiabilities: deductedLiab,
            illiquidReservedShare: illiquidShare,
            claimedAmount: 0,
            settled: false
        });

        emit ISquadVaultTypes.ExitRequested(caller, liquidShare, collateralReturn, illiquidShare);
    }

    function claimExitSettlement(ISquadVaultTypes.VaultState storage s, address caller) external {
        ISquadVaultTypes.ExitSettlement storage es = s.exitSettlements[caller];
        if (es.member == address(0)) revert ISquadVaultTypes.NoPendingSettlement();
        uint256 totalClaimable = es.liquidEntitlement + es.collateralReturned;
        uint256 unpaid = totalClaimable > es.claimedAmount ? totalClaimable - es.claimedAmount : 0;
        if (unpaid == 0) revert ISquadVaultTypes.NoPendingSettlement();

        es.claimedAmount += unpaid;
        if (es.illiquidReservedShare == 0) {
            es.settled = true;
        }
        s.pendingExitCapital -= unpaid;

        _transferAvax(caller, unpaid);
        emit ISquadVaultTypes.ExitSettled(caller, unpaid);
    }

    function claimIlliquidExitShare(
        ISquadVaultTypes.VaultState storage s,
        address memberAddr
    ) external {
        ISquadVaultTypes.ExitSettlement storage es = s.exitSettlements[memberAddr];
        if (es.member == address(0) || es.illiquidReservedShare == 0) {
            revert ISquadVaultTypes.NoPendingSettlement();
        }

        uint256 payout = es.illiquidReservedShare > s.availableCapital
            ? s.availableCapital
            : es.illiquidReservedShare;
        if (payout == 0) revert ISquadVaultTypes.InsufficientAvailableCapital();

        s.availableCapital -= payout;
        es.illiquidReservedShare -= payout;
        es.claimedAmount += payout;
        if (es.illiquidReservedShare == 0) {
            es.settled = true;
        }

        _transferAvax(memberAddr, payout);
        emit ISquadVaultTypes.ExitSettled(memberAddr, payout);
    }

    function triggerInactivityDissolution(ISquadVaultTypes.VaultState storage s) external {
        if (s.config.reactivationDeadline == 0 || block.timestamp <= s.config.reactivationDeadline) {
            revert ISquadVaultTypes.ReactivationWindowActive();
        }
        s.config.dissolved = true;
        s.dissolutionPoolSnapshot = s.availableCapital;
        uint256 activeContrib = 0;
        for (uint256 i = 0; i < s.memberList.length; i++) {
            ISquadVaultTypes.Member storage m = s.members[s.memberList[i]];
            if (!m.exiting) {
                activeContrib += m.totalContributed;
            }
        }
        s.dissolutionTotalContributedSnapshot = activeContrib;
        emit ISquadVaultTypes.GroupDissolved(
            block.timestamp,
            "Inactivity threshold and reactivation window expired"
        );
    }

    function claimDissolutionShare(ISquadVaultTypes.VaultState storage s, address caller) external {
        if (!s.config.dissolved) revert ISquadVaultTypes.InvalidConfiguration();
        if (s.dissolutionClaimed[caller]) revert ISquadVaultTypes.NoPendingSettlement();

        s.dissolutionClaimed[caller] = true;
        ISquadVaultTypes.Member storage m = s.members[caller];

        uint256 capitalShare = 0;
        if (s.dissolutionTotalContributedSnapshot > 0 && m.totalContributed > 0 && !m.exiting) {
            capitalShare =
                (s.dissolutionPoolSnapshot * m.totalContributed) /
                s.dissolutionTotalContributedSnapshot;
            if (capitalShare > s.availableCapital) {
                capitalShare = s.availableCapital;
            }
            s.availableCapital -= capitalShare;
        }

        uint256 collateralRefund = m.collateralBalance;
        if (collateralRefund > 0) {
            m.collateralBalance = 0;
            s.totalSecurityCollateral -= collateralRefund;
        }

        uint256 payout = capitalShare + collateralRefund;
        if (payout == 0) revert ISquadVaultTypes.NoPendingSettlement();

        _transferAvax(caller, payout);
        emit ISquadVaultTypes.DissolutionShareClaimed(caller, payout);
    }

    function _applyPenaltyDeduction(
        ISquadVaultTypes.VaultState storage s,
        ISquadVaultTypes.PenaltyRecord storage p
    ) internal {
        ISquadVaultTypes.Member storage m = s.members[p.member];
        p.status = ISquadVaultTypes.PenaltyStatus.Finalized;

        m.lockedDisputeCollateral -= p.penaltyAmount;
        m.collateralBalance -= p.penaltyAmount;
        s.totalSecurityCollateral -= p.penaltyAmount;
        s.availableCapital += p.penaltyAmount;

        m.missedContributions += 1;
        m.consecutiveDefaults += 1;
        m.reliabilityScore = ReputationEngine.decreaseScore(
            m.reliabilityScore,
            ReputationEngine.DEFAULT_PENALTY
        );

        emit ISquadVaultTypes.PenaltyFinalized(p.id, p.member, p.penaltyAmount);
    }

    function _touchActivity(ISquadVaultTypes.VaultState storage s) internal {
        s.config.lastActivityAt = uint64(block.timestamp);
        if (s.config.reactivationDeadline != 0) {
            s.config.reactivationDeadline = 0;
        }
    }

    function _transferAvax(address to, uint256 amount) internal {
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) revert ISquadVaultTypes.TransferFailed();
    }
}
