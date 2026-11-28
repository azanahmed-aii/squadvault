import { FormEvent, useMemo, useState } from 'react';
import { Calculator, FileText, Vote } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import {
  PROPOSAL_STATUS_LABELS,
  PROPOSAL_TYPE_LABELS,
  formatAvax,
  shortenAddr,
} from '../services/blockchain/groupVault';
import { ProposalType } from '../types/squadvault';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';
import { EmptyState } from '../components/ui/EmptyState';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { ProgressBar } from '../components/ui/ProgressBar';

const PROPOSAL_TYPES: { id: number; type: ProposalType; rule: string }[] = [
  { id: 0, type: 'Routine', rule: 'Simple majority (>50% of cast)' },
  { id: 1, type: 'Investment', rule: 'Two-thirds supermajority (ceil 2/3)' },
  { id: 2, type: 'RuleChange', rule: 'Two-thirds supermajority (ceil 2/3)' },
  { id: 3, type: 'QuotaAdjustment', rule: 'Simple majority (>50% of cast)' },
  { id: 4, type: 'GuardianChange', rule: 'Two-thirds supermajority (ceil 2/3)' },
  { id: 5, type: 'FounderReplacement', rule: 'Two-thirds supermajority (ceil 2/3)' },
  { id: 6, type: 'Dissolution', rule: 'Two-thirds supermajority (ceil 2/3)' },
];

export function GovernancePage() {
  const { isDeployed, isSubmitting, proposals, actions } = useVault();

  // Simulator state
  const [eligibleCount, setEligibleCount] = useState(5);
  const [yesVotes, setYesVotes] = useState(3);
  const [noVotes, setNoVotes] = useState(1);
  const [selectedType, setSelectedType] = useState<ProposalType>('Investment');

  // Proposal creation state
  const [propTypeId, setPropTypeId] = useState(1);
  const [title, setTitle] = useState('');
  const [votingDays, setVotingDays] = useState('3');
  const [requestedCapital, setRequestedCapital] = useState('');
  const [recipientAddr, setRecipientAddr] = useState('');
  const [riskDisclosure, setRiskDisclosure] = useState('');
  const [exitConditions, setExitConditions] = useState('Redeemable in 30 days');
  const [conflictDecl, setConflictDecl] = useState('None');
  const [isException, setIsException] = useState(false);
  const [targetAddress, setTargetAddress] = useState('');
  const [targetFlag, setTargetFlag] = useState(true);
  const [ruleParam, setRuleParam] = useState(13); // ApprovedRecipient

  const math = useMemo(() => {
    const totalCast = yesVotes + noVotes;
    const quorum = Math.ceil(0.6 * eligibleCount);
    const isSupermajority =
      selectedType === 'Investment' ||
      selectedType === 'RuleChange' ||
      selectedType === 'GuardianChange' ||
      selectedType === 'FounderReplacement' ||
      selectedType === 'Dissolution';

    const requiredYes = isSupermajority
      ? Math.ceil((2 * totalCast) / 3)
      : Math.floor(totalCast / 2) + 1;

    const quorumMet = totalCast >= quorum;
    const notTied = yesVotes > noVotes;
    const thresholdMet = totalCast > 0 && yesVotes >= requiredYes && notTied;
    const passes = quorumMet && thresholdMet;

    return { totalCast, quorum, requiredYes, quorumMet, thresholdMet, passes, isSupermajority };
  }, [eligibleCount, yesVotes, noVotes, selectedType]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const durationSec = Math.max(60, Math.round(Number(votingDays || '3') * 86400));

    await actions.createProposal({
      proposalType: propTypeId,
      title: title.trim(),
      votingDurationSeconds: durationSec,
      targetAddress: targetAddress.trim() || undefined,
      targetFlag,
      ruleAction:
        propTypeId === 2
          ? {
              param: ruleParam,
              uintValue: requestedCapital || '0',
              addrValue: recipientAddr.trim() || '0x0000000000000000000000000000000000000000',
              boolValue: targetFlag,
            }
          : undefined,
      investment:
        propTypeId === 1
          ? {
              projectName: title.trim(),
              description: title.trim(),
              requestedCapitalAvax: requestedCapital || '0',
              recipient: recipientAddr.trim(),
              expectedDurationDays: 30,
              riskDisclosure: riskDisclosure.trim() || 'Standard market risk',
              exitConditions: exitConditions.trim() || '30-day unwind',
              conflictOfInterest: conflictDecl.trim() || 'None',
              isConcentrationException: isException,
            }
          : undefined,
    });

    setTitle('');
    setRequestedCapital('');
  };

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="Governance & Voting" />
      <HowItWorksBanner
        title="1-Member-1-Vote, Minimum Participation & Approval Rules"
        summary="Every eligible member has strictly 1 equal vote regardless of how much AVAX they deposited."
        bullets={[
          'Minimum Participation (Quorum): At least 60% of eligible voters (rounded up) must cast a vote.',
          'Routine & Quota Adjustments need strictly >50% YES votes (ties always fail).',
          'Investments, Rule Changes, Guardian Changes, Founder Replacement & Dissolution need at least 2/3 YES votes.',
        ]}
        technicalNote="GovernanceMath.passesRoutineMajority / passesTwoThirdsMajority / passesBpsMajority."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Interactive Quorum & Majority Simulator */}
        <Card>
          <CardHeader
            title="On-Chain Voting Math Inspector"
            subtitle="Verifies exact Quorum = ceil(60%) & Investment = ceil(2/3) rules"
            icon={<Calculator className="h-4 w-4" />}
            action={<Badge tone="blue">Formula Preview</Badge>}
          />
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Proposal Type
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as ProposalType)}
                className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {PROPOSAL_TYPES.map((p) => (
                  <option key={p.type} value={p.type}>
                    {p.type} — {p.rule}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Eligible Members</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={eligibleCount}
                  onChange={(e) => setEligibleCount(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">YES Votes</label>
                <input
                  type="number"
                  min={0}
                  max={eligibleCount}
                  value={yesVotes}
                  onChange={(e) => setYesVotes(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-xs text-emerald-300"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">NO Votes</label>
                <input
                  type="number"
                  min={0}
                  max={eligibleCount}
                  value={noVotes}
                  onChange={(e) => setNoVotes(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-xs text-rose-300"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-vault-border bg-vault-950/70 p-4">
              <ProgressBar
                value={math.totalCast}
                max={eligibleCount}
                label={`Quorum Progress (Requires ${math.quorum} of ${eligibleCount})`}
                valueLabel={`${math.totalCast}/${math.quorum} cast`}
                tone={math.quorumMet ? 'emerald' : 'amber'}
              />
              <ProgressBar
                value={yesVotes}
                max={Math.max(1, math.totalCast)}
                label={`${math.isSupermajority ? 'Supermajority ceil(2/3)' : 'Simple Majority'} (Requires ${math.requiredYes} YES)`}
                valueLabel={`${yesVotes}/${math.requiredYes} YES`}
                tone={math.thresholdMet ? 'blue' : 'violet'}
              />

              <div className="flex items-center justify-between pt-2 border-t border-vault-border text-xs">
                <span className="text-slate-400">Simulated Outcome (Ties Fail):</span>
                <Badge tone={math.passes ? 'emerald' : 'rose'}>
                  {math.passes
                    ? 'PASSES KEY 1'
                    : !math.quorumMet
                      ? 'FAILS · QUORUM NOT MET'
                      : 'FAILS · INSUFFICIENT YES VOTES'}
                </Badge>
              </div>
            </div>
          </div>
        </Card>

        {/* Proposal Submission Form */}
        <Card>
          <CardHeader
            title="Create Governance / Investment Proposal"
            subtitle="Requires risk disclosure, exit terms & conflict declaration for investments"
            icon={<FileText className="h-4 w-4" />}
          />
          <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={propTypeId}
                onChange={(e) => setPropTypeId(Number(e.target.value))}
                className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200"
              >
                {PROPOSAL_TYPES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.type}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.5"
                min="0.1"
                value={votingDays}
                onChange={(e) => setVotingDays(e.target.value)}
                placeholder="Voting Days (e.g. 3)"
                className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200"
              />
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Project or Proposal Title"
              className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200 placeholder:text-slate-500"
            />

            {propTypeId === 1 ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={requestedCapital}
                    onChange={(e) => setRequestedCapital(e.target.value)}
                    placeholder="Requested Capital (AVAX)"
                    className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200 placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={recipientAddr}
                    onChange={(e) => setRecipientAddr(e.target.value)}
                    placeholder="Approved Recipient (0x...)"
                    className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200 placeholder:text-slate-500"
                  />
                </div>
                <textarea
                  rows={2}
                  value={riskDisclosure}
                  onChange={(e) => setRiskDisclosure(e.target.value)}
                  placeholder="Risk Disclosure (Mandatory)"
                  className="w-full rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200 placeholder:text-slate-500"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={exitConditions}
                    onChange={(e) => setExitConditions(e.target.value)}
                    placeholder="Exit Conditions"
                    className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200"
                  />
                  <input
                    type="text"
                    value={conflictDecl}
                    onChange={(e) => setConflictDecl(e.target.value)}
                    placeholder="Conflict of Interest"
                    className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200"
                  />
                </div>
                <label className="flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={isException}
                    onChange={(e) => setIsException(e.target.checked)}
                  />
                  Concentration Exception (requires 75% supermajority)
                </label>
              </>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {propTypeId === 2 && (
                  <select
                    value={ruleParam}
                    onChange={(e) => setRuleParam(Number(e.target.value))}
                    className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 text-slate-200"
                  >
                    <option value={13}>ApprovedRecipient (Whitelist)</option>
                    <option value={6}>MaxConcentrationBps</option>
                    <option value={7}>CoolingOffDuration (sec)</option>
                    <option value={4}>QuorumBps</option>
                  </select>
                )}
                <input
                  type="text"
                  value={propTypeId === 2 ? recipientAddr : targetAddress}
                  onChange={(e) =>
                    propTypeId === 2
                      ? setRecipientAddr(e.target.value)
                      : setTargetAddress(e.target.value)
                  }
                  placeholder="Target Address (if applicable)"
                  className="rounded-lg border border-vault-border bg-vault-950 px-3 py-2 font-mono text-slate-200 placeholder:text-slate-500"
                />
                <label className="flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={targetFlag}
                    onChange={(e) => setTargetFlag(e.target.checked)}
                  />
                  Enable / Approve Flag
                </label>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-400">
                Probationary members cannot vote on active investment execution.
              </span>
              <Button type="submit" disabled={!isDeployed || isSubmitting} size="sm">
                Submit Proposal
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Live On-Chain Proposals */}
      <Card>
        <CardHeader
          title={`On-Chain Proposals (${proposals.length})`}
          subtitle="One member = one vote; finalize after deadline or 100% cast"
          icon={<Vote className="h-4 w-4" />}
        />
        <div className="p-5">
          {isDeployed && proposals.length > 0 ? (
            <div className="space-y-3">
              {proposals
                .slice()
                .reverse()
                .map((p) => {
                  const quorum = Math.ceil(0.6 * p.eligibleVoterSnapshot);
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-vault-border bg-vault-950/70 p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-slate-400">#{p.id}</span>{' '}
                          <span className="text-sm font-semibold text-slate-100">{p.title}</span>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            Proposer: {shortenAddr(p.proposer)} · Type:{' '}
                            {PROPOSAL_TYPE_LABELS[p.proposalType]} · Eligible Snapshot:{' '}
                            {p.eligibleVoterSnapshot} (Quorum {quorum})
                          </div>
                        </div>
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

                      {p.proposalType === 1 && (
                        <div className="rounded-lg border border-vault-border bg-vault-900/60 p-3 text-[11px] text-slate-300 space-y-1">
                          <div>
                            Requested:{' '}
                            <span className="font-mono text-emerald-300">
                              {formatAvax(p.investment.requestedCapital, 3)} AVAX
                            </span>{' '}
                            → Recipient: <span className="font-mono">{shortenAddr(p.investment.recipient)}</span>
                          </div>
                          <div>Risk: {p.investment.riskDisclosure}</div>
                          <div>Exit: {p.investment.exitConditions}</div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="font-mono text-slate-300">
                          YES: <span className="text-emerald-300">{p.yesVotes}</span> · NO:{' '}
                          <span className="text-rose-300">{p.noVotes}</span>
                        </div>
                        {p.status === 0 && (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              disabled={isSubmitting}
                              onClick={() => void actions.castVote(p.id, true)}
                            >
                              Vote YES
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={isSubmitting}
                              onClick={() => void actions.castVote(p.id, false)}
                            >
                              Vote NO
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isSubmitting}
                              onClick={() => void actions.finalizeProposal(p.id)}
                            >
                              Finalize
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <EmptyState
              icon={<Vote className="h-5 w-5 text-blue-400" />}
              title="No Live On-Chain Proposals Yet"
              description="Active proposals, YES/NO vote records, eligibility snapshots, and final governance decisions will render here once GroupVault.sol is deployed."
            />
          )}
        </div>
      </Card>
    </div>
  );
}
