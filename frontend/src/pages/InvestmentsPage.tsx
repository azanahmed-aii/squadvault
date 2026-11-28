import { useState, useEffect } from 'react';
import { TrendingUp, Clock, Key, CheckCircle, XCircle, BarChart2 } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { InvestmentPipelineVisualizer } from '../components/simulators/EducationalSimulators';
import { formatAvax, PROPOSAL_STATUS_LABELS } from '../services/blockchain/groupVault';

type CountdownResult = { days: number; hours: number; mins: number; secs: number; expired: boolean };

function useCountdown(targetUnix: number): CountdownResult {
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));
  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(interval);
  }, []);
  const diff = targetUnix - now;
  if (diff <= 0) return { days: 0, hours: 0, mins: 0, secs: 0, expired: true };
  return {
    days: Math.floor(diff / 86400),
    hours: Math.floor((diff % 86400) / 3600),
    mins: Math.floor((diff % 3600) / 60),
    secs: diff % 60,
    expired: false,
  };
}

function CountdownBadge({ targetUnix }: { targetUnix: number }) {
  const { days, hours, mins, secs, expired } = useCountdown(targetUnix);
  if (expired) return <span className="text-emerald-400 text-xs">Ready to Execute</span>;
  return (
    <span className="text-amber-400 font-mono text-xs">
      {days > 0 ? `${days}d ` : ''}{String(hours).padStart(2, '0')}:{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} remaining
    </span>
  );
}

export function InvestmentsPage() {
  const { proposals, treasury, isDeployed, isSubmitting, paused, actions } = useVault();
  const [returnForm, setReturnForm] = useState<Record<number, { principal: string; total: string }>>({});

  const investmentProposals = isDeployed
    ? proposals.filter((p) => p.proposalType === 1)
    : [];

  // 2 = ApprovedCoolingOff, 3 = Challenged, 4 = ReadyToExecute
  const coolingOff = investmentProposals.filter((p) => [2, 3, 4].includes(p.status));
  // 5 = Executed
  const executed = investmentProposals.filter((p) => p.status === 5);

  const handleExecute = (proposalId: number) => actions.executeInvestment(proposalId);

  const handleRecordReturn = async (proposalId: number) => {
    const f = returnForm[proposalId];
    if (!f?.principal || !f?.total) return;
    await actions.recordInvestmentReturn(proposalId, f.principal, f.total);
    setReturnForm((prev) => {
      const next = { ...prev };
      delete next[proposalId];
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="The Two-Key Investment System"
        summary="Every group investment passes two separate checks before AVAX leaves the vault: democratic member approval (Key 1) and smart-contract + review checks (Key 2)."
        bullets={[
          'Key 1: Proposal passes a 2/3 supermajority vote, recipient whitelist check, and 30% single-deal limit.',
          'Key 2: Funds wait in the 24-hour Review Period before Execute Investment can transfer AVAX.',
          'After execution, returned principal and profit/loss are recorded on-chain.',
        ]}
        technicalNote="executeInvestment() requires CoolingOff elapsed and status ReadyToExecute/ApprovedCoolingOff."
      />

      {/* Treasury snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Available Capital', value: isDeployed ? `${formatAvax(treasury.availableCapital)} AVAX` : '—', color: 'text-emerald-400' },
          { label: 'Locked in Investments', value: isDeployed ? `${formatAvax(treasury.investedCapital)} AVAX` : '—', color: 'text-amber-400' },
          { label: 'Vault Paused', value: isDeployed ? (paused ? 'Yes' : 'No') : '—', color: paused ? 'text-red-400' : 'text-emerald-400' },
          { label: 'Executed Investments', value: isDeployed ? String(executed.length) : '—', color: 'text-blue-400' },
        ].map((t) => (
          <div key={t.label} className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 flex flex-col gap-2">
            <BarChart2 size={18} className={t.color} />
            <div className="text-xs text-slate-400">{t.label}</div>
            <div className={`text-lg font-semibold ${t.color}`}>{t.value}</div>
          </div>
        ))}
      </div>

      {/* Cooling-Off / Ready proposals */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
        <h2 className="text-white font-semibold flex items-center gap-2"><Clock size={18} /> Approved / In Cooling-Off</h2>
        {!isDeployed ? (
          <p className="text-slate-500 text-sm">Vault not deployed.</p>
        ) : coolingOff.length === 0 ? (
          <p className="text-slate-500 text-sm">No investment proposals in cooling-off window.</p>
        ) : (
          <div className="space-y-4">
            {coolingOff.map((p) => {
              const now = Math.floor(Date.now() / 1000);
              const canExecute = now >= p.coolingOffEnd && p.status === 4 && !paused;
              const capitalOk = treasury.availableCapital >= p.investment.requestedCapital;
              const reqAvax = formatAvax(p.investment.requestedCapital);

              return (
                <div key={p.id} className="border border-slate-700 rounded-lg p-4 space-y-3 bg-slate-900/40">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <span className="text-xs font-mono text-slate-400">#{p.id}</span>
                      <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${p.status === 3 ? 'bg-red-900/50 text-red-300' : 'bg-amber-900/50 text-amber-300'}`}>
                        {PROPOSAL_STATUS_LABELS[p.status] ?? 'Unknown'}
                      </span>
                    </div>
                    {p.coolingOffEnd > 0 && <CountdownBadge targetUnix={p.coolingOffEnd} />}
                  </div>

                  <div className="text-white font-medium">
                    {p.investment.projectName || p.title} — {reqAvax} AVAX requested
                  </div>

                  {/* Two-Key Checklist */}
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">Two-Key Checklist</p>
                    {[
                      { label: 'Recipient approved by members', ok: Boolean(p.recipientApproved) },
                      { label: `Capital available (${reqAvax} AVAX)`, ok: capitalOk },
                      { label: 'Vault not paused', ok: !paused },
                    ].map(({ label, ok }) => (
                      <div key={label} className="flex items-center gap-2 text-xs">
                        {ok ? <CheckCircle size={12} className="text-emerald-400" /> : <XCircle size={12} className="text-red-400" />}
                        <span className={ok ? 'text-emerald-300' : 'text-red-300'}>{label}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => handleExecute(p.id)}
                    disabled={!canExecute || isSubmitting}
                    className="text-sm bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    <Key size={14} /> Execute Investment
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Executed Investments */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
        <h2 className="text-white font-semibold flex items-center gap-2"><TrendingUp size={18} /> Executed Investments</h2>
        {!isDeployed ? (
          <p className="text-slate-500 text-sm">Vault not deployed.</p>
        ) : executed.length === 0 ? (
          <p className="text-slate-500 text-sm">No executed investments yet.</p>
        ) : (
          <div className="space-y-3">
            {executed.map((p) => {
              const rf = returnForm[p.id] ?? { principal: '', total: '' };
              return (
                <div key={p.id} className="border border-slate-700 rounded-lg p-4 space-y-3 bg-slate-900/40">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono text-slate-400">#{p.id}</span>
                    <span className="text-xs bg-emerald-900/50 text-emerald-300 px-2 py-0.5 rounded-full">Executed</span>
                    <span className="text-sm text-white font-medium">{formatAvax(p.investment.requestedCapital)} AVAX</span>
                  </div>
                  <div className="flex gap-2 items-center flex-wrap">
                    <input type="number" min="0" step="0.01" value={rf.principal}
                      onChange={(e) => setReturnForm((prev) => ({ ...prev, [p.id]: { ...rf, principal: e.target.value } }))}
                      placeholder="Principal returned (AVAX)"
                      className="flex-1 min-w-[140px] bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <input type="number" min="0" step="0.01" value={rf.total}
                      onChange={(e) => setReturnForm((prev) => ({ ...prev, [p.id]: { ...rf, total: e.target.value } }))}
                      placeholder="Total return incl. profit (AVAX)"
                      className="flex-1 min-w-[180px] bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      onClick={() => handleRecordReturn(p.id)}
                      disabled={isSubmitting || !rf.principal || !rf.total}
                      className="text-xs bg-blue-700 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg disabled:opacity-40 transition-colors"
                    >
                      Record Return
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <InvestmentPipelineVisualizer />
    </div>
  );
}

export default InvestmentsPage;
