import { CheckCircle2, Lock, Shield, ShieldAlert, Users, XCircle } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { shortenAddr } from '../services/blockchain/groupVault';
import { MEMBERSHIP_LEVEL_LABELS, MembershipLevel, NavRouteId } from '../types/squadvault';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';

interface GuardianGuidePageProps {
  onNavigate?: (route: NavRouteId) => void;
}

export function GuardianGuidePage({ onNavigate }: GuardianGuidePageProps) {
  const { isDeployed, members, currentMember, groupConfig, paused } = useVault();
  const guardians = isDeployed ? members.filter((m) => m.isGuardian && m.isActive) : [];

  const isVeteran = currentMember ? currentMember.level >= MembershipLevel.Veteran : false;

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="Guardian Guide" />

      {/* Live Guardian Status */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Shield className="h-4 w-4 text-blue-400" />
              <h2 className="text-base font-semibold text-slate-100">
                Safety Guardians: Pause-Only Protection
              </h2>
              <Badge tone={paused ? 'rose' : 'emerald'}>
                {isDeployed ? `${guardians.length} Active · Threshold ${groupConfig.guardianThreshold}` : 'Preview'}
              </Badge>
            </div>
            <p className="text-xs text-slate-400">
              Guardians can freeze the vault during an emergency using multi-sig approvals, and have zero ability to withdraw funds.
            </p>
          </div>
          {onNavigate && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => onNavigate('security')}>
                Open Safety & Pause Controls
              </Button>
              <Button size="sm" onClick={() => onNavigate('governance')}>
                GuardianChange Proposals
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Can Do vs Cannot Do */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader
            title="What Guardians CAN Do"
            subtitle="Emergency circuit-breaker authority"
            icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          />
          <ul className="p-5 space-y-2.5 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Vote to pause the contract (`approveGuardianPause(true)`) if suspicious activity or a bug is spotted.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Vote to unpause (`approveGuardianPause(false)`) once the required threshold ({groupConfig.guardianThreshold}) agrees it is safe.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Hold strictly 1 regular member vote on proposals—no bonus voting weight.</span>
            </li>
          </ul>
        </Card>

        <Card>
          <CardHeader
            title="What Guardians CANNOT Do"
            subtitle="Hardcoded anti-custody limits"
            icon={<XCircle className="h-4 w-4 text-rose-400" />}
          />
          <ul className="p-5 space-y-2.5 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>Cannot withdraw, sweep, or redirect any shared group funds or security deposits.</span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>Cannot pause unilaterally—requires {groupConfig.guardianThreshold} Guardian approvals.</span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>Cannot bypass voting, quorum, or the 24-hour Review Period.</span>
            </li>
          </ul>
        </Card>
      </div>

      {/* Appointment Rules & Live Roster */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="How Guardian Appointment & Removal Work"
            subtitle="Enforced by GroupVault & VaultGovernanceLib"
            icon={<ShieldAlert className="h-4 w-4" />}
          />
          <div className="p-5 space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              <strong>1. Veteran Requirement (`GuardianMustBeVeteran`):</strong> Post-deployment, only members who have reached{' '}
              <strong>Level 4 · Veteran</strong> (180+ days, 4+ completed cycles, 90+ reliability) can be appointed as Guardians. (Genesis Guardians can also be initialized at contract deployment.)
            </p>
            <p>
              <strong>2. Governance Approval (`GuardianChange`):</strong> Appointing or removing a Guardian requires a{' '}
              <strong>GuardianChange</strong> proposal passing 60% quorum and a 2/3 supermajority vote.
            </p>
            <div className="rounded-xl border border-vault-border bg-vault-950/70 p-3.5">
              <div className="font-semibold text-slate-100">Your Current Eligibility</div>
              {currentMember ? (
                <div className="mt-1 text-slate-300">
                  {currentMember.isGuardian ? (
                    <span className="text-emerald-300">
                      You are currently an active Safety Guardian.
                    </span>
                  ) : isVeteran ? (
                    <span className="text-blue-300">
                      You are a Veteran member and eligible to be nominated via a GuardianChange proposal.
                    </span>
                  ) : (
                    <span className="text-amber-300">
                      You are currently {MEMBERSHIP_LEVEL_LABELS[currentMember.level]}. Reach Veteran tier (180 days, 4 cycles, 90+ reliability) to become eligible.
                    </span>
                  )}
                </div>
              ) : (
                <div className="mt-1 text-slate-400">
                  Connect a registered wallet to check your live Guardian eligibility.
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title={`Current On-Chain Guardians (${guardians.length})`}
            subtitle="Live accounts with pause/unpause authority"
            icon={<Users className="h-4 w-4" />}
          />
          <div className="p-5">
            {isDeployed && guardians.length > 0 ? (
              <div className="space-y-2.5">
                {guardians.map((g) => (
                  <div
                    key={g.wallet}
                    className="flex items-center justify-between rounded-xl border border-vault-border bg-vault-950/70 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">{g.displayName}</div>
                      <div className="font-mono text-[11px] text-slate-400">{shortenAddr(g.wallet)}</div>
                    </div>
                    <Badge tone="emerald">Active Guardian</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Connect to a deployed contract to view active Guardians.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
