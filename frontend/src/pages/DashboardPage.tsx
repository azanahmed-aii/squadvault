import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Landmark,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Vote,
} from 'lucide-react';
import { AVALANCHE_FUJI, DEFAULT_ADVANCEMENT_REQUIREMENTS, DEFAULT_GOVERNANCE_RULES } from '../config/network';
import { getTerm } from '../config/terminology';
import { useExperienceMode } from '../hooks/useExperienceMode';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import {
  PROPOSAL_STATUS_LABELS,
  PROPOSAL_TYPE_LABELS,
  formatAvax,
  shortenAddr,
} from '../services/blockchain/groupVault';
import { MEMBERSHIP_LEVEL_LABELS, MembershipLevel, NavRouteId } from '../types/squadvault';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatTile } from '../components/ui/StatTile';

interface DashboardPageProps {
  onNavigate: (route: NavRouteId) => void;
}

interface NextStepItem {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  tone: 'blue' | 'amber' | 'emerald';
}

const PROTECTION_SYSTEMS = [
  {
    problem: 'Problem A · What if the majority is wrong?',
    safeguards: [
      '30% max investment concentration limit per proposal',
      'Mandatory risk & conflict-of-interest disclosures',
      'Two-Key Investment System (Vote + Contract Checks)',
      '24-hour Review Period with evidence challenges',
    ],
    route: 'investments' as NavRouteId,
  },
  {
    problem: 'Problem B · What if a member cannot pay?',
    safeguards: [
      '7-day automatic payment grace period',
      'Hardship consideration & governance quota adjustment',
      'Peer-to-peer Commitment Marketplace',
      'Capped reputation-weighted penalty tiers',
    ],
    route: 'marketplace' as NavRouteId,
  },
  {
    problem: 'Problem C · What if the founder becomes dishonest?',
    safeguards: [
      'Founder holds strictly 1 vote — never extra weight',
      'Zero unilateral withdrawal or admin sweep functions',
      'Multi-guardian pause-only Emergency Center',
      'Supermajority founder replacement procedure',
    ],
    route: 'security' as NavRouteId,
  },
  {
    problem: 'Problem D · What if the group becomes inactive?',
    safeguards: [
      `${DEFAULT_GOVERNANCE_RULES.inactivityThresholdDays}-day inactivity tracking & alerts`,
      `${DEFAULT_GOVERNANCE_RULES.reactivationWindowDays}-day member reactivation window`,
      'Defined orderly dissolution procedure',
      'Fair pro-rata distribution & eligible collateral return',
    ],
    route: 'exit' as NavRouteId,
  },
];

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { mode, isBeginner } = useExperienceMode();
  const { address, isOnFuji, balanceAvax, connect, switchToFuji } = useWallet();
  const {
    isDeployed,
    isLoading,
    groupConfig,
    treasury,
    members,
    proposals,
    currentCycle,
    currentMember,
    recentEvents,
    refreshVault,
  } = useVault();

  const activeProposals = proposals.filter((p) => p.status === 0);
  const reviewProposals = proposals.filter((p) => p.status === 2 || p.status === 3);
  const now = Math.floor(Date.now() / 1000);

  // Build state-driven "Your Next Steps" (never fabricated)
  const nextSteps: NextStepItem[] = [];
  if (!address) {
    nextSteps.push({
      id: 'connect-wallet',
      title: 'Connect your wallet',
      description: 'Link MetaMask or Core Wallet to view your personal membership and vote.',
      actionLabel: 'Connect Wallet',
      onAction: () => void connect(),
      tone: 'blue',
    });
  } else if (!isOnFuji) {
    nextSteps.push({
      id: 'switch-fuji',
      title: 'Switch to Avalanche Fuji Testnet',
      description: 'Your wallet is on another network. Switch to Chain ID 43113 to interact.',
      actionLabel: 'Switch to Fuji',
      onAction: () => void switchToFuji(),
      tone: 'amber',
    });
  } else if (isDeployed && !currentMember) {
    nextSteps.push({
      id: 'register',
      title: 'Complete your member registration',
      description:
        'Your wallet is not registered yet. Ask the Founder (or pass a Routine proposal) and register on Members.',
      actionLabel: 'Go to Members',
      onAction: () => onNavigate('members'),
      tone: 'blue',
    });
  }

  if (isDeployed && currentMember) {
    if (currentMember.outstandingObligation > 0n) {
      nextSteps.push({
        id: 'pay-contribution',
        title: 'Make your cycle contribution',
        description: `You have ${formatAvax(currentMember.outstandingObligation, 3)} AVAX due for Cycle #${currentCycle?.cycleId ?? 1}.`,
        actionLabel: 'Deposit Contribution',
        onAction: () => onNavigate('contributions'),
        tone: 'amber',
      });
    }
    if (currentMember.collateralBalance < currentMember.requiredCollateral) {
      nextSteps.push({
        id: 'top-up-deposit',
        title: 'Check your security deposit',
        description: `Your deposit (${formatAvax(currentMember.collateralBalance, 3)} AVAX) is below required (${formatAvax(currentMember.requiredCollateral, 3)} AVAX).`,
        actionLabel: 'Open Security Deposit',
        onAction: () => onNavigate('collateral'),
        tone: 'amber',
      });
    }
    if (activeProposals.length > 0) {
      nextSteps.push({
        id: 'vote-proposals',
        title: `Review ${activeProposals.length} pending proposal${activeProposals.length > 1 ? 's' : ''}`,
        description: 'Cast your equal 1-member-1-vote ballot before the deadline.',
        actionLabel: 'Review & Vote',
        onAction: () => onNavigate('governance'),
        tone: 'blue',
      });
    }
  }

  if (nextSteps.length < 3) {
    nextSteps.push({
      id: 'read-academy',
      title: 'Explore SquadVault Academy',
      description: 'Learn how 1P1V voting, security deposits, and the 24h Review Period protect you.',
      actionLabel: 'Open Academy',
      onAction: () => onNavigate('academy'),
      tone: 'emerald',
    });
  }

  // Next tier progress for connected member
  const nextTier =
    currentMember && currentMember.level < MembershipLevel.Veteran
      ? DEFAULT_ADVANCEMENT_REQUIREMENTS.find(
          (r) => r.targetLevel === ((currentMember.level + 1) as MembershipLevel)
        ) ?? null
      : null;

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="Dashboard Overview" />

      {/* Personalized Welcome Banner */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-400" />
              <h2 className="text-base font-semibold text-slate-50">
                {currentMember
                  ? `Welcome back, ${currentMember.displayName}`
                  : `Welcome to ${groupConfig.groupName || 'SquadVault'}`}
              </h2>
              {currentMember && (
                <Badge tone="blue">{MEMBERSHIP_LEVEL_LABELS[currentMember.level]}</Badge>
              )}
              {currentMember?.isGuardian && <Badge tone="emerald">Safety Guardian</Badge>}
            </div>
            <p className="text-xs text-slate-400">
              {isBeginner
                ? 'A shared investment club on Avalanche Fuji Testnet where every member gets 1 equal vote and funds are protected by smart-contract rules.'
                : `Avalanche Fuji Testnet (43113) · ${members.length} registered members · ${activeProposals.length} active proposals.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isDeployed && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void refreshVault()}
                disabled={isLoading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                Sync
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onNavigate('academy')}
              icon={<BookOpen className="h-3.5 w-3.5" />}
            >
              Academy
            </Button>
            <Button
              size="sm"
              onClick={() => onNavigate('journey')}
              icon={<Award className="h-3.5 w-3.5" />}
            >
              Membership Journey
            </Button>
          </div>
        </div>

        {/* Personal Snapshot Strip (when registered) */}
        {currentMember && (
          <div className="mt-4 grid gap-3 border-t border-vault-border pt-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg border border-vault-border bg-vault-950/60 p-3">
              <div className="text-slate-400">{getTerm('reliabilityScore', mode)}</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-mono text-base font-semibold text-emerald-300">
                  {currentMember.reliabilityScore} / 100
                </span>
                <span className="text-[11px] text-slate-400">
                  {currentMember.completedCycles} cycles done
                </span>
              </div>
              {nextTier && (
                <div className="mt-2">
                  <ProgressBar
                    value={Math.min(currentMember.reliabilityScore, nextTier.minReliabilityScore)}
                    max={nextTier.minReliabilityScore}
                    label={`Next (${nextTier.label})`}
                    valueLabel={`${nextTier.minReliabilityScore} req`}
                    tone="emerald"
                  />
                </div>
              )}
            </div>

            <div className="rounded-lg border border-vault-border bg-vault-950/60 p-3">
              <div className="text-slate-400">Contribution Status</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-100">
                {currentMember.outstandingObligation === 0n
                  ? 'Up to Date'
                  : `${formatAvax(currentMember.outstandingObligation, 3)} AVAX due`}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Total paid: {formatAvax(currentMember.totalContributed, 3)} AVAX
              </div>
            </div>

            <div className="rounded-lg border border-vault-border bg-vault-950/60 p-3">
              <div className="text-slate-400">{getTerm('collateral', mode)}</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-100">
                {formatAvax(currentMember.collateralBalance, 3)} AVAX
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Required: {formatAvax(currentMember.requiredCollateral, 3)} AVAX
              </div>
            </div>

            <div className="rounded-lg border border-vault-border bg-vault-950/60 p-3">
              <div className="text-slate-400">Upcoming Deadline</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-semibold text-blue-300">
                <Calendar className="h-3.5 w-3.5" />
                {currentCycle && currentCycle.dueAt > 0
                  ? new Date(currentCycle.dueAt * 1000).toLocaleDateString()
                  : 'No active due date'}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {now >= currentMember.votingEligibleAt
                  ? 'Voting maturity met'
                  : 'In 7-day voting maturity'}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={getTerm('availableCapital', mode)}
          value={isDeployed ? `${formatAvax(treasury.availableCapital, 2)} AVAX` : 'Awaiting Contract'}
          sublabel="Kept separate from security deposits"
          icon={<Landmark className="h-5 w-5" />}
          accent="blue"
        />
        <StatTile
          label={getTerm('reservedCapital', mode)}
          value={isDeployed ? `${formatAvax(treasury.reservedCapital, 2)} AVAX` : 'Awaiting Contract'}
          sublabel={`${Math.round(groupConfig.coolingOffDuration / 3600)}h review lock · ${reviewProposals.length} in review`}
          icon={<Clock className="h-5 w-5" />}
          accent="violet"
        />
        <StatTile
          label={getTerm('collateral', mode)}
          value={
            isDeployed
              ? `${formatAvax(treasury.totalSecurityCollateral, 2)} AVAX`
              : 'Awaiting Contract'
          }
          sublabel={`${Math.round(groupConfig.gracePeriod / 86400)}-day grace · refundable bond pool`}
          icon={<Lock className="h-5 w-5" />}
          accent="emerald"
        />
        <StatTile
          label="Connected Wallet"
          value={address ? `${balanceAvax ?? '0.0000'} AVAX` : 'Not Connected'}
          sublabel={
            currentMember
              ? `${currentMember.displayName} · ${MEMBERSHIP_LEVEL_LABELS[currentMember.level]}`
              : address
                ? isOnFuji
                  ? 'Avalanche Fuji Testnet active'
                  : 'Switch network to Fuji (43113)'
                : 'Connect MetaMask or Core Wallet'
          }
          icon={<Users className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* Your Next Steps */}
      <Card>
        <CardHeader
          title="Your Next Steps"
          subtitle="Recommended actions based on your live wallet and membership status"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
        />
        <div className="grid gap-3 p-5 md:grid-cols-3">
          {nextSteps.map((step) => (
            <div
              key={step.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-vault-border bg-vault-950/70 p-4 text-xs"
            >
              <div className="space-y-1">
                <div className="font-semibold text-slate-100">{step.title}</div>
                <p className="leading-relaxed text-slate-400">{step.description}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={step.onAction}>
                {step.actionLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Main Split: Governance & Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={
              isDeployed
                ? `${groupConfig.groupName} · Active Decisions`
                : 'Group Voting & Safety Guardrails'
            }
            subtitle={`${members.length} registered members · ${activeProposals.length} open votes`}
            icon={<Vote className="h-4 w-4" />}
            action={
              <Button size="sm" variant="secondary" onClick={() => onNavigate('governance')}>
                Open Proposals & Voting
              </Button>
            }
          />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <div className="rounded-lg border border-vault-border bg-vault-950/70 p-4">
              <div className="text-xs text-slate-400">{getTerm('quorum', mode)}</div>
              <div className="mt-1 font-mono text-xl font-semibold text-blue-300">
                {Math.round(groupConfig.quorumBps / 100)}% Min
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Rounded up from eligible voters when the proposal starts.
              </p>
            </div>
            <div className="rounded-lg border border-vault-border bg-vault-950/70 p-4">
              <div className="text-xs text-slate-400">{getTerm('supermajority', mode)}</div>
              <div className="mt-1 font-mono text-xl font-semibold text-violet-300">
                2/3 YES
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Required for investments and rule changes; ties always fail.
              </p>
            </div>
            <div className="rounded-lg border border-vault-border bg-vault-950/70 p-4">
              <div className="text-xs text-slate-400">{getTerm('concentrationLimit', mode)}</div>
              <div className="mt-1 font-mono text-xl font-semibold text-emerald-300">
                {Math.round(groupConfig.maxConcentrationBps / 100)}% Max
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {isDeployed
                  ? `Current limit: ${formatAvax(treasury.maxSingleInvestmentAllowed, 2)} AVAX`
                  : 'Prevents putting too much of the pool in one deal.'}
              </p>
            </div>
          </div>

          <div className="border-t border-vault-border p-5">
            {isDeployed && proposals.length > 0 ? (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">
                  Recent Governance & Investment Proposals
                </div>
                {proposals
                  .slice(-4)
                  .reverse()
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-vault-border bg-vault-950/60 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-mono text-slate-400">#{p.id}</span>{' '}
                        <span className="font-medium text-slate-100">{p.title}</span>
                        <span className="ml-2 text-slate-400">
                          ({PROPOSAL_TYPE_LABELS[p.proposalType]})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-300">
                          {p.yesVotes}Y / {p.noVotes}N
                        </span>
                        <Badge
                          tone={
                            p.status === 5
                              ? 'emerald'
                              : p.status === 1 || p.status === 6
                                ? 'rose'
                                : 'blue'
                          }
                        >
                          {PROPOSAL_STATUS_LABELS[p.status]}
                        </Badge>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <EmptyState
                icon={<Landmark className="h-5 w-5 text-violet-400" />}
                title={isDeployed ? 'No Proposals Submitted Yet' : 'Ready for GroupVault Contract'}
                description={
                  isDeployed
                    ? 'Your group vault is live on Fuji Testnet. Register members, make a contribution, or create your first proposal.'
                    : 'Connect a deployed GroupVault address in Settings to stream live proposals and balances.'
                }
                action={
                  <Button
                    variant="secondary"
                    onClick={() => onNavigate(isDeployed ? 'governance' : 'settings')}
                  >
                    {isDeployed ? 'Create First Proposal' : 'Open Settings'}
                  </Button>
                }
              />
            )}
          </div>
        </Card>

        {/* Recent Chain Events */}
        <Card>
          <CardHeader
            title="Recent Activity"
            subtitle={
              isDeployed && recentEvents.length > 0
                ? 'Live transactions on Fuji Testnet'
                : 'On-chain event feed'
            }
            icon={<ShieldCheck className="h-4 w-4" />}
          />
          <div className="p-5 space-y-2.5 text-xs">
            {isDeployed && recentEvents.length > 0 ? (
              recentEvents.slice(0, 8).map((ev) => (
                <a
                  key={ev.id}
                  href={`${AVALANCHE_FUJI.explorerUrl}/tx/${ev.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-vault-border bg-vault-950/60 px-3 py-2 text-slate-300 hover:border-blue-500/40"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-blue-300">{ev.eventName}</div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {shortenAddr(ev.txHash)} · blk #{ev.blockNumber}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                </a>
              ))
            ) : (
              <p className="text-slate-400">
                No recent contract events loaded yet. Transactions you confirm will appear here with Snowtrace links.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Four Problems Solved */}
      <div className="grid gap-4 md:grid-cols-2">
        {PROTECTION_SYSTEMS.map((item) => (
          <Card key={item.problem} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-100">{item.problem}</h3>
              <button
                type="button"
                onClick={() => onNavigate(item.route)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                Inspect <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
              {item.safeguards.map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                  {s}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
