import { LogOut, CheckCircle, AlertTriangle, Coins } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { formatAvax } from '../services/blockchain/groupVault';

export function MemberExitPage() {
  const {
    exitSettlement,
    currentMember,
    groupConfig,
    isDeployed,
    isSubmitting,
    actions,
  } = useVault();
  const { address } = useWallet();

  const now = Math.floor(Date.now() / 1000);
  const canDissolveByInactivity =
    isDeployed &&
    !groupConfig.dissolved &&
    groupConfig.reactivationDeadline > 0 &&
    now > groupConfig.reactivationDeadline;

  const canClaimLiquid =
    isDeployed &&
    exitSettlement &&
    exitSettlement.claimedAmount < exitSettlement.liquidEntitlement + exitSettlement.collateralReturned;

  const canClaimIlliquid =
    isDeployed && exitSettlement && exitSettlement.illiquidReservedShare > 0n && address;

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="Leaving the Group & Claiming Your Share"
        summary="Members can exit cleanly at any time, receive their refundable security deposit, and claim both liquid and illiquid shares."
        bullets={[
          'Any unpaid liabilities are deducted automatically from your settlement.',
          'Your available liquid share and security deposit can be claimed immediately.',
          'If part of your share is in active investments, you can claim it as those investments return.',
        ]}
        technicalNote="requestExit(), claimExitSettlement(), claimIlliquidExitShare(), and claimDissolutionShare()."
      />

      {/* Live Position Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Contributed',
            value: isDeployed && currentMember ? `${formatAvax(currentMember.totalContributed)} AVAX` : '—',
          },
          {
            label: 'Collateral Balance',
            value: isDeployed && currentMember ? `${formatAvax(currentMember.collateralBalance)} AVAX` : '—',
          },
          {
            label: 'Outstanding Liabilities',
            value: isDeployed && currentMember ? `${formatAvax(currentMember.outstandingObligation)} AVAX` : '—',
          },
          {
            label: 'Allocated Investments',
            value: isDeployed && currentMember ? `${formatAvax(currentMember.allocatedInvestmentCapital)} AVAX` : '—',
          },
        ].map((tile) => (
          <div key={tile.label} className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-400">{tile.label}</div>
            <div className="text-lg font-semibold text-white">{tile.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Voluntary Exit */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <LogOut size={18} className="text-amber-400" /> Voluntary Exit Settlement
          </h2>

          {isDeployed && exitSettlement && exitSettlement.requestedAt > 0 ? (
            <dl className="space-y-2 text-sm">
              {[
                ['Liquid Entitlement', `${formatAvax(exitSettlement.liquidEntitlement)} AVAX`],
                ['Collateral Returned', `${formatAvax(exitSettlement.collateralReturned)} AVAX`],
                ['Deducted Liabilities', `${formatAvax(exitSettlement.deductedLiabilities)} AVAX`],
                ['Illiquid Reserved Share', `${formatAvax(exitSettlement.illiquidReservedShare)} AVAX`],
                ['Claimed So Far', `${formatAvax(exitSettlement.claimedAmount)} AVAX`],
                ['Settled', exitSettlement.settled ? 'Yes' : 'Pending'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-slate-400">{k}</dt>
                  <dd className="text-white font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-slate-400">
              {isDeployed
                ? 'No exit request on record for your connected wallet.'
                : 'Connect to a deployed vault to inspect your exit settlement.'}
            </p>
          )}

          <div className="flex gap-2 flex-wrap pt-2">
            <button
              onClick={() => actions.requestExit()}
              disabled={!isDeployed || isSubmitting || !currentMember?.isActive || currentMember?.exiting}
              className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Request Member Exit
            </button>
            <button
              onClick={() => actions.claimExitSettlement()}
              disabled={!canClaimLiquid || isSubmitting}
              className="bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <CheckCircle size={13} /> Claim Exit Settlement
            </button>
            <button
              onClick={() => address && actions.claimIlliquidExitShare(address)}
              disabled={!canClaimIlliquid || isSubmitting}
              className="bg-blue-700 hover:bg-blue-600 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <Coins size={13} /> Claim Illiquid Share
            </button>
          </div>
        </div>

        {/* Group Dissolution */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <AlertTriangle size={18} className="text-red-400" /> Group Dissolution
          </h2>
          <p className="text-xs text-slate-400">
            Status:{' '}
            <span className={groupConfig.dissolved ? 'text-red-400 font-medium' : 'text-emerald-400 font-medium'}>
              {isDeployed ? (groupConfig.dissolved ? 'Dissolved' : 'Active') : '—'}
            </span>
          </p>
          <p className="text-xs text-slate-400">
            If a reactivation window expires without reactivation, any member can trigger inactivity dissolution and
            claim their pro-rata share.
          </p>
          <div className="flex gap-2 flex-wrap pt-2">
            <button
              onClick={() => actions.triggerInactivityDissolution()}
              disabled={!canDissolveByInactivity || isSubmitting}
              className="bg-red-700 hover:bg-red-600 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Trigger Inactivity Dissolution
            </button>
            <button
              onClick={() => actions.claimDissolutionShare()}
              disabled={!isDeployed || !groupConfig.dissolved || isSubmitting}
              className="bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Claim Dissolution Share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
