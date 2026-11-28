export type ExperienceMode = 'beginner' | 'advanced';

export type NavRouteId =
  | 'dashboard'
  | 'academy'
  | 'journey'
  | 'guardians'
  | 'members'
  | 'governance'
  | 'treasury'
  | 'contributions'
  | 'collateral'
  | 'marketplace'
  | 'investments'
  | 'cooling-off'
  | 'security'
  | 'disputes'
  | 'exit'
  | 'settings';

export enum MembershipLevel {
  Probationary = 1,
  Active = 2,
  Established = 3,
  Veteran = 4,
}

export const MEMBERSHIP_LEVEL_LABELS: Record<MembershipLevel, string> = {
  [MembershipLevel.Probationary]: 'Level 1 · Probationary',
  [MembershipLevel.Active]: 'Level 2 · Active',
  [MembershipLevel.Established]: 'Level 3 · Established',
  [MembershipLevel.Veteran]: 'Level 4 · Veteran',
};

export type RiskPreference = 'Conservative' | 'Balanced' | 'Aggressive';

export type ProposalType =
  | 'Routine'
  | 'Investment'
  | 'RuleChange'
  | 'QuotaAdjustment'
  | 'GuardianChange'
  | 'FounderReplacement'
  | 'Dissolution';

export type ProposalStatus =
  | 'Active'
  | 'Defeated'
  | 'ApprovedCoolingOff'
  | 'Challenged'
  | 'ReadyToExecute'
  | 'Executed'
  | 'Cancelled';

export type ArrangementType =
  | 'TemporaryAdvance'
  | 'AdditionalContribution'
  | 'VoluntaryTransfer';

export type DisputeCategory =
  | 'Penalty'
  | 'Reputation'
  | 'Contribution'
  | 'Membership'
  | 'InvestmentRule';

export type TxStatus = 'pending' | 'confirmed' | 'error' | 'info';

export interface TxNotification {
  id: string;
  title: string;
  message: string;
  status: TxStatus;
  txHash?: string;
  timestamp: number;
}

export interface WalletState {
  address: string | null;
  chainId: number | null;
  balanceAvax: string | null;
  walletProviderName: 'MetaMask' | 'Core Wallet' | 'Injected Wallet' | null;
  isConnecting: boolean;
  isSwitchingNetwork: boolean;
  error: string | null;
}

export interface AdvancementRequirement {
  targetLevel: MembershipLevel;
  label: string;
  minDays: number;
  minCompletedCycles: number;
  minReliabilityScore: number;
  privileges: string[];
  restrictions: string[];
}

export interface OnChainGroupConfig {
  groupName: string;
  founder: string;
  createdAt: number;
  lastActivityAt: number;
  cycleDuration: number;
  contributionWindow: number;
  gracePeriod: number;
  votingMaturityPeriod: number;
  coolingOffDuration: number;
  inactivityThreshold: number;
  reactivationWindow: number;
  quorumBps: number;
  exceptionMajorityBps: number;
  maxConcentrationBps: number;
  maxPenaltyBps: number;
  maxChallengesPerProposal: number;
  guardianThreshold: number;
  dissolved: boolean;
  reactivationDeadline: number;
}

export interface OnChainTreasurySnapshot {
  availableCapital: bigint;
  reservedCapital: bigint;
  investedCapital: bigint;
  totalSecurityCollateral: bigint;
  pendingExitCapital: bigint;
  marketplaceEscrow: bigint;
  totalOutstandingObligations: bigint;
  maxSingleInvestmentAllowed: bigint;
  vaultBalance: bigint;
}

export interface OnChainMember {
  wallet: string;
  displayName: string;
  level: MembershipLevel;
  joinedAt: number;
  votingEligibleAt: number;
  isActive: boolean;
  isGuardian: boolean;
  exiting: boolean;
  contributionQuota: bigint;
  outstandingObligation: bigint;
  completedCycles: number;
  missedContributions: number;
  onTimeContributions: number;
  consecutiveDefaults: number;
  collateralBalance: bigint;
  requiredCollateral: bigint;
  lockedDisputeCollateral: bigint;
  reliabilityScore: number;
  ruleViolations: number;
  experienceRating: number;
  riskPreference: number;
  proposalsCreated: number;
  votesParticipated: number;
  totalContributed: bigint;
  allocatedInvestmentCapital: bigint;
  realizedPnL: bigint;
}

export interface OnChainCycleInfo {
  cycleId: number;
  startAt: number;
  dueAt: number;
  endAt: number;
  finalized: boolean;
}

export interface OnChainInvestmentMetadata {
  projectName: string;
  description: string;
  requestedCapital: bigint;
  recipient: string;
  expectedDurationDays: number;
  riskDisclosure: string;
  exitConditions: string;
  conflictOfInterest: string;
  isConcentrationException: boolean;
}

export interface OnChainProposal {
  id: number;
  proposer: string;
  proposalType: number;
  title: string;
  createdAt: number;
  votingDeadline: number;
  eligibleVoterSnapshot: number;
  yesVotes: number;
  noVotes: number;
  status: number;
  coolingOffEnd: number;
  challengeCount: number;
  targetAddress: string;
  targetAmount: bigint;
  targetFlag: boolean;
  referenceId: number;
  investment: OnChainInvestmentMetadata;
  recipientApproved?: boolean;
}

export interface OnChainChallengeRecord {
  proposalId: number;
  challenger: string;
  reason: string;
  evidenceHash: string;
  createdAt: number;
  resolved: boolean;
  upheld: boolean;
  reviewer: string;
  resolutionNote: string;
}

export interface OnChainPenaltyRecord {
  id: number;
  cycleId: number;
  member: string;
  missedAmount: bigint;
  penaltyAmount: bigint;
  penaltyBps: number;
  assessedAt: number;
  disputeWindowEnd: number;
  status: number;
}

export interface OnChainMarketplaceOffer {
  id: number;
  offeror: string;
  beneficiary: string;
  amount: bigint;
  repaidAmount: bigint;
  arrangementType: number;
  conditions: string;
  repaymentOrOwnershipTerms: string;
  repaymentDeadline: number;
  accepted: boolean;
  fulfilled: boolean;
  cancelled: boolean;
}

export interface OnChainDispute {
  id: number;
  initiator: string;
  subjectMember: string;
  category: number;
  referenceId: number;
  lockedAmount: bigint;
  evidenceHash: string;
  reviewer: string;
  status: number;
  resolutionNote: string;
  appealDeadline: number;
  appealed: boolean;
  appealProposalId: number;
}

export interface OnChainExitSettlement {
  member: string;
  requestedAt: number;
  liquidEntitlement: bigint;
  collateralReturned: bigint;
  deductedLiabilities: bigint;
  illiquidReservedShare: bigint;
  claimedAmount: bigint;
  settled: boolean;
}

export interface OnChainPenaltyTier {
  minDaysPastGrace: number;
  maxDaysPastGrace: number;
  penaltyBps: number;
}

export interface ChainEventLog {
  id: string;
  eventName: string;
  summary: string;
  txHash: string;
  blockNumber: number;
}
