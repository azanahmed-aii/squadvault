import { useState } from 'react';
import { Shield, Lock, Unlock, AlertTriangle, CheckCircle, Gavel } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { formatAvax, PENALTY_STATUS_LABELS } from '../services/blockchain/groupVault';

export function CollateralPage() {
  const { currentMember, currentCycle, penalties, penaltyTiers, isDeployed, isSubmitting, actions } = useVault();
  const { address } = useWallet();
  const [depositAmt, setDepositAmt] = useState('');
  const [withdrawAmt, setWithdrawAmt] = useState('');
  const [hardshipReason, setHardshipReason] = useState('');

  const myPenalties = isDeployed && address
    ? penalties.filter((p) => p.member.toLowerCase() === address.toLowerCase())
    : [];

  const handleDepositCollateral = async () => {
    if (!depositAmt || parseFloat(depositAmt) <= 0) return;
    await actions.depositCollateral(depositAmt);
    setDepositAmt('');
  };

  const handleWithdrawExcess = async () => {
    if (!withdrawAmt || parseFloat(withdrawAmt) <= 0) return;
    await actions.withdrawExcessCollateral(withdrawAmt);
    setWithdrawAmt('');
  };

  const handleRequestHardship = async () => {
    if (!hardshipReason.trim() || !currentCycle) return;
    await actions.requestHardship(currentCycle.cycleId, hardshipReason.trim());
    setHardshipReason('');
  };

  const excessWei = currentMember
    ? currentMember.collateralBalance - currentMember.requiredCollateral - currentMember.lockedDisputeCollateral
    : 0n;

  const statTiles = [
    {
      label: 'Collateral Balance',
      value: isDeployed && currentMember ? `${formatAvax(currentMember.collateralBalance)} AVAX` : '—',
      icon: <Shield size={20} />,
      color: 'text-blue-400',
    },
    {
      label: 'Required Bond',
      value: isDeployed && currentMember ? `${formatAvax(currentMember.requiredCollateral)} AVAX` : '—',
      icon: <Lock size={20} />,
      color: 'text-purple-400',
    },
    {
      label: 'Locked (Disputes)',
      value: isDeployed && currentMember ? `${formatAvax(currentMember.lockedDisputeCollateral)} AVAX` : '—',
      icon: <Gavel size={20} />,
      color: 'text-amber-400',
    },
    {
      label: 'Excess Available',
      value: isDeployed && currentMember ? `${formatAvax(excessWei > 0n ? excessWei : 0n)} AVAX` : '—',
      icon: <Unlock size={20} />,
      color: 'text-emerald-400',
    },
  ];

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="Security Deposit (Collateral) & Hardship Protection"
        summary="Your Security Deposit is a separate refundable AVAX bond—it is never mixed with shared investment funds."
        bullets={[
          'Investments can only spend Available Capital, never your Security Deposit.',
          'Any deposit above your Required Bond (and any active dispute locks) can be withdrawn anytime.',
          'Penalties are capped at 15% and blocked when an active Hardship Request is filed.',
        ]}
        technicalNote="Segregated in _state.totalSecurityCollateral; excess unlocked via withdrawExcessCollateral()."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statTiles.map((t) => (
          <div key={t.label} className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 flex flex-col gap-2">
            <div className={t.color}>{t.icon}</div>
            <div className="text-xs text-slate-400">{t.label}</div>
            <div className="text-lg font-semibold text-white">{t.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Deposit Collateral */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
          <h2 className="text-white font-semibold flex items-center gap-2"><Shield size={18} /> Deposit Collateral</h2>
          <input
            type="number" min="0" step="0.01"
            value={depositAmt}
            onChange={(e) => setDepositAmt(e.target.value)}
            placeholder="AVAX amount"
            disabled={!isDeployed || isSubmitting}
            className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
          />
          <button
            onClick={handleDepositCollateral}
            disabled={!isDeployed || isSubmitting || !depositAmt || parseFloat(depositAmt) <= 0}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Processing…' : 'Deposit'}
          </button>
        </div>

        {/* Withdraw Excess */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
          <h2 className="text-white font-semibold flex items-center gap-2"><Unlock size={18} /> Withdraw Excess Bond</h2>
          <input
            type="number" min="0" step="0.01"
            value={withdrawAmt}
            onChange={(e) => setWithdrawAmt(e.target.value)}
            placeholder="AVAX amount"
            disabled={!isDeployed || isSubmitting}
            className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
          />
          <button
            onClick={handleWithdrawExcess}
            disabled={!isDeployed || isSubmitting || !withdrawAmt || parseFloat(withdrawAmt) <= 0}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Processing…' : 'Withdraw Excess'}
          </button>
        </div>

        {/* Request Hardship */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
          <h2 className="text-white font-semibold flex items-center gap-2"><AlertTriangle size={18} /> Request Hardship</h2>
          <textarea
            rows={3}
            value={hardshipReason}
            onChange={(e) => setHardshipReason(e.target.value)}
            placeholder="Describe your hardship circumstances…"
            disabled={!isDeployed || isSubmitting || !currentCycle}
            className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50 resize-none"
          />
          {!currentCycle && isDeployed && (
            <p className="text-xs text-amber-400">No active cycle to reference.</p>
          )}
          <button
            onClick={handleRequestHardship}
            disabled={!isDeployed || isSubmitting || !hardshipReason.trim() || !currentCycle}
            className="w-full bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Processing…' : 'Submit Hardship Request'}
          </button>
        </div>
      </div>

      {/* Penalty Tier Reference */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5">
        <h2 className="text-white font-semibold mb-4">Penalty Tier Schedule</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="text-left pb-2">Tier</th>
                <th className="text-right pb-2">Min Days Past Grace</th>
                <th className="text-right pb-2">Max Days Past Grace</th>
                <th className="text-right pb-2">Penalty Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {(isDeployed && penaltyTiers.length > 0
                ? penaltyTiers
                : [
                    { minDaysPastGrace: 1, maxDaysPastGrace: 7, penaltyBps: 500 },
                    { minDaysPastGrace: 8, maxDaysPastGrace: 14, penaltyBps: 1000 },
                    { minDaysPastGrace: 15, maxDaysPastGrace: 30, penaltyBps: 1500 },
                  ]
              ).map((t, i) => (
                <tr key={i}>
                  <td className="py-2 text-white">Tier {i + 1}</td>
                  <td className="text-right text-slate-300">{t.minDaysPastGrace}d</td>
                  <td className="text-right text-slate-300">{t.maxDaysPastGrace}d</td>
                  <td className="text-right text-amber-400">{(t.penaltyBps / 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* My Penalties */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5">
        <h2 className="text-white font-semibold mb-4 flex items-center gap-2"><Gavel size={18} /> My Penalties</h2>
        {!isDeployed ? (
          <p className="text-slate-500 text-sm">Vault not deployed.</p>
        ) : myPenalties.length === 0 ? (
          <p className="text-emerald-400 text-sm flex items-center gap-2"><CheckCircle size={14} /> No penalties on record.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 border-b border-slate-700">
                  <th className="text-left pb-2">ID</th>
                  <th className="text-right pb-2">Cycle</th>
                  <th className="text-right pb-2">Rate</th>
                  <th className="text-right pb-2">Amount</th>
                  <th className="text-right pb-2">Status</th>
                  <th className="text-right pb-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {myPenalties.map((p) => {
                  const now = Math.floor(Date.now() / 1000);
                  const canFinalize = p.status === 0 && now > p.disputeWindowEnd;
                  return (
                    <tr key={p.id}>
                      <td className="py-2 font-mono text-xs text-slate-400">#{p.id}</td>
                      <td className="text-right text-white">Cycle {p.cycleId}</td>
                      <td className="text-right text-slate-300">{(p.penaltyBps / 100).toFixed(2)}%</td>
                      <td className="text-right text-white">{formatAvax(p.penaltyAmount)} AVAX</td>
                      <td className="text-right">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${p.status === 0 ? 'bg-amber-900/50 text-amber-300' : 'bg-slate-700 text-slate-300'}`}>
                          {PENALTY_STATUS_LABELS[p.status] ?? `Status ${p.status}`}
                        </span>
                      </td>
                      <td className="text-right">
                        {canFinalize ? (
                          <button
                            onClick={() => actions.finalizePenalty(p.id)}
                            disabled={isSubmitting}
                            className="text-xs bg-purple-700 hover:bg-purple-600 text-white px-3 py-1 rounded-lg disabled:opacity-40 transition-colors"
                          >
                            Finalize
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default CollateralPage;
