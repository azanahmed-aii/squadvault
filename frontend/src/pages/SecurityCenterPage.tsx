import { Shield, Lock, Unlock, RefreshCw, AlertTriangle, Users } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { shortenAddr } from '../services/blockchain/groupVault';

function formatRelativeUnix(unixSeconds: number): string {
  const diff = Math.floor(Date.now() / 1000) - unixSeconds;
  if (diff < 60) return `${Math.max(0, diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function SecurityCenterPage() {
  const {
    members,
    groupConfig,
    paused,
    currentMember,
    isDeployed,
    isSubmitting,
    actions,
  } = useVault();

  const guardians = isDeployed ? members.filter((m) => m.isGuardian && m.isActive) : [];
  const now = Math.floor(Date.now() / 1000);
  const canStartReactivation =
    isDeployed &&
    groupConfig.lastActivityAt > 0 &&
    now >= groupConfig.lastActivityAt + groupConfig.inactivityThreshold &&
    groupConfig.reactivationDeadline === 0 &&
    !groupConfig.dissolved;
  const inReactivationWindow =
    isDeployed && groupConfig.reactivationDeadline > 0 && now <= groupConfig.reactivationDeadline;

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="Safety & Pause Controls (Zero Admin Withdrawal)"
        summary="Safety Guardians can vote together to pause the vault in an emergency, and anyone can trigger inactivity protection if the group goes silent."
        bullets={[
          'Guardians can ONLY pause or unpause—they cannot withdraw or move any funds.',
          'Pausing requires reaching the configured Guardian threshold.',
          'After 60 days of inactivity, a 14-day reactivation window protects against stranded funds.',
        ]}
        technicalNote="approveGuardianPause() + startReactivationWindow() + reactivateGroup()."
      />

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">Vault Pause Status</div>
          <div className={`text-lg font-semibold flex items-center gap-2 ${paused ? 'text-red-400' : 'text-emerald-400'}`}>
            {paused ? <Lock size={18} /> : <Unlock size={18} />}
            {isDeployed ? (paused ? 'PAUSED' : 'Active') : '—'}
          </div>
        </div>
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">Guardian Threshold</div>
          <div className="text-lg font-semibold text-white">
            {isDeployed ? `${groupConfig.guardianThreshold} approvals` : '—'}
          </div>
        </div>
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">Last Activity</div>
          <div className="text-lg font-semibold text-white">
            {isDeployed && groupConfig.lastActivityAt > 0
              ? formatRelativeUnix(groupConfig.lastActivityAt)
              : '—'}
          </div>
        </div>
      </div>

      {/* Guardian Pause Controls */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
        <h2 className="text-white font-semibold flex items-center gap-2">
          <Shield size={18} className="text-blue-400" /> Guardian Multi-Sig Pause
        </h2>
        <p className="text-xs text-slate-400">
          Guardians can vote to pause or unpause the vault when {isDeployed ? groupConfig.guardianThreshold : 'N'} guardian
          approvals are reached.
        </p>
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={() => actions.approveGuardianPause(true)}
            disabled={!isDeployed || isSubmitting || !currentMember?.isGuardian || paused}
            className="bg-red-700 hover:bg-red-600 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
          >
            <Lock size={15} /> Approve Emergency Pause
          </button>
          <button
            onClick={() => actions.approveGuardianPause(false)}
            disabled={!isDeployed || isSubmitting || !currentMember?.isGuardian || !paused}
            className="bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
          >
            <Unlock size={15} /> Approve Unpause
          </button>
        </div>
        {isDeployed && !currentMember?.isGuardian && (
          <p className="text-xs text-amber-400">Your connected wallet is not currently a Guardian.</p>
        )}
      </div>

      {/* Guardian Roster */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
        <h2 className="text-white font-semibold flex items-center gap-2">
          <Users size={18} /> Active Guardians ({guardians.length})
        </h2>
        {!isDeployed ? (
          <p className="text-slate-500 text-sm">Vault not deployed.</p>
        ) : guardians.length === 0 ? (
          <p className="text-slate-500 text-sm">No active guardians configured.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {guardians.map((g) => (
              <div key={g.wallet} className="border border-slate-700 rounded-lg p-3 bg-slate-900/40 flex justify-between items-center">
                <div>
                  <div className="text-sm font-medium text-white">{g.displayName}</div>
                  <div className="text-xs font-mono text-slate-400">{shortenAddr(g.wallet)}</div>
                </div>
                <span className="text-xs bg-blue-900/50 text-blue-300 px-2 py-0.5 rounded-full">
                  Reliability {g.reliabilityScore}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inactivity & Reactivation */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
        <h2 className="text-white font-semibold flex items-center gap-2">
          <AlertTriangle size={18} className="text-amber-400" /> Inactivity & Reactivation Window
        </h2>
        {isDeployed ? (
          <>
            <dl className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Inactivity Threshold</dt>
                <dd className="text-white font-medium">{Math.round(groupConfig.inactivityThreshold / 86400)} days</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Reactivation Window</dt>
                <dd className="text-white font-medium">{Math.round(groupConfig.reactivationWindow / 86400)} days</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Reactivation Deadline</dt>
                <dd className="text-white font-medium">
                  {groupConfig.reactivationDeadline > 0
                    ? new Date(groupConfig.reactivationDeadline * 1000).toLocaleString()
                    : 'Not triggered'}
                </dd>
              </div>
            </dl>
            <div className="flex gap-3 pt-2 flex-wrap">
              <button
                onClick={() => actions.startReactivationWindow()}
                disabled={!canStartReactivation || isSubmitting}
                className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Start Reactivation Window
              </button>
              <button
                onClick={() => actions.reactivateGroup()}
                disabled={!inReactivationWindow || isSubmitting}
                className="bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <RefreshCw size={13} /> Reactivate Group
              </button>
            </div>
          </>
        ) : (
          <p className="text-slate-500 text-sm">Vault not deployed.</p>
        )}
      </div>
    </div>
  );
}

export default SecurityCenterPage;
