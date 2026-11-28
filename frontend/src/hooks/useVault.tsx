import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isAddress, parseEther } from 'ethers';
import { CONTRACT_CONFIG } from '../config/network';
import {
  getReadContract,
  getWriteContract,
  hydrateVaultState,
  parseVaultError,
  VaultHydrationData,
} from '../services/blockchain/groupVault';
import { OnChainCycleInfo, OnChainMember } from '../types/squadvault';
import { useWallet } from './useWallet';

const STORAGE_KEY_VAULT_ADDR = 'squadvault_custom_vault_address';
const REFRESH_DEBOUNCE_MS = 500;

export interface CreateProposalInput {
  proposalType: number;
  title: string;
  votingDurationSeconds: number;
  targetAddress?: string;
  targetAmountAvax?: string;
  targetFlag?: boolean;
  referenceId?: number;
  ruleAction?: {
    param: number;
    uintValue: string;
    addrValue: string;
    boolValue: boolean;
  };
  investment?: {
    projectName: string;
    description: string;
    requestedCapitalAvax: string;
    recipient: string;
    expectedDurationDays: number;
    riskDisclosure: string;
    exitConditions: string;
    conflictOfInterest: string;
    isConcentrationException: boolean;
  };
}

interface VaultContextValue extends VaultHydrationData {
  vaultAddress: string;
  isDeployed: boolean;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  currentMember: OnChainMember | null;
  currentCycle: OnChainCycleInfo | null;
  setCustomVaultAddress: (addr: string) => void;
  refreshVault: () => Promise<void>;
  actions: {
    registerMember: (
      wallet: string,
      displayName: string,
      quotaAvax: string,
      requiredCollateralAvax: string,
      riskPreference: number
    ) => Promise<void>;
    closeInitialSetup: () => Promise<void>;
    updateRiskPreference: (riskPreference: number) => Promise<void>;
    checkAndAdvanceMember: (memberAddr: string) => Promise<void>;
    depositContribution: (amountAvax: string) => Promise<void>;
    depositCollateral: (amountAvax: string) => Promise<void>;
    withdrawExcessCollateral: (amountAvax: string) => Promise<void>;
    advanceCycle: () => Promise<void>;
    requestHardship: (cycleId: number, reason: string) => Promise<void>;
    assessPenalty: (memberAddr: string, cycleId: number) => Promise<void>;
    finalizePenalty: (penaltyId: number) => Promise<void>;
    createProposal: (input: CreateProposalInput) => Promise<void>;
    castVote: (proposalId: number, support: boolean) => Promise<void>;
    finalizeProposal: (proposalId: number) => Promise<void>;
    challengeInvestment: (
      proposalId: number,
      reason: string,
      evidenceHash: string
    ) => Promise<void>;
    resolveChallenge: (
      proposalId: number,
      uphold: boolean,
      resolutionNote: string
    ) => Promise<void>;
    executeInvestment: (proposalId: number) => Promise<void>;
    recordInvestmentReturn: (
      proposalId: number,
      principalAvax: string,
      totalReturnAvax: string
    ) => Promise<void>;
    createMarketplaceOffer: (
      beneficiary: string,
      arrangementType: number,
      amountAvax: string,
      conditions: string,
      terms: string,
      repaymentDeadlineUnix: number
    ) => Promise<void>;
    acceptMarketplaceOffer: (offerId: number) => Promise<void>;
    repayMarketplaceAdvance: (offerId: number, amountAvax: string) => Promise<void>;
    cancelMarketplaceOffer: (offerId: number) => Promise<void>;
    openDispute: (
      category: number,
      subjectMember: string,
      referenceId: number,
      evidenceHash: string
    ) => Promise<void>;
    resolveDispute: (disputeId: number, uphold: boolean, resolutionNote: string) => Promise<void>;
    appealDispute: (disputeId: number, evidenceHash: string) => Promise<void>;
    approveGuardianPause: (targetPaused: boolean) => Promise<void>;
    requestExit: () => Promise<void>;
    claimExitSettlement: () => Promise<void>;
    claimIlliquidExitShare: (memberAddr: string) => Promise<void>;
    startReactivationWindow: () => Promise<void>;
    reactivateGroup: () => Promise<void>;
    triggerInactivityDissolution: () => Promise<void>;
    claimDissolutionShare: () => Promise<void>;
  };
}

const EMPTY_HYDRATION: VaultHydrationData = {
  groupConfig: {
    groupName: 'SquadVault',
    founder: '',
    createdAt: 0,
    lastActivityAt: 0,
    cycleDuration: 90 * 86400,
    contributionWindow: 30 * 86400,
    gracePeriod: 7 * 86400,
    votingMaturityPeriod: 7 * 86400,
    coolingOffDuration: 24 * 3600,
    inactivityThreshold: 60 * 86400,
    reactivationWindow: 14 * 86400,
    quorumBps: 6000,
    exceptionMajorityBps: 7500,
    maxConcentrationBps: 3000,
    maxPenaltyBps: 1500,
    maxChallengesPerProposal: 2,
    guardianThreshold: 2,
    dissolved: false,
    reactivationDeadline: 0,
  },
  treasury: {
    availableCapital: 0n,
    reservedCapital: 0n,
    investedCapital: 0n,
    totalSecurityCollateral: 0n,
    pendingExitCapital: 0n,
    marketplaceEscrow: 0n,
    totalOutstandingObligations: 0n,
    maxSingleInvestmentAllowed: 0n,
    vaultBalance: 0n,
  },
  paused: false,
  members: [],
  cycles: [],
  proposals: [],
  challengesByProposal: {},
  penalties: [],
  offers: [],
  disputes: [],
  exitSettlement: null,
  penaltyTiers: [],
  recentEvents: [],
};

const VaultContext = createContext<VaultContextValue | null>(null);

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const { address, chainId, pushNotification, updateNotification, refreshWallet } = useWallet();
  const [customAddress, setCustomAddressState] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return (window.localStorage.getItem(STORAGE_KEY_VAULT_ADDR) || '').trim();
  });
  const [data, setData] = useState<VaultHydrationData>(EMPTY_HYDRATION);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const vaultAddress = customAddress || CONTRACT_CONFIG.groupVaultAddress;
  const isDeployed = Boolean(vaultAddress && isAddress(vaultAddress));

  const setCustomVaultAddress = useCallback(
    (addr: string) => {
      const clean = addr.trim();
      setCustomAddressState(clean);
      if (typeof window !== 'undefined') {
        if (clean) {
          window.localStorage.setItem(STORAGE_KEY_VAULT_ADDR, clean);
        } else {
          window.localStorage.removeItem(STORAGE_KEY_VAULT_ADDR);
        }
      }
    },
    []
  );

  const refreshVault = useCallback(async () => {
    if (!isDeployed) {
      setData(EMPTY_HYDRATION);
      setError(null);
      return;
    }
    setIsLoading(true);
    try {
      const next = await hydrateVaultState(vaultAddress, address);
      setData(next);
      setError(null);
    } catch (err: unknown) {
      setError(parseVaultError(err));
    } finally {
      setIsLoading(false);
    }
  }, [isDeployed, vaultAddress, address]);

  useEffect(() => {
    void refreshVault();
  }, [refreshVault, chainId]);

  useEffect(() => {
    if (!isDeployed) return;
    let contract: ReturnType<typeof getReadContract> | null = null;
    try {
      contract = getReadContract(vaultAddress);
      const onAnyEvent = () => {
        if (debounceTimerRef.current !== null) {
          clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = setTimeout(() => {
          debounceTimerRef.current = null;
          void refreshVault();
        }, REFRESH_DEBOUNCE_MS);
      };
      const eventNames = [
        'MemberRegistered',
        'MemberAdvanced',
        'ContributionRecorded',
        'CollateralDeposited',
        'CollateralWithdrawn',
        'ProposalCreated',
        'VoteCast',
        'CapitalReserved',
        'InvestmentChallenged',
        'ChallengeResolved',
        'InvestmentExecuted',
        'InvestmentReturnRecorded',
        'PenaltyAssessed',
        'PenaltyFinalized',
        'MarketplaceOfferCreated',
        'MarketplaceOfferAccepted',
        'MarketplaceOfferFulfilled',
        'DisputeOpened',
        'DisputeResolved',
        'GuardianPauseApproved',
        'ExitRequested',
        'ExitSettled',
        'GroupDissolved',
      ];
      for (const name of eventNames) {
        void contract.on(name, onAnyEvent);
      }
      return () => {
        void contract?.removeAllListeners();
        if (debounceTimerRef.current !== null) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
      };
    } catch {
      return;
    }
  }, [isDeployed, vaultAddress, refreshVault]);

  const runTx = useCallback(
    async (
      label: string,
      fn: (contract: Awaited<ReturnType<typeof getWriteContract>>) => Promise<{ hash: string; wait: () => Promise<unknown> }>
    ) => {
      if (!isDeployed) {
        throw new Error('GroupVault contract is not deployed or configured.');
      }
      setIsSubmitting(true);
      const toastId = pushNotification(`${label} Pending`, 'Confirm transaction in your wallet...', 'pending');
      try {
        const contract = await getWriteContract(vaultAddress);
        const tx = await fn(contract);
        updateNotification(toastId, {
          message: 'Transaction submitted to network. Waiting for confirmation...',
          txHash: tx.hash,
        });
        await tx.wait();
        updateNotification(toastId, {
          title: `${label} Confirmed`,
          message: 'On-chain state updated successfully.',
          status: 'confirmed',
          txHash: tx.hash,
        });
        await Promise.all([refreshVault(), refreshWallet()]);
      } catch (err: unknown) {
        const msg = parseVaultError(err);
        updateNotification(toastId, {
          title: `${label} Failed`,
          message: msg,
          status: 'error',
        });
        throw new Error(msg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [isDeployed, vaultAddress, pushNotification, updateNotification, refreshVault, refreshWallet]
  );

  const currentMember = useMemo(() => {
    if (!address) return null;
    const target = address.toLowerCase();
    return data.members.find((m) => m.wallet.toLowerCase() === target) ?? null;
  }, [data.members, address]);

  const currentCycle = useMemo(() => {
    if (data.cycles.length === 0) return null;
    return data.cycles[data.cycles.length - 1];
  }, [data.cycles]);

  const actions = useMemo<VaultContextValue['actions']>(
    () => ({
      registerMember: (wallet, displayName, quotaAvax, requiredCollateralAvax, riskPreference) =>
        runTx('Register Member', (c) =>
          c.registerMember(
            wallet,
            displayName,
            parseEther(quotaAvax || '0'),
            parseEther(requiredCollateralAvax || '0'),
            riskPreference
          )
        ),
      closeInitialSetup: () => runTx('Close Setup', (c) => c.closeInitialSetup()),
      updateRiskPreference: (riskPreference) =>
        runTx('Update Risk Preference', (c) => c.updateRiskPreference(riskPreference)),
      checkAndAdvanceMember: (memberAddr) =>
        runTx('Advance Member Tier', (c) => c.checkAndAdvanceMember(memberAddr)),
      depositContribution: (amountAvax) =>
        runTx('Deposit Contribution', (c) =>
          c.depositContribution({ value: parseEther(amountAvax) })
        ),
      depositCollateral: (amountAvax) =>
        runTx('Deposit Collateral', (c) => c.depositCollateral({ value: parseEther(amountAvax) })),
      withdrawExcessCollateral: (amountAvax) =>
        runTx('Withdraw Excess Collateral', (c) =>
          c.withdrawExcessCollateral(parseEther(amountAvax))
        ),
      advanceCycle: () => runTx('Advance Cycle', (c) => c.advanceCycle()),
      requestHardship: (cycleId, reason) =>
        runTx('Request Hardship', (c) => c.requestHardship(cycleId, reason)),
      assessPenalty: (memberAddr, cycleId) =>
        runTx('Assess Penalty', (c) => c.assessPenalty(memberAddr, cycleId)),
      finalizePenalty: (penaltyId) =>
        runTx('Finalize Penalty', (c) => c.finalizePenalty(penaltyId)),
      createProposal: (input) =>
        runTx('Create Proposal', (c) =>
          c.createProposal(
            input.proposalType,
            input.title,
            input.votingDurationSeconds,
            input.targetAddress || ZERO_ADDRESS,
            input.targetAmountAvax ? parseEther(input.targetAmountAvax) : 0n,
            Boolean(input.targetFlag),
            input.referenceId ?? 0,
            input.ruleAction
              ? {
                  param: input.ruleAction.param,
                  uintValue: BigInt(input.ruleAction.uintValue || '0'),
                  addrValue: input.ruleAction.addrValue || ZERO_ADDRESS,
                  boolValue: input.ruleAction.boolValue,
                }
              : { param: 0, uintValue: 0n, addrValue: ZERO_ADDRESS, boolValue: false },
            input.investment
              ? {
                  projectName: input.investment.projectName,
                  description: input.investment.description,
                  requestedCapital: parseEther(input.investment.requestedCapitalAvax || '0'),
                  recipient: input.investment.recipient || ZERO_ADDRESS,
                  expectedDurationDays: input.investment.expectedDurationDays,
                  riskDisclosure: input.investment.riskDisclosure,
                  exitConditions: input.investment.exitConditions,
                  conflictOfInterest: input.investment.conflictOfInterest,
                  isConcentrationException: input.investment.isConcentrationException,
                }
              : {
                  projectName: '',
                  description: '',
                  requestedCapital: 0n,
                  recipient: ZERO_ADDRESS,
                  expectedDurationDays: 0,
                  riskDisclosure: '',
                  exitConditions: '',
                  conflictOfInterest: '',
                  isConcentrationException: false,
                }
          )
        ),
      castVote: (proposalId, support) =>
        runTx(support ? 'Vote YES' : 'Vote NO', (c) => c.castVote(proposalId, support)),
      finalizeProposal: (proposalId) =>
        runTx('Finalize Proposal', (c) => c.finalizeProposal(proposalId)),
      challengeInvestment: (proposalId, reason, evidenceHash) =>
        runTx('Challenge Investment', (c) =>
          c.challengeInvestment(proposalId, reason, evidenceHash)
        ),
      resolveChallenge: (proposalId, uphold, resolutionNote) =>
        runTx('Resolve Challenge', (c) =>
          c.resolveChallenge(proposalId, uphold, resolutionNote)
        ),
      executeInvestment: (proposalId) =>
        runTx('Execute Investment', (c) => c.executeInvestment(proposalId)),
      recordInvestmentReturn: (proposalId, principalAvax, totalReturnAvax) =>
        runTx('Record Investment Return', (c) =>
          c.recordInvestmentReturn(proposalId, parseEther(principalAvax), {
            value: parseEther(totalReturnAvax),
          })
        ),
      createMarketplaceOffer: (
        beneficiary,
        arrangementType,
        amountAvax,
        conditions,
        terms,
        repaymentDeadlineUnix
      ) =>
        runTx('Publish Marketplace Offer', (c) => {
          const amt = parseEther(amountAvax);
          const needsEscrow = arrangementType === 0 || arrangementType === 1;
          return c.createMarketplaceOffer(
            beneficiary || ZERO_ADDRESS,
            arrangementType,
            amt,
            conditions,
            terms,
            repaymentDeadlineUnix,
            needsEscrow ? { value: amt } : {}
          );
        }),
      acceptMarketplaceOffer: (offerId) =>
        runTx('Accept Marketplace Offer', (c) => c.acceptMarketplaceOffer(offerId)),
      repayMarketplaceAdvance: (offerId, amountAvax) =>
        runTx('Repay Marketplace Advance', (c) =>
          c.repayMarketplaceAdvance(offerId, { value: parseEther(amountAvax) })
        ),
      cancelMarketplaceOffer: (offerId) =>
        runTx('Cancel Marketplace Offer', (c) => c.cancelMarketplaceOffer(offerId)),
      openDispute: (category, subjectMember, referenceId, evidenceHash) =>
        runTx('Open Dispute', (c) =>
          c.openDispute(category, subjectMember, referenceId, evidenceHash)
        ),
      resolveDispute: (disputeId, uphold, resolutionNote) =>
        runTx('Resolve Dispute', (c) => c.resolveDispute(disputeId, uphold, resolutionNote)),
      appealDispute: (disputeId, evidenceHash) =>
        runTx('Appeal Dispute', (c) => c.appealDispute(disputeId, evidenceHash)),
      approveGuardianPause: (targetPaused) =>
        runTx(targetPaused ? 'Approve Emergency Pause' : 'Approve Unpause', (c) =>
          c.approveGuardianPause(targetPaused)
        ),
      requestExit: () => runTx('Request Member Exit', (c) => c.requestExit()),
      claimExitSettlement: () => runTx('Claim Exit Settlement', (c) => c.claimExitSettlement()),
      claimIlliquidExitShare: (memberAddr) =>
        runTx('Claim Illiquid Exit Share', (c) => c.claimIlliquidExitShare(memberAddr)),
      startReactivationWindow: () =>
        runTx('Start Reactivation Window', (c) => c.startReactivationWindow()),
      reactivateGroup: () => runTx('Reactivate Group', (c) => c.reactivateGroup()),
      triggerInactivityDissolution: () =>
        runTx('Trigger Inactivity Dissolution', (c) => c.triggerInactivityDissolution()),
      claimDissolutionShare: () =>
        runTx('Claim Dissolution Share', (c) => c.claimDissolutionShare()),
    }),
    [runTx]
  );

  const value: VaultContextValue = {
    ...data,
    vaultAddress,
    isDeployed,
    isLoading,
    isSubmitting,
    error,
    currentMember,
    currentCycle,
    setCustomVaultAddress,
    refreshVault,
    actions,
  };

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault() {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return ctx;
}
