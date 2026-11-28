import { ExperienceMode } from '../types/squadvault';

export interface TermDefinition {
  beginner: string;
  advanced: string;
  shortHelp: string;
}

export const TERMINOLOGY: Record<string, TermDefinition> = {
  treasury: {
    beginner: "Group's Shared Funds",
    advanced: 'Treasury',
    shortHelp: 'Shared AVAX contributed by members, tracked separately from security deposits.',
  },
  availableCapital: {
    beginner: 'Ready to Invest',
    advanced: 'Available Capital',
    shortHelp: 'Shared funds currently unallocated and available for approved investments.',
  },
  reservedCapital: {
    beginner: 'Held in Review',
    advanced: 'Reserved Capital',
    shortHelp: 'Funds set aside for a passed investment while the 24-hour Review Period runs.',
  },
  investedCapital: {
    beginner: 'Active Investments',
    advanced: 'Invested Capital',
    shortHelp: 'Funds currently deployed to approved investment recipients.',
  },
  collateral: {
    beginner: 'Security Deposit',
    advanced: 'Collateral',
    shortHelp: 'Refundable AVAX bond backing your commitment, kept separate from investment funds.',
  },
  coolingOff: {
    beginner: '24-Hour Review Period',
    advanced: 'Cooling-Off Vault',
    shortHelp: 'Mandatory 24-hour pause after a vote passes so members can flag concerns before funds move.',
  },
  quorum: {
    beginner: 'Minimum Participation',
    advanced: 'Quorum (ceil 60%)',
    shortHelp: 'At least 60% of eligible members (rounded up) must vote for a decision to count.',
  },
  supermajority: {
    beginner: 'Strong Agreement (2/3)',
    advanced: 'Supermajority (ceil 2/3)',
    shortHelp: 'Major decisions like investments or rule changes need at least 2/3 YES votes.',
  },
  concentrationLimit: {
    beginner: 'Single-Deal Limit (30%)',
    advanced: 'Max Concentration (30%)',
    shortHelp: 'No single investment can use more than 30% of the pool unless 75% of voters approve an exception.',
  },
  reliabilityScore: {
    beginner: 'Trust & Consistency Score',
    advanced: 'Reliability Score',
    shortHelp: 'Measures on-time payments and participation — never based on how much money you have.',
  },
  guardian: {
    beginner: 'Safety Guardian (Pause-Only)',
    advanced: 'Emergency Guardian',
    shortHelp: 'Experienced Veteran member who can help pause the app in an emergency, but cannot withdraw funds.',
  },
};

export function getTerm(key: keyof typeof TERMINOLOGY, mode: ExperienceMode): string {
  const entry = TERMINOLOGY[key];
  if (!entry) return String(key);
  return mode === 'beginner' ? entry.beginner : entry.advanced;
}
