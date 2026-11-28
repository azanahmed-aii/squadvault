import { useState } from 'react';
import { DollarSign, Calendar, TrendingUp, Users, AlertTriangle, CheckCircle } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { ContributionPenaltySimulator } from '../components/simulators/EducationalSimulators';
import { formatAvax, shortenAddr } from '../services/blockchain/groupVault';

function formatUnixDate(unixSeconds: number): string {
  if (!unixSeconds) return '—';
  return new Date(unixSeconds * 1000).toLocaleString();
}

export function ContributionsPage() {
  const { currentMember, currentCycle, members, isDeployed, isSubmitting, actions } = useVault();
  const { address } = useWallet();
  const [depositAmt, setDepositAmt] = useState('');

  const cycleDueLabel = currentCycle ? formatUnixDate(currentCycle.dueAt) : '—';

  const handleDeposit = async () => {
    if (!depositAmt || parseFloat(depositAmt) <= 0) return;
    await actions.depositContribution(depositAmt);
    setDepositAmt('');
  };

  const statTiles = [
    {
      label: 'My Quota / Cycle',
      value: isDeployed && currentMember ? `${formatAvax(currentMember.contributionQuota)} AVAX` : '—',
      icon: <DollarSign size={20} />,
      color: 'text-blue-400',
    },
    {
      label: 'Total Contributed',
      value: isDeployed && currentMember ? `${formatAvax(currentMember.totalContributed)} AVAX` : '—',
      icon: <TrendingUp size={20} />,
      color: 'text-emerald-400',
    },
    {
      label: 'Outstanding Obligation',
      value: isDeployed && currentMember ? `${formatAvax(currentMember.outstandingObligation)} AVAX` : '—',
      icon: <AlertTriangle size={20} />,
      color: currentMember && currentMember.outstandingObligation > 0n ? 'text-amber-400' : 'text-emerald-400',
    },
    {
      label: 'Cycle Deadline',
      value: isDeployed ? cycleDueLabel : '—',
      icon: <Calendar size={20} />,
      color: 'text-purple-400',
    },
  ];

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="Contributions, Deadlines & Grace Periods"
        summary="Every 90-day cycle, each member contributes their agreed AVAX commitment into the group's shared investment pool."
        bullets={[
          'Paying on time clears your cycle obligation and improves your reliability score.',
          'Missing the due date starts an automatic 7-day grace period before any penalty can be assessed.',
          'If you face genuine hardship, you can request hardship protection on the Security Deposit page.',
        ]}
        technicalNote="depositContribution() updates availableCapital and CycleInfo on-chain."
      />

      {/* Stat Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statTiles.map((t) => (
          <div key={t.label} className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 flex flex-col gap-2">
            <div className={t.color}>{t.icon}</div>
            <div className="text-xs text-slate-400">{t.label}</div>
            <div className="text-lg font-semibold text-white">{t.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deposit Form */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2"><DollarSign size={18} /> Deposit Contribution</h2>
          {!isDeployed && <p className="text-xs text-amber-400">Connect to a deployed vault to deposit.</p>}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount (AVAX)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={depositAmt}
              onChange={(e) => setDepositAmt(e.target.value)}
              placeholder="e.g. 1.0"
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>
          {isDeployed && currentMember && (
            <p className="text-xs text-slate-400">
              Quota: <span className="text-white">{formatAvax(currentMember.contributionQuota)} AVAX</span> | Paid:{' '}
              <span className="text-white">{formatAvax(currentMember.totalContributed)} AVAX</span>
            </p>
          )}
          <button
            onClick={handleDeposit}
            disabled={!isDeployed || isSubmitting || !depositAmt || parseFloat(depositAmt) <= 0}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Processing…' : 'Deposit AVAX'}
          </button>
        </div>

        {/* Cycle Info */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
          <h2 className="text-white font-semibold flex items-center gap-2"><Calendar size={18} /> Current Cycle</h2>
          {isDeployed && currentCycle ? (
            <dl className="space-y-2 text-sm">
              {[
                ['Cycle #', String(currentCycle.cycleId)],
                ['Started', formatUnixDate(currentCycle.startAt)],
                ['Due', cycleDueLabel],
                ['Ends', formatUnixDate(currentCycle.endAt)],
                ['Finalised', currentCycle.finalized ? 'Yes' : 'No'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-slate-400">{k}</dt>
                  <dd className="text-white font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-slate-500 text-sm">{isDeployed ? 'No cycles yet.' : 'Vault not deployed.'}</p>
          )}
        </div>
      </div>

      {/* Member Contribution Table */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5">
        <h2 className="text-white font-semibold flex items-center gap-2 mb-4"><Users size={18} /> Member Contributions</h2>
        {isDeployed && members.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 border-b border-slate-700">
                  <th className="text-left pb-2">Member</th>
                  <th className="text-right pb-2">Total Contributed</th>
                  <th className="text-right pb-2">Quota / Cycle</th>
                  <th className="text-right pb-2">Outstanding</th>
                  <th className="text-right pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {members.map((m) => {
                  const hasOutstanding = m.outstandingObligation > 0n;
                  const isYou = m.wallet.toLowerCase() === address?.toLowerCase();
                  return (
                    <tr key={m.wallet} className={isYou ? 'bg-blue-900/20' : ''}>
                      <td className="py-2 font-mono text-xs text-slate-300">
                        {shortenAddr(m.wallet)}
                        {isYou && <span className="ml-2 text-blue-400 text-[10px]">you</span>}
                      </td>
                      <td className="text-right text-white">{formatAvax(m.totalContributed)} AVAX</td>
                      <td className="text-right text-white">{formatAvax(m.contributionQuota)} AVAX</td>
                      <td className={`text-right font-medium ${hasOutstanding ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {formatAvax(m.outstandingObligation)} AVAX
                      </td>
                      <td className="text-right">
                        {hasOutstanding ? (
                          <span className="text-amber-400 flex items-center justify-end gap-1"><AlertTriangle size={12} /> Behind</span>
                        ) : (
                          <span className="text-emerald-400 flex items-center justify-end gap-1"><CheckCircle size={12} /> Good</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-500 text-sm">{isDeployed ? 'No members found.' : 'Vault not deployed.'}</p>
        )}
      </div>

      <ContributionPenaltySimulator />
    </div>
  );
}

export default ContributionsPage;
