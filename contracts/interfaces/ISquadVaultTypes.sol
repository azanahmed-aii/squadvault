// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ISquadVaultTypes
 * @notice Shared enums, structs, custom errors, and events for SquadVault.
 */
interface ISquadVaultTypes {
    enum MembershipLevel {
        None,
        Probationary,
        Active,
        Established,
        Veteran
    }

    enum RiskPreference {
        Conservative,
        Balanced,
        Aggressive
    }

    enum ProposalType {
        Routine,
        Investment,
        RuleChange,
        QuotaAdjustment,
        GuardianChange,
        FounderReplacement,
        Dissolution
    }

    enum ProposalStatus {
        Active,
        Defeated,
        ApprovedCoolingOff,
        Challenged,
        ReadyToExecute,
        Executed,
        Cancelled
    }

    enum ArrangementType {
        TemporaryAdvance,
        AdditionalContribution,
        VoluntaryTransfer
    }

    enum DisputeCategory {
        Penalty,
        Reputation,
        Contribution,
        Membership,
        InvestmentRule
    }

    enum DisputeStatus {
        Open,
        UnderReview,
        Upheld,
        Rejected,
        Appealed
    }

    enum PenaltyStatus {
        Pending,
        Disputed,
        Finalized,
        Voided,
        Waived
    }

    enum RuleParam {
        CycleDuration,
        ContributionWindow,
        GracePeriod,
        VotingMaturityPeriod,
        QuorumBps,
        ExceptionMajorityBps,
        MaxConcentrationBps,
        CoolingOffDuration,
        MaxChallengesPerProposal,
        MaxPenaltyBps,
        InactivityThreshold,
        ReactivationWindow,
        GuardianThreshold,
        ApprovedRecipient,
        InitialSetupClosed,
        AdvancementCriteria
    }

    struct GroupConfig {
        string groupName;
        address founder;
        uint64 createdAt;
        uint64 lastActivityAt;
        uint64 cycleDuration;
        uint64 contributionWindow;
        uint64 gracePeriod;
        uint64 votingMaturityPeriod;
        uint64 coolingOffDuration;
        uint64 inactivityThreshold;
        uint64 reactivationWindow;
        uint16 quorumBps;
        uint16 exceptionMajorityBps;
        uint16 maxConcentrationBps;
        uint16 maxPenaltyBps;
        uint8 maxChallengesPerProposal;
        uint8 guardianThreshold;
        bool dissolved;
        uint64 reactivationDeadline;
    }

    struct GroupConfigInit {
        string groupName;
        uint64 cycleDuration;
        uint64 contributionWindow;
        uint64 gracePeriod;
        uint64 votingMaturityPeriod;
        uint64 coolingOffDuration;
        uint64 inactivityThreshold;
        uint64 reactivationWindow;
        uint16 quorumBps;
        uint16 exceptionMajorityBps;
        uint16 maxConcentrationBps;
        uint16 maxPenaltyBps;
        uint8 maxChallengesPerProposal;
        uint8 guardianThreshold;
    }

    struct GenesisGuardianInit {
        address wallet;
        string displayName;
        uint256 contributionQuota;
        uint256 requiredCollateral;
        RiskPreference riskPreference;
    }

    struct AdvancementConfig {
        uint64 minMembershipDuration;
        uint16 minCompletedCycles;
        uint8 minReliabilityScore;
    }

    struct PenaltyTier {
        uint16 minDaysPastGrace;
        uint16 maxDaysPastGrace; // type(uint16).max for open-ended top tier
        uint16 penaltyBps;
    }

    struct Member {
        address wallet;
        string displayName;
        MembershipLevel level;
        uint64 joinedAt;
        uint64 votingEligibleAt;
        bool isActive;
        bool isGuardian;
        bool exiting;
        uint256 contributionQuota;
        uint256 outstandingObligation;
        uint16 completedCycles;
        uint16 missedContributions;
        uint16 onTimeContributions;
        uint16 consecutiveDefaults;
        uint256 collateralBalance;
        uint256 requiredCollateral;
        uint256 lockedDisputeCollateral;
        uint8 reliabilityScore;
        uint16 ruleViolations;
        uint8 experienceRating;
        RiskPreference riskPreference;
        uint32 proposalsCreated;
        uint32 votesParticipated;
        uint256 totalContributed;
        uint256 allocatedInvestmentCapital;
        int256 realizedPnL;
    }

    struct CycleInfo {
        uint256 cycleId;
        uint64 startAt;
        uint64 dueAt;
        uint64 endAt;
        bool finalized;
    }

    struct InvestmentMetadata {
        string projectName;
        string description;
        uint256 requestedCapital;
        address recipient;
        uint32 expectedDurationDays;
        string riskDisclosure;
        string exitConditions;
        string conflictOfInterest;
        bool isConcentrationException;
    }

    struct RuleChangeAction {
        RuleParam param;
        uint256 uintValue;
        address addrValue;
        bool boolValue;
    }

    struct Proposal {
        uint256 id;
        address proposer;
        ProposalType proposalType;
        string title;
        uint64 createdAt;
        uint64 votingDeadline;
        uint32 eligibleVoterSnapshot;
        uint32 yesVotes;
        uint32 noVotes;
        ProposalStatus status;
        uint64 coolingOffEnd;
        uint8 challengeCount;
        // Optional typed payloads depending on ProposalType
        address targetAddress;
        uint256 targetAmount;
        bool targetFlag;
        uint256 referenceId;
        RuleChangeAction ruleAction;
        InvestmentMetadata investment;
    }

    struct ChallengeRecord {
        uint256 proposalId;
        address challenger;
        string reason;
        string evidenceHash;
        uint64 createdAt;
        bool resolved;
        bool upheld;
        address reviewer;
        string resolutionNote;
    }

    struct PenaltyRecord {
        uint256 id;
        uint256 cycleId;
        address member;
        uint256 missedAmount;
        uint256 penaltyAmount;
        uint16 penaltyBps;
        uint64 assessedAt;
        uint64 disputeWindowEnd;
        PenaltyStatus status;
    }

    struct HardshipRequest {
        uint256 cycleId;
        address member;
        string reason;
        uint64 requestedAt;
        bool pending;
        bool approved;
    }

    struct MarketplaceOffer {
        uint256 id;
        address offeror;
        address beneficiary;
        uint256 amount;
        uint256 repaidAmount;
        ArrangementType arrangementType;
        string conditions;
        string repaymentOrOwnershipTerms;
        uint64 repaymentDeadline;
        bool accepted;
        bool fulfilled;
        bool cancelled;
    }

    struct Dispute {
        uint256 id;
        address initiator;
        address subjectMember;
        DisputeCategory category;
        uint256 referenceId;
        uint256 lockedAmount;
        string evidenceHash;
        address reviewer;
        DisputeStatus status;
        string resolutionNote;
        uint64 appealDeadline;
        bool appealed;
        uint256 appealProposalId;
    }

    struct ExitSettlement {
        address member;
        uint64 requestedAt;
        uint256 liquidEntitlement;
        uint256 collateralReturned;
        uint256 deductedLiabilities;
        uint256 illiquidReservedShare;
        uint256 claimedAmount;
        bool settled;
    }

    struct TreasurySnapshot {
        uint256 availableCapital;
        uint256 reservedCapital;
        uint256 investedCapital;
        uint256 totalSecurityCollateral;
        uint256 pendingExitCapital;
        uint256 marketplaceEscrow;
        uint256 totalOutstandingObligations;
        uint256 maxSingleInvestmentAllowed;
        uint256 vaultBalance;
    }

    struct VaultState {
        GroupConfig config;
        bool initialSetupClosed;
        uint256 availableCapital;
        uint256 reservedCapital;
        uint256 investedCapital;
        uint256 totalSecurityCollateral;
        uint256 pendingExitCapital;
        uint256 marketplaceEscrow;
        uint256 totalOutstandingObligations;
        uint256 totalGroupContributed;
        address[] memberList;
        mapping(address => Member) members;
        mapping(address => bool) approvedOnboarding;
        mapping(MembershipLevel => AdvancementConfig) advancementConfigs;
        PenaltyTier[] penaltyTiers;
        uint256 currentCycleId;
        mapping(uint256 => CycleInfo) cycles;
        mapping(uint256 => mapping(address => uint256)) cycleQuota;
        mapping(uint256 => mapping(address => uint256)) cyclePaid;
        mapping(uint256 => mapping(address => bool)) cycleCredited;
        mapping(uint256 => mapping(address => HardshipRequest)) hardshipRequests;
        uint256 nextPenaltyId;
        mapping(uint256 => PenaltyRecord) penalties;
        mapping(uint256 => mapping(address => uint256)) cycleMemberPenaltyId;
        uint256 nextProposalId;
        mapping(uint256 => Proposal) proposals;
        mapping(uint256 => mapping(address => bool)) proposalEligibleVoter;
        mapping(uint256 => mapping(address => bool)) hasVoted;
        mapping(uint256 => ChallengeRecord[]) proposalChallenges;
        mapping(uint256 => mapping(address => bool)) hasChallengedProposal;
        mapping(address => bool) approvedRecipients;
        mapping(address => uint256) recipientExposure;
        mapping(uint256 => uint256) proposalInvestedRemaining;
        uint256 nextOfferId;
        mapping(uint256 => MarketplaceOffer) offers;
        uint256 nextDisputeId;
        mapping(uint256 => Dispute) disputes;
        uint256 pauseActionNonce;
        mapping(uint256 => mapping(bool => uint8)) pauseApprovalCount;
        mapping(uint256 => mapping(bool => mapping(address => bool))) pauseApprovedBy;
        mapping(address => ExitSettlement) exitSettlements;
        mapping(address => bool) dissolutionClaimed;
        uint256 dissolutionPoolSnapshot;
        uint256 dissolutionTotalContributedSnapshot;
    }

    // --- Custom Errors ---
    error NotMember();
    error AlreadyMember();
    error MemberInactiveOrExiting();
    error UnauthorizedOnboarding();
    error ProbationaryRestricted();
    error VotingMaturityNotMet();
    error NotEligibleVoter();
    error AlreadyVoted();
    error ProposalNotActive();
    error VotingStillOpen();
    error VotingClosed();
    error QuorumNotReached();
    error ThresholdNotReached();
    error ConcentrationLimitExceeded();
    error CoolingOffActive();
    error ChallengeWindowClosed();
    error ChallengeLimitReached();
    error AlreadyChallenged();
    error ProposalNotChallenged();
    error ProposalNotReady();
    error UnapprovedRecipient();
    error InsufficientAvailableCapital();
    error CollateralLockedInDispute();
    error InsufficientUnlockedCollateral();
    error OutstandingObligationsExist();
    error ConflictedReviewer();
    error InsufficientReviewerTier();
    error UnauthorizedGuardian();
    error GuardianMustBeVeteran();
    error UnilateralWithdrawalForbidden();
    error InvalidZeroAmount();
    error InvalidAddress();
    error InvalidConfiguration();
    error CycleNotEnded();
    error GracePeriodNotExpired();
    error PenaltyAlreadyAssessed();
    error NoMissedObligation();
    error HardshipPendingOrApproved();
    error DisputeWindowActive();
    error InvalidPenaltyState();
    error InvalidDisputeState();
    error AppealNotAllowed();
    error OfferNotOpen();
    error OfferUnauthorizedCounterparty();
    error OfferAmountMismatch();
    error GroupAlreadyDissolved();
    error InactivityThresholdNotMet();
    error ReactivationWindowActive();
    error NoPendingSettlement();
    error TransferFailed();

    // --- Events ---
    event GroupInitialized(string groupName, address indexed founder, uint256 timestamp);
    event MemberRegistered(
        address indexed wallet,
        string displayName,
        MembershipLevel level,
        uint256 contributionQuota
    );
    event MemberAdvanced(address indexed wallet, MembershipLevel oldLevel, MembershipLevel newLevel);
    event ContributionRecorded(
        uint256 indexed cycleId,
        address indexed member,
        uint256 amount,
        bool onTime,
        uint8 newReliabilityScore
    );
    event CycleAdvanced(uint256 indexed newCycleId, uint64 startAt, uint64 dueAt, uint64 endAt);
    event CollateralDeposited(address indexed member, uint256 amount, uint256 newBalance);
    event CollateralWithdrawn(address indexed member, uint256 amount, uint256 newBalance);
    event HardshipRequested(uint256 indexed cycleId, address indexed member, string reason);
    event HardshipResolved(uint256 indexed cycleId, address indexed member, bool approved);
    event PenaltyAssessed(
        uint256 indexed penaltyId,
        uint256 indexed cycleId,
        address indexed member,
        uint256 penaltyAmount,
        uint16 penaltyBps
    );
    event PenaltyFinalized(uint256 indexed penaltyId, address indexed member, uint256 deductedAmount);
    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        ProposalType proposalType,
        string title,
        uint32 eligibleVoterSnapshot
    );
    event VoteCast(uint256 indexed proposalId, address indexed voter, bool support);
    event ProposalDefeated(uint256 indexed proposalId);
    event CapitalReserved(
        uint256 indexed proposalId,
        uint256 amount,
        address indexed recipient,
        uint64 coolingOffEnd
    );
    event InvestmentChallenged(
        uint256 indexed proposalId,
        address indexed challenger,
        uint8 challengeCount,
        string evidenceHash
    );
    event ChallengeResolved(
        uint256 indexed proposalId,
        address indexed reviewer,
        bool upheld,
        string resolutionNote
    );
    event InvestmentExecuted(
        uint256 indexed proposalId,
        address indexed recipient,
        uint256 amount
    );
    event InvestmentReturnRecorded(
        uint256 indexed proposalId,
        uint256 principalReturned,
        int256 netPnL
    );
    event MarketplaceOfferCreated(
        uint256 indexed offerId,
        address indexed offeror,
        address indexed beneficiary,
        ArrangementType arrangementType,
        uint256 amount
    );
    event MarketplaceOfferAccepted(
        uint256 indexed offerId,
        address indexed acceptedBy,
        ArrangementType arrangementType
    );
    event MarketplaceOfferFulfilled(uint256 indexed offerId, uint256 amountRepaid);
    event MarketplaceOfferCancelled(uint256 indexed offerId);
    event DisputeOpened(
        uint256 indexed disputeId,
        address indexed initiator,
        address indexed subjectMember,
        DisputeCategory category,
        uint256 lockedAmount
    );
    event DisputeResolved(
        uint256 indexed disputeId,
        address indexed reviewer,
        bool upheld,
        string resolutionNote
    );
    event DisputeAppealed(uint256 indexed disputeId, uint256 indexed appealProposalId);
    event GuardianPauseApproved(
        uint256 indexed nonce,
        address indexed guardian,
        bool targetPaused,
        uint8 approvals
    );
    event GuardianUpdated(address indexed account, bool isGuardian);
    event FounderReplaced(address indexed oldFounder, address indexed newFounder);
    event RuleUpdated(RuleParam indexed param, uint256 uintValue, address addrValue, bool boolValue);
    event ExitRequested(
        address indexed member,
        uint256 liquidEntitlement,
        uint256 collateralReturned,
        uint256 illiquidReservedShare
    );
    event ExitSettled(address indexed member, uint256 payoutAmount);
    event ReactivationStarted(uint64 deadline);
    event GroupReactivated(address indexed byMember);
    event GroupDissolved(uint256 timestamp, string reason);
    event DissolutionShareClaimed(address indexed member, uint256 amount);
}
