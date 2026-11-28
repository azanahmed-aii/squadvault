import { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Compass, Landmark, ShieldAlert, TrendingUp } from 'lucide-react';
import { DEFAULT_ADVANCEMENT_REQUIREMENTS } from '../../config/network';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';

function SimNotice() {
  return (
    <Badge tone="amber">Educational Simulation · Not Live Contract Data</Badge>
  );
}

/**
 * 1. Treasury Flow Simulator: Available -> Reserved -> Invested
 */
export function TreasuryFlowSimulator() {
  const [poolTotal] = useState(10);
  const [proposalAmount, setProposalAmount] = useState(2.5);
  const [stage, setStage] = useState<'available' | 'reserved' | 'invested'>('available');

  const maxAllowed = poolTotal * 0.3;
  const withinCap = proposalAmount <= maxAllowed;

  const available = stage === 'available' ? poolTotal : poolTotal - proposalAmount;
  const reserved = stage === 'reserved' ? proposalAmount : 0;
  const invested = stage === 'invested' ? proposalAmount : 0;

  return (
    <Card>
      <CardHeader
        title="Interactive Treasury Flow Simulator"
        subtitle="Experiment with how shared funds move through Key 1 and Key 2"
        icon={<Landmark className="h-4 w-4" />}
        action={<SimNotice />}
      />
      <div className="p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-slate-300">
            Simulated Deal Size:{' '}
            <span className="font-mono font-semibold text-blue-300">
              {proposalAmount.toFixed(1)} AVAX
            </span>{' '}
            (of {poolTotal} AVAX pool · 30% limit = {maxAllowed.toFixed(1)} AVAX)
          </label>
          <input
            type="range"
            min="0.5"
            max="5"
            step="0.5"
            value={proposalAmount}
            onChange={(e) => {
              setProposalAmount(Number(e.target.value));
              setStage('available');
            }}
            className="w-48 accent-blue-500"
            aria-label="Simulated investment amount"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-vault-border bg-vault-950/70 p-3.5">
            <div className="text-slate-400">Ready to Invest (Available)</div>
            <div className="mt-1 font-mono text-lg font-semibold text-blue-300">
              {available.toFixed(1)} AVAX
            </div>
          </div>
          <div className="rounded-xl border border-vault-border bg-vault-950/70 p-3.5">
            <div className="text-slate-400">Held in Review (Reserved)</div>
            <div className="mt-1 font-mono text-lg font-semibold text-violet-300">
              {reserved.toFixed(1)} AVAX
            </div>
          </div>
          <div className="rounded-xl border border-vault-border bg-vault-950/70 p-3.5">
            <div className="text-slate-400">Active Investments</div>
            <div className="mt-1 font-mono text-lg font-semibold text-emerald-300">
              {invested.toFixed(1)} AVAX
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={stage === 'available' ? 'primary' : 'secondary'} onClick={() => setStage('available')}>
              1. Reset Pool
            </Button>
            <Button
              size="sm"
              variant={stage === 'reserved' ? 'primary' : 'secondary'}
              disabled={!withinCap}
              onClick={() => setStage('reserved')}
            >
              2. Pass Vote (Reserve)
            </Button>
            <Button
              size="sm"
              variant={stage === 'invested' ? 'primary' : 'secondary'}
              disabled={!withinCap}
              onClick={() => setStage('invested')}
            >
              3. Review Ends (Invest)
            </Button>
          </div>
          <span className={withinCap ? 'text-emerald-300' : 'text-rose-300'}>
            {withinCap
              ? 'Within 30% single-deal limit'
              : 'Exceeds 30% limit (requires 75% exception vote)'}
          </span>
        </div>
      </div>
    </Card>
  );
}

/**
 * 2. Two-Key Investment Pipeline Visualizer
 */
const PIPELINE_STEPS = [
  {
    title: '1. Proposal',
    desc: 'Active+ member submits deal with risk disclosure, exit terms, and conflict-of-interest statement.',
  },
  {
    title: '2. Member Voting',
    desc: 'Eligible members cast 1-person-1-vote ballots. Needs ceil(60%) quorum and ceil(2/3) YES.',
  },
  {
    title: '3. Contract Verification',
    desc: 'On-chain Key 1 checks recipient whitelist and 30% concentration limit, moving funds to Reserved.',
  },
  {
    title: '4. 24h Review Period',
    desc: 'Mandatory 24-hour Cooling-Off pause. Up to 2 challenges can be filed for conflict-free review.',
  },
  {
    title: '5. Execution',
    desc: 'Once the review timer ends with no upheld challenge, Key 2 transfers AVAX to the approved recipient.',
  },
];

export function InvestmentPipelineVisualizer() {
  const [activeIdx, setActiveIdx] = useState(0);

  return (
    <Card>
      <CardHeader
        title="How Two-Key Investment Execution Works"
        subtitle="Click any step to inspect what happens and why"
        icon={<TrendingUp className="h-4 w-4" />}
        action={<SimNotice />}
      />
      <div className="p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {PIPELINE_STEPS.map((s, idx) => (
            <div key={s.title} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`rounded-lg border px-3 py-2 font-medium transition-colors ${
                  activeIdx === idx
                    ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                    : 'border-vault-border bg-vault-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {s.title}
              </button>
              {idx < PIPELINE_STEPS.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-slate-600" />
              )}
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-vault-border bg-vault-950/70 p-4 text-slate-200">
          <div className="font-semibold text-blue-300">{PIPELINE_STEPS[activeIdx].title}</div>
          <p className="mt-1 leading-relaxed text-slate-300">{PIPELINE_STEPS[activeIdx].desc}</p>
        </div>
      </div>
    </Card>
  );
}

/**
 * 3. Membership Journey Simulator
 */
export function MembershipProgressionSimulator() {
  const [days, setDays] = useState(20);
  const [cycles, setCycles] = useState(1);
  const [score, setScore] = useState(72);

  const unlocked = [...DEFAULT_ADVANCEMENT_REQUIREMENTS]
    .reverse()
    .find(
      (r) => days >= r.minDays && cycles >= r.minCompletedCycles && score >= r.minReliabilityScore
    ) ?? DEFAULT_ADVANCEMENT_REQUIREMENTS[0];

  return (
    <Card>
      <CardHeader
        title="Interactive Membership Journey Simulator"
        subtitle="Test how time, completed cycles, and reliability unlock tiers"
        icon={<Compass className="h-4 w-4" />}
        action={<SimNotice />}
      />
      <div className="p-5 space-y-4 text-xs">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 text-slate-300">
            <span>Days Joined: <strong className="font-mono text-blue-300">{days}d</strong></span>
            <input
              type="range"
              min="0"
              max="200"
              step="5"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </label>
          <label className="space-y-1.5 text-slate-300">
            <span>Completed Cycles: <strong className="font-mono text-violet-300">{cycles}</strong></span>
            <input
              type="range"
              min="0"
              max="5"
              step="1"
              value={cycles}
              onChange={(e) => setCycles(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </label>
          <label className="space-y-1.5 text-slate-300">
            <span>Reliability Score: <strong className="font-mono text-emerald-300">{score}</strong></span>
            <input
              type="range"
              min="40"
              max="100"
              step="5"
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span className="font-semibold text-slate-100">
              Simulated Tier: Level {unlocked.targetLevel} · {unlocked.label}
            </span>
          </div>
          <span className="text-[11px] text-slate-300">
            Voting power remains strictly 1 vote at every tier.
          </span>
        </div>
      </div>
    </Card>
  );
}

/**
 * 4. Contribution Grace Period & Penalty Simulator
 */
export function ContributionPenaltySimulator() {
  const [daysLate, setDaysLate] = useState(4);
  const [hardshipActive, setHardshipActive] = useState(false);

  let statusTitle = 'On Time (0% Penalty)';
  let statusTone: 'emerald' | 'blue' | 'amber' | 'rose' = 'emerald';
  let explanation = 'Paid before or on the cycle due date. Reliability score stays healthy.';

  if (hardshipActive) {
    statusTitle = 'Hardship Protection Active (Penalty Blocked)';
    statusTone = 'blue';
    explanation =
      'An active Hardship Request blocks late penalty assessment while the group reviews a Quota Adjustment.';
  } else if (daysLate === 0) {
    statusTitle = 'On Time (0% Penalty)';
    statusTone = 'emerald';
  } else if (daysLate <= 7) {
    statusTitle = `Grace Period · Day ${daysLate} of 7 (0% Penalty)`;
    statusTone = 'blue';
    explanation = 'Every member gets an automatic 7-day grace window with zero penalty.';
  } else if (daysLate <= 14) {
    statusTitle = `Tier 1 Late Window · ${daysLate - 7}d Past Grace`;
    statusTone = 'amber';
    explanation = 'Bounded late penalty tier applies (capped at 15% max) and can be disputed.';
  } else {
    statusTitle = `Higher Tier Late Window · ${daysLate - 7}d Past Grace (Max 15% Cap)`;
    statusTone = 'rose';
    explanation = 'Penalty cannot exceed maxPenaltyBps (15%). Deducted from security deposit.';
  }

  return (
    <Card>
      <CardHeader
        title="Grace Period & Penalty Simulator"
        subtitle="See how the 7-day grace period, 15% cap, and hardship protection work"
        icon={<Clock className="h-4 w-4" />}
        action={<SimNotice />}
      />
      <div className="p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex-1 space-y-1.5 text-slate-300 min-w-[220px]">
            <span>Days After Due Date: <strong className="font-mono text-amber-300">{daysLate} days</strong></span>
            <input
              type="range"
              min="0"
              max="30"
              step="1"
              value={daysLate}
              onChange={(e) => setDaysLate(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={hardshipActive}
              onChange={(e) => setHardshipActive(e.target.checked)}
            />
            Hardship Request Submitted
          </label>
        </div>

        <div className="rounded-xl border border-vault-border bg-vault-950/70 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              {statusTitle}
            </span>
            <Badge tone={statusTone}>{hardshipActive ? 'Protected' : daysLate <= 7 ? 'No Penalty' : 'Capped <=15%'}</Badge>
          </div>
          <p className="text-slate-300 leading-relaxed">{explanation}</p>
        </div>
      </div>
    </Card>
  );
}
