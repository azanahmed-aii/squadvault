import { Info, ShieldAlert } from 'lucide-react';
import { useVault } from '../../hooks/useVault';

interface DataSourceNoticeProps {
  moduleName: string;
}

export function DataSourceNotice({ moduleName }: DataSourceNoticeProps) {
  const { isDeployed, paused, groupConfig } = useVault();

  if (isDeployed) {
    if (paused) {
      return (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          <span>
            <strong>Emergency Pause Active ({moduleName}):</strong> Multi-guardian pause is
            currently engaged. Fund disbursements and new proposals are halted until guardians
            approve unpause.
          </span>
          <span className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-mono text-[11px]">
            PAUSED
          </span>
        </div>
      );
    }
    if (groupConfig.dissolved) {
      return (
        <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
          <span>
            <strong>Group Dissolved ({moduleName}):</strong> GroupVault has entered dissolution
            mode. Members can claim pro-rata capital and security collateral in Member Exit.
          </span>
          <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px]">
            DISSOLVED
          </span>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-blue-500/25 bg-blue-950/25 px-4 py-3 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400 sm:mt-0" />
        <div>
          <span className="font-semibold text-blue-200">
            Preview Mode — Contract Address Not Bound ({moduleName}):
          </span>{' '}
          <span className="font-mono text-slate-200">GroupVault.sol</span> ABI and ethers.js v6
          client are wired and ready. Deploy to Avalanche Fuji (or bind a deployed address in
          Settings) to stream live on-chain state and execute transactions.
        </div>
      </div>
      <div className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] text-amber-300">
        <ShieldAlert className="h-3.5 w-3.5" />
        Awaiting Address
      </div>
    </div>
  );
}
