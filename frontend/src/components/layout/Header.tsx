import { AlertTriangle, CheckCircle2, GraduationCap, LogOut, Menu, RefreshCw, SlidersHorizontal, Wallet } from 'lucide-react';
import { AVALANCHE_FUJI, CONTRACT_CONFIG } from '../../config/network';
import { getNavDisplay, NAVIGATION_ITEMS } from '../../config/navigation';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import { useWallet } from '../../hooks/useWallet';
import { shortenAddress } from '../../services/blockchain/wallet';
import { NavRouteId } from '../../types/squadvault';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface HeaderProps {
  activeRoute: NavRouteId;
  onOpenMobileNav: () => void;
}

export function Header({ activeRoute, onOpenMobileNav }: HeaderProps) {
  const {
    address,
    chainId,
    balanceAvax,
    walletProviderName,
    isConnecting,
    isSwitchingNetwork,
    isOnFuji,
    connect,
    disconnect,
    switchToFuji,
  } = useWallet();
  const { mode, setMode } = useExperienceMode();

  const currentNav = NAVIGATION_ITEMS.find((item) => item.id === activeRoute);
  const display = currentNav
    ? getNavDisplay(currentNav, mode)
    : { label: 'SquadVault', subtitle: '' };

  return (
    <header className="sticky top-0 z-30 border-b border-vault-border bg-vault-950/90 px-4 py-3.5 backdrop-blur-md sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileNav}
            className="rounded-lg border border-vault-border bg-vault-900 p-2 text-slate-300 hover:bg-vault-800 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-slate-50 sm:text-lg">
                {display.label}
              </h1>
              <Badge tone={CONTRACT_CONFIG.isDeployed ? 'emerald' : 'amber'}>
                {CONTRACT_CONFIG.isDeployed ? 'Fuji Testnet' : 'Preview Mode'}
              </Badge>
            </div>
            {display.subtitle && (
              <p className="hidden text-xs text-slate-400 sm:block">{display.subtitle}</p>
            )}
          </div>
        </div>

        {/* Mode Toggle, Network & Wallet Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Beginner / Advanced Toggle */}
          <div
            className="inline-flex items-center rounded-lg border border-vault-border bg-vault-900 p-0.5 text-[11px]"
            role="group"
            aria-label="Interface complexity mode"
          >
            <button
              type="button"
              onClick={() => setMode('beginner')}
              aria-pressed={mode === 'beginner'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                mode === 'beginner'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GraduationCap className="h-3 w-3" />
              Beginner
            </button>
            <button
              type="button"
              onClick={() => setMode('advanced')}
              aria-pressed={mode === 'advanced'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                mode === 'advanced'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              Advanced
            </button>
          </div>

          {/* Network Indicator */}
          {address ? (
            isOnFuji ? (
              <Badge tone="emerald">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Avalanche Fuji ({AVALANCHE_FUJI.chainId})
              </Badge>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                loading={isSwitchingNetwork}
                onClick={switchToFuji}
                icon={<AlertTriangle className="h-3.5 w-3.5 text-amber-400" />}
                className="border-amber-500/40 text-amber-200 hover:bg-amber-500/10"
              >
                {chainId ? `Wrong Network (${chainId}) · Switch to Fuji` : 'Switch to Fuji'}
              </Button>
            )
          ) : (
            <Badge tone="blue">Testnet: Fuji (43113)</Badge>
          )}

          {/* Wallet Connection */}
          {address ? (
            <div className="flex items-center gap-2 rounded-lg border border-vault-border bg-vault-900 px-3 py-1.5 text-xs">
              <div className="flex flex-col text-right">
                <span className="font-mono font-medium text-slate-100">
                  {shortenAddress(address)}
                </span>
                <span className="text-[10px] text-slate-400">
                  {walletProviderName ?? 'Wallet'} ·{' '}
                  <span className="font-mono text-emerald-400">
                    {balanceAvax ?? '0.0000'} AVAX
                  </span>
                </span>
              </div>
              <button
                onClick={disconnect}
                title="Disconnect wallet session"
                aria-label="Disconnect wallet"
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-vault-800 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              loading={isConnecting}
              onClick={connect}
              icon={isConnecting ? <RefreshCw className="h-3.5 w-3.5" /> : <Wallet className="h-3.5 w-3.5" />}
            >
              Connect Wallet
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
