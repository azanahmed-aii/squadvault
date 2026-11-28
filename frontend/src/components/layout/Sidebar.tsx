import {
  ArrowLeftRight,
  BookOpen,
  Clock,
  Coins,
  Compass,
  FileWarning,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Scale,
  Settings,
  Shield,
  ShieldCheck,
  TrendingUp,
  Users,
  Vote,
  X,
} from 'lucide-react';
import React from 'react';
import { getNavDisplay, NAVIGATION_ITEMS, NavSection } from '../../config/navigation';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import { NavRouteId } from '../../types/squadvault';

const ROUTE_ICONS: Record<NavRouteId, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4" />,
  academy: <BookOpen className="h-4 w-4" />,
  journey: <Compass className="h-4 w-4" />,
  guardians: <Shield className="h-4 w-4" />,
  members: <Users className="h-4 w-4" />,
  governance: <Vote className="h-4 w-4" />,
  treasury: <Landmark className="h-4 w-4" />,
  contributions: <Coins className="h-4 w-4" />,
  collateral: <Lock className="h-4 w-4" />,
  marketplace: <ArrowLeftRight className="h-4 w-4" />,
  investments: <TrendingUp className="h-4 w-4" />,
  'cooling-off': <Clock className="h-4 w-4" />,
  security: <ShieldCheck className="h-4 w-4" />,
  disputes: <Scale className="h-4 w-4" />,
  exit: <LogOut className="h-4 w-4" />,
  settings: <Settings className="h-4 w-4" />,
};

const SECTIONS: NavSection[] = [
  'Overview',
  'Learn & Grow',
  'Capital & Commitments',
  'Governance & Execution',
  'Protection & Admin',
];

interface SidebarProps {
  activeRoute: NavRouteId;
  onSelectRoute: (route: NavRouteId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeRoute,
  onSelectRoute,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { mode, isBeginner } = useExperienceMode();

  const handleSelect = (id: NavRouteId) => {
    onSelectRoute(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-vault-950 border-r border-vault-border">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-vault-border px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-blue-950/50">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-50">SquadVault</div>
            <div className="text-[11px] font-medium text-slate-400">
              {isBeginner ? 'Shared Group Investing' : 'Group Treasury & Governance'}
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1 text-slate-400 hover:bg-vault-800 hover:text-slate-200 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {SECTIONS.map((section) => {
          const items = NAVIGATION_ITEMS.filter((item) => item.section === section);
          return (
            <div key={section}>
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {section}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive = item.id === activeRoute;
                  const display = getNavDisplay(item, mode);
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-blue-600/15 text-blue-300 border border-blue-500/30 shadow-sm'
                          : 'text-slate-400 border border-transparent hover:bg-vault-850 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className={
                          isActive
                            ? 'text-blue-400'
                            : 'text-slate-500 group-hover:text-slate-300'
                        }
                      >
                        {ROUTE_ICONS[item.id]}
                      </span>
                      <span className="truncate">{display.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer Guardrail Pill */}
      <div className="border-t border-vault-border p-3">
        <div className="rounded-lg border border-vault-border bg-vault-900/80 px-3 py-2.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 font-medium text-slate-300">
            <FileWarning className="h-3.5 w-3.5 text-violet-400" />
            {isBeginner ? 'Protected Group Rules' : 'Non-Custodial Protocol'}
          </div>
          <p className="mt-1 leading-relaxed text-[10px] text-slate-500">
            1 Member = 1 Vote. No single person can withdraw shared funds.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
