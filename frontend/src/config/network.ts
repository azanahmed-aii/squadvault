import { AdvancementRequirement, MembershipLevel } from '../types/squadvault';
import { DEPLOYMENT_INFO } from './deployments';

export const AVALANCHE_FUJI = {
  chainId: 43113,
  chainIdHex: '0xa869',
  chainName: 'Avalanche Fuji C-Chain',
  rpcUrl: import.meta.env.VITE_FUJI_RPC_URL || 'https://avalanche-fuji-c-chain-rpc.publicnode.com',
  explorerUrl: 'https://testnet.snowtrace.io',
  nativeCurrency: {
    name: 'Avalanche',
    symbol: 'AVAX',
    decimals: 18,
  },
} as const;

const envAddress = (import.meta.env.VITE_GROUP_VAULT_ADDRESS || '').trim();
const artifactAddress = DEPLOYMENT_INFO.isDeployed ? DEPLOYMENT_INFO.addresses.groupVault : '';
const resolvedAddress = envAddress || artifactAddress;

/**
 * Resolves GroupVault address from VITE_GROUP_VAULT_ADDRESS or exported deployments.ts.
 */
export const CONTRACT_CONFIG = {
  groupVaultAddress: resolvedAddress,
  isDeployed: Boolean(resolvedAddress),
} as const;

export const DEFAULT_GOVERNANCE_RULES = {
  cycleDurationDays: 90,
  gracePeriodDays: 7,
  votingMaturityDays: 7,
  quorumPercent: 60,
  routineMajorityPercent: 50,
  investmentSupermajorityNumerator: 2,
  investmentSupermajorityDenominator: 3,
  exceptionMajorityPercent: 75,
  maxConcentrationPercent: 30,
  coolingOffHours: 24,
  maxChallengesPerProposal: 2,
  maxPenaltyPercent: 15,
  inactivityThresholdDays: 60,
  reactivationWindowDays: 14,
} as const;

export const DEFAULT_ADVANCEMENT_REQUIREMENTS: AdvancementRequirement[] = [
  {
    targetLevel: MembershipLevel.Probationary,
    label: 'Probationary Member',
    minDays: 0,
    minCompletedCycles: 0,
    minReliabilityScore: 50,
    privileges: [
      'View group treasury, proposals, and ledger',
      'Deposit contributions and security collateral',
    ],
    restrictions: [
      '7-day voting maturity period applies',
      'Cannot vote on active investment execution',
      'Restricted investment privileges',
    ],
  },
  {
    targetLevel: MembershipLevel.Active,
    label: 'Active Member',
    minDays: 14,
    minCompletedCycles: 1,
    minReliabilityScore: 65,
    privileges: [
      'Submit and participate in investment proposals',
      '1-member-1-vote on eligible governance decisions',
      'Fulfil and manage commitment marketplace offers',
    ],
    restrictions: ['Cannot serve as independent dispute reviewer'],
  },
  {
    targetLevel: MembershipLevel.Established,
    label: 'Established Member',
    minDays: 90,
    minCompletedCycles: 2,
    minReliabilityScore: 80,
    privileges: [
      'Qualify for higher commitment limits',
      'Serve as conflict-free independent dispute reviewer',
      'Assist with formal investment & challenge reviews',
    ],
    restrictions: ['Still holds strictly 1 vote in governance'],
  },
  {
    targetLevel: MembershipLevel.Veteran,
    label: 'Veteran Member',
    minDays: 180,
    minCompletedCycles: 4,
    minReliabilityScore: 90,
    privileges: [
      'Eligible for Emergency Guardian appointment (pause-only)',
      'Mentor newly onboarded probationary members',
      'Participate in governance & dissolution oversight',
    ],
    restrictions: ['Strictly 1 vote; zero unilateral fund access'],
  },
];
