// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ISquadVaultTypes} from "../interfaces/ISquadVaultTypes.sol";
import {GovernanceMath} from "./GovernanceMath.sol";
import {ReputationEngine} from "./ReputationEngine.sol";

/**
 * @title VaultGovernanceLib
 * @notice Linked delegatecall library for proposals, voting, Two-Key investments,
 *         Cooling-Off challenges, governance rule execution, and dissolution.
 */
library VaultGovernanceLib {
    function createProposal(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        ISquadVaultTypes.ProposalType proposalType,
        string calldata title,
        uint64 votingDuration,
        address targetAddress,
        uint256 targetAmount,
        bool targetFlag,
        uint256 referenceId,
        ISquadVaultTypes.RuleChangeAction calldata ruleAction,
        ISquadVaultTypes.InvestmentMetadata calldata investment
    ) external returns (uint256 proposalId) {
        if (votingDuration == 0) revert ISquadVaultTypes.InvalidConfiguration();

        ISquadVaultTypes.Member storage proposer = s.members[caller];
        if (proposalType == ISquadVaultTypes.ProposalType.Investment) {
            if (proposer.level == ISquadVaultTypes.MembershipLevel.Probationary) {
                revert ISquadVaultTypes.ProbationaryRestricted();
            }
            if (block.timestamp < proposer.votingEligibleAt) {
                revert ISquadVaultTypes.VotingMaturityNotMet();
            }
            if (
                investment.requestedCapital == 0 ||
                investment.recipient == address(0) ||
                bytes(investment.projectName).length == 0 ||
                bytes(investment.riskDisclosure).length == 0 ||
                bytes(investment.exitConditions).length == 0
            ) {
                revert ISquadVaultTypes.InvalidConfiguration();
            }
        }

        s.initialSetupClosed = true;
        proposalId = s.nextProposalId++;

        uint32 eligibleCount = 0;
        for (uint256 i = 0; i < s.memberList.length; i++) {
            address mAddr = s.memberList[i];
            ISquadVaultTypes.Member storage m = s.members[mAddr];
            if (!m.isActive || m.exiting) continue;
            if (block.timestamp < m.votingEligibleAt) continue;
            if (
                proposalType == ISquadVaultTypes.ProposalType.Investment &&
                m.level == ISquadVaultTypes.MembershipLevel.Probationary
            ) continue;

            s.proposalEligibleVoter[proposalId][mAddr] = true;
            eligibleCount += 1;
        }
        if (eligibleCount == 0) revert ISquadVaultTypes.NotEligibleVoter();

        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        prop.id = proposalId;
        prop.proposer = caller;
        prop.proposalType = proposalType;
        prop.title = title;
        prop.createdAt = uint64(block.timestamp);
        prop.votingDeadline = uint64(block.timestamp) + votingDuration;
        prop.eligibleVoterSnapshot = eligibleCount;
        prop.status = ISquadVaultTypes.ProposalStatus.Active;
        prop.targetAddress = targetAddress;
        prop.targetAmount = targetAmount;
        prop.targetFlag = targetFlag;
        prop.referenceId = referenceId;
        prop.ruleAction = ruleAction;
        prop.investment = investment;

        proposer.proposalsCreated += 1;
        _touchActivity(s);
        emit ISquadVaultTypes.ProposalCreated(proposalId, caller, proposalType, title, eligibleCount);
    }

    function castVote(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 proposalId,
        bool support
    ) external {
        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        if (prop.id == 0 || prop.status != ISquadVaultTypes.ProposalStatus.Active) {
            revert ISquadVaultTypes.ProposalNotActive();
        }
        if (block.timestamp > prop.votingDeadline) revert ISquadVaultTypes.VotingClosed();
        if (!s.proposalEligibleVoter[proposalId][caller]) revert ISquadVaultTypes.NotEligibleVoter();
        if (s.hasVoted[proposalId][caller]) revert ISquadVaultTypes.AlreadyVoted();

        s.hasVoted[proposalId][caller] = true;
        if (support) {
            prop.yesVotes += 1;
        } else {
            prop.noVotes += 1;
        }
        s.members[caller].votesParticipated += 1;
        _touchActivity(s);

        emit ISquadVaultTypes.VoteCast(proposalId, caller, support);
    }

    function finalizeProposal(ISquadVaultTypes.VaultState storage s, uint256 proposalId) external {
        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        if (prop.id == 0 || prop.status != ISquadVaultTypes.ProposalStatus.Active) {
            revert ISquadVaultTypes.ProposalNotActive();
        }

        bool allVoted = (prop.yesVotes + prop.noVotes) == prop.eligibleVoterSnapshot;
        if (block.timestamp <= prop.votingDeadline && !allVoted) {
            revert ISquadVaultTypes.VotingStillOpen();
        }

        bool passed = _evaluateProposal(s, prop);
        if (!passed) {
            prop.status = ISquadVaultTypes.ProposalStatus.Defeated;
            emit ISquadVaultTypes.ProposalDefeated(proposalId);
            return;
        }

        if (prop.proposalType == ISquadVaultTypes.ProposalType.Investment) {
            _reserveInvestmentCapital(s, prop);
        } else {
            _executeGovernanceProposal(s, prop);
            prop.status = ISquadVaultTypes.ProposalStatus.Executed;
        }

        _touchActivity(s);
    }

    function challengeInvestment(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 proposalId,
        string calldata reason,
        string calldata evidenceHash
    ) external {
        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        if (prop.id == 0 || prop.status != ISquadVaultTypes.ProposalStatus.ApprovedCoolingOff) {
            revert ISquadVaultTypes.ProposalNotActive();
        }
        if (block.timestamp >= prop.coolingOffEnd) revert ISquadVaultTypes.ChallengeWindowClosed();

        ISquadVaultTypes.Member storage m = s.members[caller];
        if (m.level == ISquadVaultTypes.MembershipLevel.Probationary) {
            revert ISquadVaultTypes.ProbationaryRestricted();
        }
        if (s.hasChallengedProposal[proposalId][caller]) revert ISquadVaultTypes.AlreadyChallenged();
        if (prop.challengeCount >= s.config.maxChallengesPerProposal) {
            revert ISquadVaultTypes.ChallengeLimitReached();
        }

        s.hasChallengedProposal[proposalId][caller] = true;
        prop.challengeCount += 1;
        prop.status = ISquadVaultTypes.ProposalStatus.Challenged;

        s.proposalChallenges[proposalId].push(
            ISquadVaultTypes.ChallengeRecord({
                proposalId: proposalId,
                challenger: caller,
                reason: reason,
                evidenceHash: evidenceHash,
                createdAt: uint64(block.timestamp),
                resolved: false,
                upheld: false,
                reviewer: address(0),
                resolutionNote: ""
            })
        );

        _touchActivity(s);
        emit ISquadVaultTypes.InvestmentChallenged(proposalId, caller, prop.challengeCount, evidenceHash);
    }

    function resolveChallenge(
        ISquadVaultTypes.VaultState storage s,
        address caller,
        uint256 proposalId,
        bool uphold,
        string calldata resolutionNote
    ) external {
        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        if (prop.id == 0 || prop.status != ISquadVaultTypes.ProposalStatus.Challenged) {
            revert ISquadVaultTypes.ProposalNotChallenged();
        }

        ISquadVaultTypes.Member storage reviewer = s.members[caller];
        if (reviewer.level < ISquadVaultTypes.MembershipLevel.Established) {
            revert ISquadVaultTypes.InsufficientReviewerTier();
        }

        ISquadVaultTypes.ChallengeRecord[] storage list = s.proposalChallenges[proposalId];
        ISquadVaultTypes.ChallengeRecord storage latest = list[list.length - 1];
        if (
            caller == prop.proposer ||
            caller == latest.challenger ||
            caller == prop.investment.recipient
        ) {
            revert ISquadVaultTypes.ConflictedReviewer();
        }

        latest.resolved = true;
        latest.upheld = uphold;
        latest.reviewer = caller;
        latest.resolutionNote = resolutionNote;

        if (uphold) {
            prop.status = ISquadVaultTypes.ProposalStatus.Cancelled;
            s.reservedCapital -= prop.investment.requestedCapital;
            s.availableCapital += prop.investment.requestedCapital;
        } else {
            prop.status = block.timestamp >= prop.coolingOffEnd
                ? ISquadVaultTypes.ProposalStatus.ReadyToExecute
                : ISquadVaultTypes.ProposalStatus.ApprovedCoolingOff;
        }

        _touchActivity(s);
        emit ISquadVaultTypes.ChallengeResolved(proposalId, caller, uphold, resolutionNote);
    }

    function executeInvestment(ISquadVaultTypes.VaultState storage s, uint256 proposalId) external {
        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        if (
            prop.id == 0 ||
            (prop.status != ISquadVaultTypes.ProposalStatus.ApprovedCoolingOff &&
                prop.status != ISquadVaultTypes.ProposalStatus.ReadyToExecute)
        ) {
            revert ISquadVaultTypes.ProposalNotReady();
        }
        if (block.timestamp < prop.coolingOffEnd) revert ISquadVaultTypes.CoolingOffActive();

        ISquadVaultTypes.InvestmentMetadata storage inv = prop.investment;
        if (!s.approvedRecipients[inv.recipient]) revert ISquadVaultTypes.UnapprovedRecipient();
        if (s.reservedCapital < inv.requestedCapital) {
            revert ISquadVaultTypes.InsufficientAvailableCapital();
        }

        uint256 totalPool = s.availableCapital + s.reservedCapital + s.investedCapital;
        if (
            !inv.isConcentrationException &&
            !GovernanceMath.withinConcentrationLimit(
                s.recipientExposure[inv.recipient],
                inv.requestedCapital,
                totalPool,
                s.config.maxConcentrationBps
            )
        ) {
            revert ISquadVaultTypes.ConcentrationLimitExceeded();
        }

        prop.status = ISquadVaultTypes.ProposalStatus.Executed;
        s.reservedCapital -= inv.requestedCapital;
        s.investedCapital += inv.requestedCapital;
        s.recipientExposure[inv.recipient] += inv.requestedCapital;
        s.proposalInvestedRemaining[proposalId] = inv.requestedCapital;

        ISquadVaultTypes.Member storage proposer = s.members[prop.proposer];
        if (proposer.experienceRating < 5) {
            proposer.experienceRating += 1;
        }
        if (s.totalGroupContributed > 0) {
            for (uint256 i = 0; i < s.memberList.length; i++) {
                ISquadVaultTypes.Member storage m = s.members[s.memberList[i]];
                if (m.totalContributed == 0 || m.exiting) continue;
                m.allocatedInvestmentCapital +=
                    (inv.requestedCapital * m.totalContributed) /
                    s.totalGroupContributed;
            }
        }

        _touchActivity(s);
        (bool ok, ) = payable(inv.recipient).call{value: inv.requestedCapital}("");
        if (!ok) revert ISquadVaultTypes.TransferFailed();

        emit ISquadVaultTypes.InvestmentExecuted(proposalId, inv.recipient, inv.requestedCapital);
    }

    function recordInvestmentReturn(
        ISquadVaultTypes.VaultState storage s,
        uint256 proposalId,
        uint256 principalReturned,
        uint256 valueReceived
    ) external {
        if (valueReceived == 0) revert ISquadVaultTypes.InvalidZeroAmount();
        ISquadVaultTypes.Proposal storage prop = s.proposals[proposalId];
        if (
            prop.id == 0 ||
            prop.proposalType != ISquadVaultTypes.ProposalType.Investment ||
            prop.status != ISquadVaultTypes.ProposalStatus.Executed
        ) {
            revert ISquadVaultTypes.ProposalNotActive();
        }

        uint256 remaining = s.proposalInvestedRemaining[proposalId];
        uint256 principalCleared = principalReturned > remaining ? remaining : principalReturned;

        s.proposalInvestedRemaining[proposalId] -= principalCleared;
        s.investedCapital -= principalCleared;
        address recipient = prop.investment.recipient;
        if (s.recipientExposure[recipient] >= principalCleared) {
            s.recipientExposure[recipient] -= principalCleared;
        } else {
            s.recipientExposure[recipient] = 0;
        }

        s.availableCapital += valueReceived;

        int256 netPnL = int256(valueReceived) - int256(principalCleared);
        if (s.totalGroupContributed > 0) {
            for (uint256 i = 0; i < s.memberList.length; i++) {
                ISquadVaultTypes.Member storage m = s.members[s.memberList[i]];
                if (m.totalContributed == 0) continue;
                if (principalCleared > 0 && m.allocatedInvestmentCapital > 0) {
                    uint256 allocReduction = (principalCleared * m.totalContributed) /
                        s.totalGroupContributed;
                    m.allocatedInvestmentCapital = allocReduction >= m.allocatedInvestmentCapital
                        ? 0
                        : m.allocatedInvestmentCapital - allocReduction;
                }
                if (netPnL != 0) {
                    int256 share = (netPnL * int256(m.totalContributed)) /
                        int256(s.totalGroupContributed);
                    m.realizedPnL += share;
                }
            }
        }

        _touchActivity(s);
        emit ISquadVaultTypes.InvestmentReturnRecorded(proposalId, principalCleared, netPnL);
    }

    function _evaluateProposal(
        ISquadVaultTypes.VaultState storage s,
        ISquadVaultTypes.Proposal storage prop
    ) internal view returns (bool) {
        if (
            prop.proposalType == ISquadVaultTypes.ProposalType.Routine ||
            prop.proposalType == ISquadVaultTypes.ProposalType.QuotaAdjustment
        ) {
            return
                GovernanceMath.passesRoutineMajority(
                    prop.yesVotes,
                    prop.noVotes,
                    prop.eligibleVoterSnapshot,
                    s.config.quorumBps
                );
        }
        if (
            prop.proposalType == ISquadVaultTypes.ProposalType.Investment &&
            prop.investment.isConcentrationException
        ) {
            return
                GovernanceMath.passesBpsMajority(
                    prop.yesVotes,
                    prop.noVotes,
                    prop.eligibleVoterSnapshot,
                    s.config.quorumBps,
                    s.config.exceptionMajorityBps
                );
        }
        return
            GovernanceMath.passesTwoThirdsMajority(
                prop.yesVotes,
                prop.noVotes,
                prop.eligibleVoterSnapshot,
                s.config.quorumBps
            );
    }

    function _reserveInvestmentCapital(
        ISquadVaultTypes.VaultState storage s,
        ISquadVaultTypes.Proposal storage prop
    ) internal {
        ISquadVaultTypes.InvestmentMetadata storage inv = prop.investment;
        if (s.availableCapital < inv.requestedCapital) {
            revert ISquadVaultTypes.InsufficientAvailableCapital();
        }
        if (!s.approvedRecipients[inv.recipient]) revert ISquadVaultTypes.UnapprovedRecipient();

        uint256 totalPool = s.availableCapital + s.reservedCapital + s.investedCapital;
        if (
            !inv.isConcentrationException &&
            !GovernanceMath.withinConcentrationLimit(
                s.recipientExposure[inv.recipient],
                inv.requestedCapital,
                totalPool,
                s.config.maxConcentrationBps
            )
        ) {
            revert ISquadVaultTypes.ConcentrationLimitExceeded();
        }

        s.availableCapital -= inv.requestedCapital;
        s.reservedCapital += inv.requestedCapital;
        prop.status = ISquadVaultTypes.ProposalStatus.ApprovedCoolingOff;
        prop.coolingOffEnd = uint64(block.timestamp) + s.config.coolingOffDuration;

        emit ISquadVaultTypes.CapitalReserved(
            prop.id,
            inv.requestedCapital,
            inv.recipient,
            prop.coolingOffEnd
        );
    }

    function _executeGovernanceProposal(
        ISquadVaultTypes.VaultState storage s,
        ISquadVaultTypes.Proposal storage prop
    ) internal {
        if (prop.proposalType == ISquadVaultTypes.ProposalType.Routine) {
            if (prop.targetFlag && prop.referenceId != 0) {
                ISquadVaultTypes.Dispute storage d = s.disputes[prop.referenceId];
                d.status = ISquadVaultTypes.DisputeStatus.Upheld;
                if (d.category == ISquadVaultTypes.DisputeCategory.Penalty) {
                    ISquadVaultTypes.PenaltyRecord storage p = s.penalties[d.referenceId];
                    if (p.status == ISquadVaultTypes.PenaltyStatus.Finalized) {
                        ISquadVaultTypes.Member storage subj = s.members[d.subjectMember];
                        subj.reliabilityScore = ReputationEngine.increaseScore(
                            subj.reliabilityScore,
                            ReputationEngine.DEFAULT_PENALTY
                        );
                        if (s.availableCapital >= p.penaltyAmount) {
                            s.availableCapital -= p.penaltyAmount;
                            subj.collateralBalance += p.penaltyAmount;
                            s.totalSecurityCollateral += p.penaltyAmount;
                        }
                        p.status = ISquadVaultTypes.PenaltyStatus.Voided;
                    }
                }
            } else if (prop.targetAddress != address(0)) {
                s.approvedOnboarding[prop.targetAddress] = true;
            }
        } else if (prop.proposalType == ISquadVaultTypes.ProposalType.RuleChange) {
            _applyRuleChange(s, prop.ruleAction);
        } else if (prop.proposalType == ISquadVaultTypes.ProposalType.QuotaAdjustment) {
            ISquadVaultTypes.Member storage m = s.members[prop.targetAddress];
            if (m.wallet == address(0)) revert ISquadVaultTypes.NotMember();
            if (prop.referenceId != 0) {
                ISquadVaultTypes.HardshipRequest storage hr = s.hardshipRequests[prop.referenceId][
                    prop.targetAddress
                ];
                hr.pending = false;
                hr.approved = true;
                emit ISquadVaultTypes.HardshipResolved(prop.referenceId, prop.targetAddress, true);
            }
            if (prop.targetFlag) {
                uint256 oldOblig = m.outstandingObligation;
                if (prop.targetAmount < oldOblig) {
                    uint256 diff = oldOblig - prop.targetAmount;
                    m.outstandingObligation = prop.targetAmount;
                    s.totalOutstandingObligations -= diff;
                }
                m.contributionQuota = prop.targetAmount;
                s.cycleQuota[s.currentCycleId][prop.targetAddress] = prop.targetAmount;
            }
        } else if (prop.proposalType == ISquadVaultTypes.ProposalType.GuardianChange) {
            ISquadVaultTypes.Member storage candidate = s.members[prop.targetAddress];
            if (candidate.wallet == address(0) || !candidate.isActive) {
                revert ISquadVaultTypes.NotMember();
            }
            if (prop.targetFlag && candidate.level != ISquadVaultTypes.MembershipLevel.Veteran) {
                revert ISquadVaultTypes.GuardianMustBeVeteran();
            }
            candidate.isGuardian = prop.targetFlag;
            emit ISquadVaultTypes.GuardianUpdated(prop.targetAddress, prop.targetFlag);
        } else if (prop.proposalType == ISquadVaultTypes.ProposalType.FounderReplacement) {
            ISquadVaultTypes.Member storage newFounder = s.members[prop.targetAddress];
            if (newFounder.wallet == address(0) || !newFounder.isActive) {
                revert ISquadVaultTypes.NotMember();
            }
            address oldFounder = s.config.founder;
            s.config.founder = prop.targetAddress;
            emit ISquadVaultTypes.FounderReplaced(oldFounder, prop.targetAddress);
        } else if (prop.proposalType == ISquadVaultTypes.ProposalType.Dissolution) {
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
                "Approved by 2/3 governance dissolution vote"
            );
        }
    }

    function _applyRuleChange(
        ISquadVaultTypes.VaultState storage s,
        ISquadVaultTypes.RuleChangeAction storage action
    ) internal {
        ISquadVaultTypes.RuleParam p = action.param;
        if (p == ISquadVaultTypes.RuleParam.CycleDuration && action.uintValue > 0) {
            s.config.cycleDuration = uint64(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.ContributionWindow && action.uintValue > 0) {
            s.config.contributionWindow = uint64(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.GracePeriod) {
            s.config.gracePeriod = uint64(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.VotingMaturityPeriod) {
            s.config.votingMaturityPeriod = uint64(action.uintValue);
        } else if (
            p == ISquadVaultTypes.RuleParam.QuorumBps &&
            action.uintValue >= 5000 &&
            action.uintValue <= 10_000
        ) {
            s.config.quorumBps = uint16(action.uintValue);
        } else if (
            p == ISquadVaultTypes.RuleParam.ExceptionMajorityBps &&
            action.uintValue >= 6667 &&
            action.uintValue <= 10_000
        ) {
            s.config.exceptionMajorityBps = uint16(action.uintValue);
        } else if (
            p == ISquadVaultTypes.RuleParam.MaxConcentrationBps &&
            action.uintValue > 0 &&
            action.uintValue <= 10_000
        ) {
            s.config.maxConcentrationBps = uint16(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.CoolingOffDuration) {
            s.config.coolingOffDuration = uint64(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.MaxChallengesPerProposal) {
            s.config.maxChallengesPerProposal = uint8(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.MaxPenaltyBps && action.uintValue <= 5000) {
            s.config.maxPenaltyBps = uint16(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.InactivityThreshold) {
            s.config.inactivityThreshold = uint64(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.ReactivationWindow) {
            s.config.reactivationWindow = uint64(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.GuardianThreshold && action.uintValue > 0) {
            s.config.guardianThreshold = uint8(action.uintValue);
        } else if (p == ISquadVaultTypes.RuleParam.ApprovedRecipient && action.addrValue != address(0)) {
            s.approvedRecipients[action.addrValue] = action.boolValue;
        } else if (p == ISquadVaultTypes.RuleParam.InitialSetupClosed) {
            s.initialSetupClosed = action.boolValue;
        } else {
            revert ISquadVaultTypes.InvalidConfiguration();
        }
        emit ISquadVaultTypes.RuleUpdated(p, action.uintValue, action.addrValue, action.boolValue);
    }

    function _touchActivity(ISquadVaultTypes.VaultState storage s) internal {
        s.config.lastActivityAt = uint64(block.timestamp);
        if (s.config.reactivationDeadline != 0) {
            s.config.reactivationDeadline = 0;
        }
    }
}
