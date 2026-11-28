import { Settings, Sliders, CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { DEPLOYMENT_INFO } from '../config/deployments';
import { shortenAddr } from '../services/blockchain/groupVault';

export function SettingsPage() {
  const {
    vaultAddress,
    setCustomVaultAddress,
    groupConfig,
    penaltyTiers,
    isDeployed,
    isLoading,
    refreshVault,
  } = useVault();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <button
          onClick={() => refreshVault()}
          disabled={!isDeployed || isLoading}
          className="bg-vault-900 hover:bg-vault-800 border border-vault-border text-white text-xs font-medium px-3 py-2 rounded-lg flex items-center gap-1.5 disabled:opacity-40"
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} /> Sync On-Chain
        </button>
      </div>

      {/* Vault Contract Connection */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <Settings size={18} /> GroupVault Contract Address
          </h2>
          {isDeployed ? (
            <span className="text-xs bg-emerald-900/50 text-emerald-300 px-2.5 py-1 rounded-full flex items-center gap-1">
              <CheckCircle size={12} /> Connected
            </span>
          ) : (
            <span className="text-xs bg-amber-900/50 text-amber-300 px-2.5 py-1 rounded-full flex items-center gap-1">
              <AlertTriangle size={12} /> Not Deployed / Unset
            </span>
          )}
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Active Vault Address (Fuji C-Chain 43113)</label>
          <input
            value={vaultAddress}
            onChange={(e) => setCustomVaultAddress(e.target.value.trim())}
            placeholder="0x..."
            className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-400 pt-1">
          <div>
            Network: <span className="text-white">{DEPLOYMENT_INFO.network} ({DEPLOYMENT_INFO.chainId})</span>
          </div>
          <div>
            Artifact Deployer:{' '}
            <span className="text-white font-mono">
              {DEPLOYMENT_INFO.deployer ? shortenAddr(DEPLOYMENT_INFO.deployer) : 'Pending'}
            </span>
          </div>
          <div>
            Deployed At: <span className="text-white">{DEPLOYMENT_INFO.deployedAt || 'Pending'}</span>
          </div>
        </div>
      </div>

      {/* Live Governance Parameters */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
        <h2 className="text-white font-semibold flex items-center gap-2">
          <Sliders size={18} /> Live Governance Parameters
        </h2>
        {!isDeployed ? (
          <p className="text-slate-500 text-sm">Enter a deployed GroupVault address above to load parameters.</p>
        ) : (
          <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            {[
              ['Group Name', groupConfig.groupName || '—'],
              ['Founder', groupConfig.founder ? shortenAddr(groupConfig.founder) : '—'],
              ['Cycle Duration', `${Math.round(groupConfig.cycleDuration / 86400)} days`],
              ['Contribution Window', `${Math.round(groupConfig.contributionWindow / 86400)} days`],
              ['Grace Period', `${Math.round(groupConfig.gracePeriod / 86400)} days`],
              ['Voting Maturity', `${Math.round(groupConfig.votingMaturityPeriod / 86400)} days`],
              ['Cooling-Off Duration', `${Math.round(groupConfig.coolingOffDuration / 3600)} hours`],
              ['Quorum', `${(groupConfig.quorumBps / 100).toFixed(1)}%`],
              ['Concentration Exception', `${(groupConfig.exceptionMajorityBps / 100).toFixed(1)}%`],
              ['Max Single Concentration', `${(groupConfig.maxConcentrationBps / 100).toFixed(1)}%`],
              ['Max Penalty Cap', `${(groupConfig.maxPenaltyBps / 100).toFixed(1)}%`],
              ['Guardian Threshold', `${groupConfig.guardianThreshold}`],
            ].map(([k, v]) => (
              <div key={k} className="bg-slate-900/50 border border-slate-700/70 rounded-lg p-3">
                <dt className="text-xs text-slate-400">{k}</dt>
                <dd className="text-white font-medium mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/* Live Penalty Tiers */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
        <h2 className="text-white font-semibold">On-Chain Penalty Tiers</h2>
        {!isDeployed ? (
          <p className="text-slate-500 text-sm">Vault not deployed.</p>
        ) : penaltyTiers.length === 0 ? (
          <p className="text-slate-500 text-sm">No penalty tiers configured.</p>
        ) : (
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
                {penaltyTiers.map((t, idx) => (
                  <tr key={idx}>
                    <td className="py-2 text-white">Tier {idx + 1}</td>
                    <td className="text-right text-slate-300">{t.minDaysPastGrace}d</td>
                    <td className="text-right text-slate-300">{t.maxDaysPastGrace}d</td>
                    <td className="text-right text-amber-400 font-medium">{(t.penaltyBps / 100).toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
