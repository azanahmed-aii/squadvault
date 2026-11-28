import { ArrowUpCircle, CheckCircle2, Clock, Compass, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { DEFAULT_ADVANCEMENT_REQUIREMENTS } from '../config/network';
import { useExperienceMode } from '../hooks/useExperienceMode';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import { MEMBERSHIP_LEVEL_LABELS, MembershipLevel, NavRouteId } from '../types/squadvault';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';
import { MembershipProgressionSimulator } from '../components/simulators/EducationalSimulators';
import { ProgressBar } from '../components/ui/ProgressBar';

interface MembershipJourneyPageProps {
  onNavigate?: (route: NavRouteId) => void;
}

export function MembershipJourneyPage({ onNavigate }: MembershipJourneyPageProps) {
  const { isBeginner } = useExperienceMode();
  const { address } = useWallet();
  const { isDeployed, isSubmitting, currentMember, actions } = useVault();

  const now = Math.floor(Date.now() / 1000);
  const daysJoined = currentMember
    ? Math.max(0, Math.floor((now - currentMember.joinedAt) / 86400))
    : 0;
  const votingMature = currentMember ? now >= currentMember.votingEligibleAt : false;

  const nextLevel =
    currentMember && currentMember.level < MembershipLevel.Veteran
      ? ((currentMember.level + 1) as MembershipLevel)
      : null;

  const nextReq = nextLevel
    ? DEFAULT_ADVANCEMENT_REQUIREMENTS.find((r) => r.targetLevel === nextLevel) ?? null
    : null;

  const eligibleForNext =
    Boolean(currentMember && nextReq) &&
    daysJoined >= nextReq!.minDays &&
    currentMember!.completedCycles >= nextReq!.minCompletedCycles &&
    currentMember!.reliabilityScore >= nextReq!.minReliabilityScore;

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="Membership Journey" />

      {/* Personal Status Summary */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Compass className="h-4 w-4 text-blue-400" />
              <h2 className="text-base font-semibold text-slate-100">
                {currentMember
                  ? `${currentMember.displayName} · ${MEMBERSHIP_LEVEL_LABELS[currentMember.level]}`
                  : 'Your Membership Path'}
              </h2>
              {currentMember && (
                <Badge tone={votingMature ? 'emerald' : 'amber'}>
                  {votingMature ? 'Voting Maturity Met' : '7-Day Voting Maturity Active'}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {isBeginner
                ? 'Everyone starts at Level 1 and advances through consistency over time—never by buying votes.'
                : 'Deterministic tier progression enforced on-chain by GroupVault._advancementConfigs.'}
            </p>
          </div>

          {currentMember && nextReq && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={eligibleForNext ? 'primary' : 'secondary'}
                disabled={!isDeployed || isSubmitting || !eligibleForNext}
                onClick={() => void actions.checkAndAdvanceMember(currentMember.wallet)}
                icon={<ArrowUpCircle className="h-3.5 w-3.5" />}
              >
                {eligibleForNext
                  ? `Advance to ${nextReq.label}`
                  : `Next: ${nextReq.label}`}
              </Button>
            </div>
          )}
          {!currentMember && onNavigate && (
            <Button size="sm" onClick={() => onNavigate(address ? 'members' : 'dashboard')}>
              {address ? 'Register on Members Page' : 'Connect Wallet First'}
            </Button>
          )}
        </div>
      </Card>

      {/* 4-Stage Visual Progression Path */}
      <div className="grid gap-5 md:grid-cols-2">
        {DEFAULT_ADVANCEMENT_REQUIREMENTS.map((req) => {
          const isUnlocked = currentMember ? currentMember.level >= req.targetLevel : false;
          const isCurrent = currentMember ? currentMember.level === req.targetLevel : false;

          const dayPct = req.minDays > 0 ? Math.min(daysJoined, req.minDays) : 1;
          const cyclePct =
            req.minCompletedCycles > 0
              ? Math.min(currentMember?.completedCycles ?? 0, req.minCompletedCycles)
              : 1;
          const scorePct = Math.min(currentMember?.reliabilityScore ?? 0, req.minReliabilityScore);

          return (
            <Card
              key={req.targetLevel}
              className={
                isCurrent
                  ? 'border-blue-500/50 bg-blue-950/15'
                  : isUnlocked
                    ? 'border-emerald-500/35'
                    : ''
              }
            >
              <CardHeader
                title={`Level ${req.targetLevel} · ${req.label}`}
                subtitle={`${req.minDays} days · ${req.minCompletedCycles} cycles · ${req.minReliabilityScore}+ reliability`}
                icon={
                  isUnlocked ? (
                    <Unlock className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Lock className="h-4 w-4 text-slate-400" />
                  )
                }
                action={
                  <Badge
                    tone={isCurrent ? 'blue' : isUnlocked ? 'emerald' : 'neutral'}
                  >
                    {isCurrent ? 'Current Tier' : isUnlocked ? 'Unlocked' : 'Locked'}
                  </Badge>
                }
              />

              <div className="p-5 space-y-4 text-xs">
                {/* Live Progress Bars if member is connected */}
                {currentMember ? (
                  <div className="space-y-2.5 rounded-xl border border-vault-border bg-vault-950/60 p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Your Live Progress
                    </div>
                    <ProgressBar
                      value={dayPct}
                      max={Math.max(1, req.minDays)}
                      label="Days in Group"
                      valueLabel={req.minDays === 0 ? 'Immediate' : `${daysJoined} / ${req.minDays}d`}
                      tone={daysJoined >= req.minDays ? 'emerald' : 'blue'}
                    />
                    <ProgressBar
                      value={cyclePct}
                      max={Math.max(1, req.minCompletedCycles)}
                      label="Completed Cycles"
                      valueLabel={
                        req.minCompletedCycles === 0
                          ? '0 required'
                          : `${currentMember.completedCycles} / ${req.minCompletedCycles}`
                      }
                      tone={
                        currentMember.completedCycles >= req.minCompletedCycles ? 'emerald' : 'violet'
                      }
                    />
                    <ProgressBar
                      value={scorePct}
                      max={Math.max(1, req.minReliabilityScore)}
                      label="Reliability Score"
                      valueLabel={`${currentMember.reliabilityScore} / ${req.minReliabilityScore}`}
                      tone={
                        currentMember.reliabilityScore >= req.minReliabilityScore ? 'emerald' : 'amber'
                      }
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-vault-border bg-vault-950/50 px-3 py-2 text-[11px] text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-slate-500" />
                    Connect a registered wallet to view your personal progress bars.
                  </div>
                )}

                {/* Privileges & Responsibilities */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 font-semibold text-emerald-300">What You Unlock</div>
                    <ul className="space-y-1 text-slate-300">
                      {req.privileges.map((p) => (
                        <li key={p} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1.5 font-semibold text-amber-300">Guardrails & Limits</div>
                    <ul className="space-y-1 text-slate-400">
                      {req.restrictions.map((r) => (
                        <li key={r} className="flex items-start gap-1.5">
                          <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <MembershipProgressionSimulator />
    </div>
  );
}
