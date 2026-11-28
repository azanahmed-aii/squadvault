import { ExperienceMode, NavRouteId } from '../types/squadvault';

export type NavSection =
  | 'Overview'
  | 'Learn & Grow'
  | 'Capital & Commitments'
  | 'Governance & Execution'
  | 'Protection & Admin';

export interface NavItem {
  id: NavRouteId;
  label: string;
  beginnerLabel?: string;
  section: NavSection;
  subtitle: string;
  beginnerSubtitle?: string;
}

export const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    beginnerLabel: 'Home Overview',
    section: 'Overview',
    subtitle: 'Club health, treasury posture, and active governance alerts',
    beginnerSubtitle: 'Your group summary, next steps, and recent activity',
  },
  {
    id: 'members',
    label: 'Members',
    section: 'Overview',
    subtitle: '4-level membership hierarchy, voting maturity, and 3-part reputation profiles',
    beginnerSubtitle: 'Group roster, member registration, and trust scores',
  },
  {
    id: 'academy',
    label: 'SquadVault Academy',
    section: 'Learn & Grow',
    subtitle: 'Interactive guides, diagrams, and quizzes for every SquadVault rule',
    beginnerSubtitle: 'Step-by-step guides to learn how group investing works',
  },
  {
    id: 'journey',
    label: 'Membership Journey',
    section: 'Learn & Grow',
    subtitle: 'Tier requirements, voting maturity, and deterministic advancement progress',
    beginnerSubtitle: 'Track your level from Probationary to Veteran Member',
  },
  {
    id: 'guardians',
    label: 'Guardian Guide',
    section: 'Learn & Grow',
    subtitle: 'Pause-only emergency oversight roles, eligibility, and appointment rules',
    beginnerSubtitle: 'Learn what Safety Guardians do and how they protect the group',
  },
  {
    id: 'treasury',
    label: 'Treasury',
    beginnerLabel: 'Shared Group Funds',
    section: 'Capital & Commitments',
    subtitle: 'Segregated capital accounting, 30% concentration limit, and on-chain ledger',
    beginnerSubtitle: 'See how your group funds are organized and protected',
  },
  {
    id: 'contributions',
    label: 'Contributions',
    beginnerLabel: 'My Contributions',
    section: 'Capital & Commitments',
    subtitle: '3-month commitment cycles, payment history, and member quotas',
    beginnerSubtitle: 'Make your regular group deposits and track deadlines',
  },
  {
    id: 'collateral',
    label: 'Collateral & Penalties',
    beginnerLabel: 'Security Deposit',
    section: 'Capital & Commitments',
    subtitle: 'Isolated security bonds, 7-day grace period, capped penalty tiers, and hardship',
    beginnerSubtitle: 'Your refundable safety deposit, grace period, and hardship help',
  },
  {
    id: 'marketplace',
    label: 'Commitment Marketplace',
    beginnerLabel: 'Help & Advances',
    section: 'Capital & Commitments',
    subtitle: 'Voluntary temporary advances, extra contributions, and quota transfers',
    beginnerSubtitle: 'Offer or accept voluntary temporary payment help within the group',
  },
  {
    id: 'governance',
    label: 'Governance',
    beginnerLabel: 'Proposals & Voting',
    section: 'Governance & Execution',
    subtitle: '1-member-1-vote proposals, ceil(60%) quorum, and ceil(2/3) supermajority',
    beginnerSubtitle: 'Create proposals and cast your equal 1-person-1-vote ballot',
  },
  {
    id: 'investments',
    label: 'Investments',
    section: 'Governance & Execution',
    subtitle: 'Two-Key Investment System: democratic approval + smart contract verification',
    beginnerSubtitle: 'Track approved group deals from vote to payout and returns',
  },
  {
    id: 'cooling-off',
    label: 'Cooling-Off Vault',
    beginnerLabel: '24-Hour Review Period',
    section: 'Governance & Execution',
    subtitle: '24-hour post-approval reserve lock and evidence-backed challenge review',
    beginnerSubtitle: 'Safety pause before funds move—flag concerns or resolve reviews',
  },
  {
    id: 'security',
    label: 'Security Center',
    beginnerLabel: 'Safety & Pause Controls',
    section: 'Protection & Admin',
    subtitle: 'Multi-guardian pause controls, founder safeguards, and inactivity protection',
    beginnerSubtitle: 'Emergency pause status, guardian safeguards, and inactivity checks',
  },
  {
    id: 'disputes',
    label: 'Disputes',
    beginnerLabel: 'Disputes & Appeals',
    section: 'Protection & Admin',
    subtitle: 'Evidence-based dispute resolution, conflict-free review, and appeals',
    beginnerSubtitle: 'Challenge unfair penalties or decisions with conflict-free review',
  },
  {
    id: 'exit',
    label: 'Member Exit',
    beginnerLabel: 'Leave Group & Settle',
    section: 'Protection & Admin',
    subtitle: 'Deterministic economic entitlement settlement and collateral return',
    beginnerSubtitle: 'Leave the group fairly and claim your funds and security deposit',
  },
  {
    id: 'settings',
    label: 'Settings',
    section: 'Protection & Admin',
    subtitle: 'Configurable thresholds, network parameters, and deployment status',
    beginnerSubtitle: 'App preferences, group rules summary, and Fuji testnet connection',
  },
];

export function getNavDisplay(item: NavItem, mode: ExperienceMode) {
  return {
    label: mode === 'beginner' && item.beginnerLabel ? item.beginnerLabel : item.label,
    subtitle: mode === 'beginner' && item.beginnerSubtitle ? item.beginnerSubtitle : item.subtitle,
  };
}
