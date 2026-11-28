import {
  BrowserProvider,
  Contract,
  Interface,
  JsonRpcProvider,
  formatEther,
  isAddress,
} from 'ethers';
import { GROUP_VAULT_ABI } from '../../config/deployments';
import { AVALANCHE_FUJI } from '../../config/network';
import {
  ChainEventLog,
  MembershipLevel,
  OnChainChallengeRecord,
  OnChainCycleInfo,
  OnChainDispute,
  OnChainExitSettlement,
  OnChainGroupConfig,
  OnChainMarketplaceOffer,
  OnChainMember,
  OnChainPenaltyRecord,
  OnChainPenaltyTier,
  OnChainProposal,
  OnChainTreasurySnapshot,
} from '../../types/squadvault';
import { getInjectedProvider } from './wallet';

export const VAULT_INTERFACE = new Interface(GROUP_VAULT_ABI);

export const PROPOSAL_TYPE_LABELS = [
  'Routine',
  'Investment',
  'RuleChange',
  'QuotaAdjustment',
  'GuardianChange',
  'FounderReplacement',
  'Dissolution',
] as const;

export const PROPOSAL_STATUS_LABELS = [
  'Active',
  'Defeated',
  'ApprovedCoolingOff',
  'Challenged',
  'ReadyToExecute',
  'Executed',
  'Cancelled',
] as const;

export const ARRANGEMENT_LABELS = [
  'TemporaryAdvance',
  'AdditionalContribution',
  'VoluntaryTransfer',
] as const;

export const DISPUTE_CATEGORY_LABELS = [
  'Penalty',
  'Reputation',
  'Contribution',
  'Membership',
  'InvestmentRule',
] as const;

export const DISPUTE_STATUS_LABELS = [
  'Open',
  'UnderReview',
  'Upheld',
  'Rejected',
  'Appealed',
] as const;

export const PENALTY_STATUS_LABELS = [
  'Pending',
  'Disputed',
  'Finalized',
  'Voided',
  'Waived',
] as const;

export const RISK_PREF_LABELS = ['Conservative', 'Balanced', 'Aggressive'] as const;

export function getReadProvider(): JsonRpcProvider | BrowserProvider {
  const { provider: injected } = getInjectedProvider();
  if (injected) {
    return new BrowserProvider(injected);
  }
  return new JsonRpcProvider(AVALANCHE_FUJI.rpcUrl);
}

export function getReadContract(address: string): Contract {
  return new Contract(address, GROUP_VAULT_ABI, getReadProvider());
}

export async function getWriteContract(address: string): Promise<Contract> {
  const { provider: injected } = getInjectedProvider();
  if (!injected) {
    throw new Error('No EVM wallet detected. Connect MetaMask or Core Wallet first.');
  }
  const browserProvider = new BrowserProvider(injected);
  const signer = await browserProvider.getSigner();
  return new Contract(address, GROUP_VAULT_ABI, signer);
}

export function parseVaultError(err: unknown): string {
  if (!err || typeof err !== 'object') {
    return 'Transaction failed.';
  }
  const e = err as {
    shortMessage?: string;
    reason?: string;
    message?: string;
    data?: string;
    info?: { error?: { data?: string; message?: string } };
  };

  const rawData = e.data ?? e.info?.error?.data;
  if (typeof rawData === 'string' && rawData.startsWith('0x') && rawData.length >= 10) {
    try {
      const parsed = VAULT_INTERFACE.parseError(rawData);
      if (parsed) {
        return `Contract reverted: ${parsed.name}()`;
      }
    } catch {
      // Fall through to generic extraction
    }
  }

  return e.reason || e.shortMessage || e.info?.error?.message || e.message || 'Transaction failed.';
}

export function formatAvax(wei: bigint, decimals = 4): string {
  const num = Number(formatEther(wei));
  if (!Number.isFinite(num)) return '0.0000';
  return num.toFixed(decimals);
}

export function shortenAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

async function fetchSequential<T>(
  maxItems: number,
  fetcher: (id: number) => Promise<T | null>
): Promise<T[]> {
  const items: T[] = [];
  for (let id = 1; id <= maxItems; id++) {
    const item = await fetcher(id);
    if (!item) break;
    items.push(item);
  }
  return items;
}

export interface VaultHydrationData {
  groupConfig: OnChainGroupConfig;
  treasury: OnChainTreasurySnapshot;
  paused: boolean;
  members: OnChainMember[];
  cycles: OnChainCycleInfo[];
  proposals: OnChainProposal[];
  challengesByProposal: Record<number, OnChainChallengeRecord[]>;
  penalties: OnChainPenaltyRecord[];
  offers: OnChainMarketplaceOffer[];
  disputes: OnChainDispute[];
  exitSettlement: OnChainExitSettlement | null;
  penaltyTiers: OnChainPenaltyTier[];
  recentEvents: ChainEventLog[];
}

export async function hydrateVaultState(
  vaultAddress: string,
  accountAddress: string | null
): Promise<VaultHydrationData> {
  if (!isAddress(vaultAddress)) {
    throw new Error('Invalid GroupVault contract address.');
  }

  const contract = getReadContract(vaultAddress);

  const [rawCfg, rawTreasury, paused, rawMembers, rawTiers] = await Promise.all([
    contract.getGroupConfig(),
    contract.getTreasurySnapshot(),
    contract.paused(),
    contract.getAllMembers(),
    contract.getPenaltyTiers(),
  ]);

  const groupConfig: OnChainGroupConfig = {
    groupName: rawCfg.groupName,
    founder: rawCfg.founder,
    createdAt: Number(rawCfg.createdAt),
    lastActivityAt: Number(rawCfg.lastActivityAt),
    cycleDuration: Number(rawCfg.cycleDuration),
    contributionWindow: Number(rawCfg.contributionWindow),
    gracePeriod: Number(rawCfg.gracePeriod),
    votingMaturityPeriod: Number(rawCfg.votingMaturityPeriod),
    coolingOffDuration: Number(rawCfg.coolingOffDuration),
    inactivityThreshold: Number(rawCfg.inactivityThreshold),
    reactivationWindow: Number(rawCfg.reactivationWindow),
    quorumBps: Number(rawCfg.quorumBps),
    exceptionMajorityBps: Number(rawCfg.exceptionMajorityBps),
    maxConcentrationBps: Number(rawCfg.maxConcentrationBps),
    maxPenaltyBps: Number(rawCfg.maxPenaltyBps),
    maxChallengesPerProposal: Number(rawCfg.maxChallengesPerProposal),
    guardianThreshold: Number(rawCfg.guardianThreshold),
    dissolved: Boolean(rawCfg.dissolved),
    reactivationDeadline: Number(rawCfg.reactivationDeadline),
  };

  const treasury: OnChainTreasurySnapshot = {
    availableCapital: BigInt(rawTreasury.availableCapital),
    reservedCapital: BigInt(rawTreasury.reservedCapital),
    investedCapital: BigInt(rawTreasury.investedCapital),
    totalSecurityCollateral: BigInt(rawTreasury.totalSecurityCollateral),
    pendingExitCapital: BigInt(rawTreasury.pendingExitCapital),
    marketplaceEscrow: BigInt(rawTreasury.marketplaceEscrow),
    totalOutstandingObligations: BigInt(rawTreasury.totalOutstandingObligations),
    maxSingleInvestmentAllowed: BigInt(rawTreasury.maxSingleInvestmentAllowed),
    vaultBalance: BigInt(rawTreasury.vaultBalance),
  };

  const members: OnChainMember[] = (rawMembers as unknown[]).map((m: any) => ({
    wallet: m.wallet,
    displayName: m.displayName,
    level: Number(m.level) as MembershipLevel,
    joinedAt: Number(m.joinedAt),
    votingEligibleAt: Number(m.votingEligibleAt),
    isActive: Boolean(m.isActive),
    isGuardian: Boolean(m.isGuardian),
    exiting: Boolean(m.exiting),
    contributionQuota: BigInt(m.contributionQuota),
    outstandingObligation: BigInt(m.outstandingObligation),
    completedCycles: Number(m.completedCycles),
    missedContributions: Number(m.missedContributions),
    onTimeContributions: Number(m.onTimeContributions),
    consecutiveDefaults: Number(m.consecutiveDefaults),
    collateralBalance: BigInt(m.collateralBalance),
    requiredCollateral: BigInt(m.requiredCollateral),
    lockedDisputeCollateral: BigInt(m.lockedDisputeCollateral),
    reliabilityScore: Number(m.reliabilityScore),
    ruleViolations: Number(m.ruleViolations),
    experienceRating: Number(m.experienceRating),
    riskPreference: Number(m.riskPreference),
    proposalsCreated: Number(m.proposalsCreated),
    votesParticipated: Number(m.votesParticipated),
    totalContributed: BigInt(m.totalContributed),
    allocatedInvestmentCapital: BigInt(m.allocatedInvestmentCapital),
    realizedPnL: BigInt(m.realizedPnL),
  }));

  const penaltyTiers: OnChainPenaltyTier[] = (rawTiers as unknown[]).map((t: any) => ({
    minDaysPastGrace: Number(t.minDaysPastGrace),
    maxDaysPastGrace: Number(t.maxDaysPastGrace),
    penaltyBps: Number(t.penaltyBps),
  }));

  const [cycles, proposals, penalties, offers, disputes, exitSettlement] = await Promise.all([
    fetchSequential<OnChainCycleInfo>(50, async (id) => {
      const c = await contract.getCycle(id);
      if (Number(c.cycleId) === 0) return null;
      return {
        cycleId: Number(c.cycleId),
        startAt: Number(c.startAt),
        dueAt: Number(c.dueAt),
        endAt: Number(c.endAt),
        finalized: Boolean(c.finalized),
      };
    }),
    fetchSequential<OnChainProposal>(100, async (id) => {
      const p = await contract.getProposal(id);
      if (Number(p.id) === 0) return null;
      const rec = p.investment.recipient;
      const recipientApproved =
        rec && rec !== '0x0000000000000000000000000000000000000000'
          ? Boolean(await contract.isApprovedRecipient(rec))
          : false;
      return {
        id: Number(p.id),
        proposer: p.proposer,
        proposalType: Number(p.proposalType),
        title: p.title,
        createdAt: Number(p.createdAt),
        votingDeadline: Number(p.votingDeadline),
        eligibleVoterSnapshot: Number(p.eligibleVoterSnapshot),
        yesVotes: Number(p.yesVotes),
        noVotes: Number(p.noVotes),
        status: Number(p.status),
        coolingOffEnd: Number(p.coolingOffEnd),
        challengeCount: Number(p.challengeCount),
        targetAddress: p.targetAddress,
        targetAmount: BigInt(p.targetAmount),
        targetFlag: Boolean(p.targetFlag),
        referenceId: Number(p.referenceId),
        recipientApproved,
        investment: {
          projectName: p.investment.projectName,
          description: p.investment.description,
          requestedCapital: BigInt(p.investment.requestedCapital),
          recipient: p.investment.recipient,
          expectedDurationDays: Number(p.investment.expectedDurationDays),
          riskDisclosure: p.investment.riskDisclosure,
          exitConditions: p.investment.exitConditions,
          conflictOfInterest: p.investment.conflictOfInterest,
          isConcentrationException: Boolean(p.investment.isConcentrationException),
        },
      };
    }),
    fetchSequential<OnChainPenaltyRecord>(100, async (id) => {
      const p = await contract.getPenalty(id);
      if (Number(p.id) === 0) return null;
      return {
        id: Number(p.id),
        cycleId: Number(p.cycleId),
        member: p.member,
        missedAmount: BigInt(p.missedAmount),
        penaltyAmount: BigInt(p.penaltyAmount),
        penaltyBps: Number(p.penaltyBps),
        assessedAt: Number(p.assessedAt),
        disputeWindowEnd: Number(p.disputeWindowEnd),
        status: Number(p.status),
      };
    }),
    fetchSequential<OnChainMarketplaceOffer>(100, async (id) => {
      const o = await contract.getMarketplaceOffer(id);
      if (Number(o.id) === 0) return null;
      return {
        id: Number(o.id),
        offeror: o.offeror,
        beneficiary: o.beneficiary,
        amount: BigInt(o.amount),
        repaidAmount: BigInt(o.repaidAmount),
        arrangementType: Number(o.arrangementType),
        conditions: o.conditions,
        repaymentOrOwnershipTerms: o.repaymentOrOwnershipTerms,
        repaymentDeadline: Number(o.repaymentDeadline),
        accepted: Boolean(o.accepted),
        fulfilled: Boolean(o.fulfilled),
        cancelled: Boolean(o.cancelled),
      };
    }),
    fetchSequential<OnChainDispute>(100, async (id) => {
      const d = await contract.getDispute(id);
      if (Number(d.id) === 0) return null;
      return {
        id: Number(d.id),
        initiator: d.initiator,
        subjectMember: d.subjectMember,
        category: Number(d.category),
        referenceId: Number(d.referenceId),
        lockedAmount: BigInt(d.lockedAmount),
        evidenceHash: d.evidenceHash,
        reviewer: d.reviewer,
        status: Number(d.status),
        resolutionNote: d.resolutionNote,
        appealDeadline: Number(d.appealDeadline),
        appealed: Boolean(d.appealed),
        appealProposalId: Number(d.appealProposalId),
      };
    }),
    accountAddress && isAddress(accountAddress)
      ? contract.getExitSettlement(accountAddress).then((e: any) =>
          e.member === '0x0000000000000000000000000000000000000000'
            ? null
            : {
                member: e.member,
                requestedAt: Number(e.requestedAt),
                liquidEntitlement: BigInt(e.liquidEntitlement),
                collateralReturned: BigInt(e.collateralReturned),
                deductedLiabilities: BigInt(e.deductedLiabilities),
                illiquidReservedShare: BigInt(e.illiquidReservedShare),
                claimedAmount: BigInt(e.claimedAmount),
                settled: Boolean(e.settled),
              }
        )
      : Promise.resolve(null),
  ]);

  const challengesByProposal: Record<number, OnChainChallengeRecord[]> = {};
  await Promise.all(
    proposals
      .filter((p) => p.challengeCount > 0)
      .map(async (p) => {
        const list = await contract.getProposalChallenges(p.id);
        challengesByProposal[p.id] = (list as unknown[]).map((c: any) => ({
          proposalId: Number(c.proposalId),
          challenger: c.challenger,
          reason: c.reason,
          evidenceHash: c.evidenceHash,
          createdAt: Number(c.createdAt),
          resolved: Boolean(c.resolved),
          upheld: Boolean(c.upheld),
          reviewer: c.reviewer,
          resolutionNote: c.resolutionNote,
        }));
      })
  );

  // Recent event logs (bounded to last 2000 blocks to respect RPC limits)
  let recentEvents: ChainEventLog[] = [];
  try {
    const provider = getReadProvider();
    const latestBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, latestBlock - 2000);
    const logs = await provider.getLogs({
      address: vaultAddress,
      fromBlock,
      toBlock: latestBlock,
    });
    recentEvents = logs
      .slice(-20)
      .reverse()
      .map((log, idx) => {
        try {
          const parsed = VAULT_INTERFACE.parseLog(log);
          const name = parsed?.name ?? 'ContractEvent';
          return {
            id: `${log.transactionHash}-${log.index}-${idx}`,
            eventName: name,
            summary: parsed
              ? parsed.args
                  .slice(0, 3)
                  .map((a) => (typeof a === 'bigint' ? a.toString() : String(a)))
                  .join(' · ')
              : log.transactionHash,
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
          };
        } catch {
          return {
            id: `${log.transactionHash}-${idx}`,
            eventName: 'VaultEvent',
            summary: shortenAddr(log.transactionHash),
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
          };
        }
      });
  } catch {
    recentEvents = [];
  }

  return {
    groupConfig,
    treasury,
    paused: Boolean(paused),
    members,
    cycles,
    proposals,
    challengesByProposal,
    penalties,
    offers,
    disputes,
    exitSettlement,
    penaltyTiers,
    recentEvents,
  };
}
