import { FormEvent, useState } from 'react';
import { Award, Shield, UserCheck, UserPlus, Users } from 'lucide-react';
import { DEFAULT_ADVANCEMENT_REQUIREMENTS, DEFAULT_GOVERNANCE_RULES } from '../config/network';
import { useVault } from '../hooks/useVault';
import { RISK_PREF_LABELS, formatAvax, shortenAddr } from '../services/blockchain/groupVault';
import { MEMBERSHIP_LEVEL_LABELS } from '../types/squadvault';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';
import { EmptyState } from '../components/ui/EmptyState';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { ProgressBar } from '../components/ui/ProgressBar';

export function MembersPage() {
  const { isDeployed, isSubmitting, members, currentMember, actions } = useVault();

  const [walletInput, setWalletInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [quotaInput, setQuotaInput] = useState('1.0');
  const [collateralInput, setCollateralInput] = useState('0.5');
  const [riskPref, setRiskPref] = useState(1);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!walletInput.trim() || !nameInput.trim()) return;
    await actions.registerMember(
      walletInput.trim(),
      nameInput.trim(),
      quotaInput,
      collateralInput,
      riskPref
    );
    setWalletInput('');
    setNameInput('');
  };

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="Members & Reputation" />
      <HowItWorksBanner
        title="Membership, 1-Person-1-Vote & Trust Scores"
        summary="Every member gets strictly 1 vote regardless of deposit size, and Reliability Scores measure consistency—not wealth."
        bullets={[
          'New members start as Probationary with a 7-day voting maturity period.',
          'Once initial setup closes, new members must first be approved via a Routine proposal on Governance.',
          'Reliability depends on on-time payments, voting participation, and clean rule compliance.',
        ]}
        technicalNote="registerMember() enforces !initialSetupClosed && founder OR approvedOnboarding[wallet]."
      />

      {/* Core Principle Banner */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-400">Voting Equality Rule</div>
          <div className="mt-1 text-sm font-semibold text-slate-100">1 Member = 1 Vote Always</div>
          <p className="mt-1 text-xs text-slate-400">
            Higher membership levels never grant extra voting power or capital override.
          </p>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-400">Voting Maturity Period</div>
          <div className="mt-1 text-sm font-semibold text-blue-300">
            {DEFAULT_GOVERNANCE_RULES.votingMaturityDays} Days From Join
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Prevents flash-joining attacks by new members right before critical proposals.
          </p>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-400">Wealth Independence</div>
          <div className="mt-1 text-sm font-semibold text-emerald-300">
            Reliability ≠ Capital Size
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Investment losses or smaller quotas never reduce a member&apos;s reliability score.
          </p>
        </Card>
      </div>

      {/* Register Member & My 3-Part Profile */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Register Squad Member"
            subtitle="Founder during setup or governance-approved onboarding"
            icon={<UserPlus className="h-4 w-4" />}
          />
          <form onSubmit={handleRegister} className="p-5 space-y-3 text-xs">
            <input
              type="text"
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              placeholder="Member Wallet (0x...)"
              className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200 placeholder:text-slate-500"
            />
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Display Name (e.g. Member A)"
              className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200 placeholder:text-slate-500"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={quotaInput}
                onChange={(e) => setQuotaInput(e.target.value)}
                placeholder="Cycle Quota (AVAX)"
                className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200"
              />
              <input
                type="text"
                value={collateralInput}
                onChange={(e) => setCollateralInput(e.target.value)}
                placeholder="Req. Collateral"
                className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200"
              />
            </div>
            <select
              value={riskPref}
              onChange={(e) => setRiskPref(Number(e.target.value))}
              className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200"
            >
              <option value={0}>Conservative Risk Preference</option>
              <option value={1}>Balanced Risk Preference</option>
              <option value={2}>Aggressive Risk Preference</option>
            </select>
            <Button type="submit" disabled={!isDeployed || isSubmitting} size="sm" className="w-full">
              Register Member
            </Button>
          </form>
        </Card>

        {/* 3-Part Reputation Profile Structure */}
        <Card className="lg:col-span-2">
          <CardHeader
            title={
              currentMember
                ? `Your 3-Part Profile · ${currentMember.displayName}`
                : 'Three-Component Reputation & Investor Profile'
            }
            subtitle="Transparent breakdown per member (inspected & disputable on-chain)"
            icon={<UserCheck className="h-4 w-4" />}
            action={
              currentMember && (
                <select
                  value={currentMember.riskPreference}
                  onChange={(e) => void actions.updateRiskPreference(Number(e.target.value))}
                  disabled={isSubmitting}
                  className="rounded-lg border border-vault-border bg-vault-950 px-2.5 py-1 text-xs text-slate-200"
                >
                  <option value={0}>Risk: Conservative</option>
                  <option value={1}>Risk: Balanced</option>
                  <option value={2}>Risk: Aggressive</option>
                </select>
              )
            }
          />
          <div className="grid gap-4 p-5 md:grid-cols-3">
            <div className="rounded-xl border border-vault-border bg-vault-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-300">
                  A. Reliability Score (0–100)
                </span>
                <Badge tone="blue">Deterministic</Badge>
              </div>
              <ProgressBar
                value={currentMember ? currentMember.reliabilityScore : 0}
                max={100}
                label="Current Member Score"
                valueLabel={currentMember ? `${currentMember.reliabilityScore} / 100` : '— / 100'}
                tone="blue"
              />
              <ul className="space-y-1 text-xs text-slate-400">
                <li>• On-time payments: {currentMember ? currentMember.onTimeContributions : '—'}</li>
                <li>• Completed cycles: {currentMember ? currentMember.completedCycles : '—'}</li>
                <li>• Rule violations: {currentMember ? currentMember.ruleViolations : '—'}</li>
              </ul>
            </div>

            <div className="rounded-xl border border-vault-border bg-vault-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-violet-300">B. Investor Profile</span>
                <Badge tone="violet">Behavioral</Badge>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li>
                  • Risk:{' '}
                  <span className="font-mono">
                    {currentMember ? RISK_PREF_LABELS[currentMember.riskPreference] : '—'}
                  </span>
                </li>
                <li>
                  • Experience Rating:{' '}
                  <span className="font-mono">
                    {currentMember ? `${currentMember.experienceRating} / 5` : '—'}
                  </span>
                </li>
                <li>
                  • Proposals / Votes:{' '}
                  <span className="font-mono">
                    {currentMember
                      ? `${currentMember.proposalsCreated} / ${currentMember.votesParticipated}`
                      : '—'}
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-vault-border bg-vault-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-300">C. Capital Profile</span>
                <Badge tone="emerald">Accounting</Badge>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li>
                  • Total Contributed:{' '}
                  <span className="font-mono">
                    {currentMember ? `${formatAvax(currentMember.totalContributed, 3)} AVAX` : '—'}
                  </span>
                </li>
                <li>
                  • Active Allocated:{' '}
                  <span className="font-mono">
                    {currentMember
                      ? `${formatAvax(currentMember.allocatedInvestmentCapital, 3)} AVAX`
                      : '—'}
                  </span>
                </li>
                <li>
                  • Obligation Due:{' '}
                  <span className="font-mono">
                    {currentMember
                      ? `${formatAvax(currentMember.outstandingObligation, 3)} AVAX`
                      : '—'}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </Card>
      </div>

      {/* Live Member Roster */}
      <Card>
        <CardHeader
          title={`On-Chain Member Roster (${members.length})`}
          subtitle="All members hold strictly 1 vote; eligible tiers can advance automatically"
          icon={<Users className="h-4 w-4" />}
        />
        <div className="p-5">
          {isDeployed && members.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-vault-border text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 pr-3">Tier</th>
                    <th className="py-2 pr-3">Reliability</th>
                    <th className="py-2 pr-3">Contributed</th>
                    <th className="py-2 pr-3">Collateral</th>
                    <th className="py-2 pr-3">Obligation</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vault-border/60">
                  {members.map((m) => (
                    <tr key={m.wallet} className="text-slate-200">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{m.displayName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {shortenAddr(m.wallet)}
                          {m.isGuardian ? ' · Guardian' : ''}
                          {m.exiting ? ' · Exiting' : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={m.level === 4 ? 'violet' : m.level === 1 ? 'amber' : 'blue'}>
                          {MEMBERSHIP_LEVEL_LABELS[m.level]}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{m.reliabilityScore}/100</td>
                      <td className="py-2.5 pr-3 font-mono">{formatAvax(m.totalContributed, 3)} AVAX</td>
                      <td className="py-2.5 pr-3 font-mono">{formatAvax(m.collateralBalance, 3)} AVAX</td>
                      <td className="py-2.5 pr-3 font-mono">
                        {formatAvax(m.outstandingObligation, 3)} AVAX
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isSubmitting || !m.isActive}
                          onClick={() => void actions.checkAndAdvanceMember(m.wallet)}
                        >
                          Check Advancement
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<Users className="h-5 w-5 text-slate-400" />}
              title="No On-Chain Member Roster Loaded"
              description="Once GroupVault.sol is deployed and bound, registered members (Founder, Member A, Member B) and their live reliability scores will appear here."
              action={
                <div className="inline-flex items-center gap-2 text-xs text-slate-400">
                  <Shield className="h-3.5 w-3.5 text-blue-400" />
                  Ready for live on-chain member hydration
                </div>
              }
            />
          )}
        </div>
      </Card>

      {/* 4-Tier Membership Hierarchy */}
      <Card>
        <CardHeader
          title="Configurable Membership Hierarchy (Levels 1–4)"
          subtitle="Transparent advancement criteria stored on-chain"
          icon={<Award className="h-4 w-4" />}
        />
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
          {DEFAULT_ADVANCEMENT_REQUIREMENTS.map((tier) => (
            <div
              key={tier.targetLevel}
              className="flex flex-col justify-between rounded-xl border border-vault-border bg-vault-950/70 p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone={tier.targetLevel === 4 ? 'violet' : 'blue'}>
                    Level {tier.targetLevel}
                  </Badge>
                  <span className="font-mono text-[11px] text-slate-400">
                    Min Score: {tier.minReliabilityScore}
                  </span>
                </div>
                <h4 className="mt-3 text-sm font-semibold text-slate-100">{tier.label}</h4>
                <div className="mt-2 flex gap-3 text-[11px] text-slate-400">
                  <span>{tier.minDays}d tenure</span>
                  <span>·</span>
                  <span>{tier.minCompletedCycles} cycles</span>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Privileges
                  </div>
                  {tier.privileges.map((p) => (
                    <p key={p} className="text-xs text-slate-300">
                      + {p}
                    </p>
                  ))}
                </div>
              </div>

              <div className="mt-4 border-t border-vault-border pt-3 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Constraints
                </div>
                {tier.restrictions.map((r) => (
                  <p key={r} className="text-[11px] text-slate-400">
                    • {r}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
