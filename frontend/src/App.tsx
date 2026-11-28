import { useState } from 'react';
import { SquadVaultGuide } from './components/assistant/SquadVaultGuide';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { ToastContainer } from './components/layout/ToastContainer';
import { ExperienceModeProvider } from './hooks/useExperienceMode';
import { VaultProvider } from './hooks/useVault';
import { WalletProvider } from './hooks/useWallet';
import { AcademyPage } from './pages/AcademyPage';
import { CollateralPage } from './pages/CollateralPage';
import { ContributionsPage } from './pages/ContributionsPage';
import { CoolingOffPage } from './pages/CoolingOffPage';
import { DashboardPage } from './pages/DashboardPage';
import { DisputesPage } from './pages/DisputesPage';
import { GovernancePage } from './pages/GovernancePage';
import { GuardianGuidePage } from './pages/GuardianGuidePage';
import { InvestmentsPage } from './pages/InvestmentsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { MemberExitPage } from './pages/MemberExitPage';
import { MembershipJourneyPage } from './pages/MembershipJourneyPage';
import { MembersPage } from './pages/MembersPage';
import { SecurityCenterPage } from './pages/SecurityCenterPage';
import { SettingsPage } from './pages/SettingsPage';
import { TreasuryPage } from './pages/TreasuryPage';
import { NavRouteId } from './types/squadvault';

function SquadVaultShell() {
  const [activeRoute, setActiveRoute] = useState<NavRouteId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveRoute} />;
      case 'academy':
        return <AcademyPage onNavigate={setActiveRoute} />;
      case 'journey':
        return <MembershipJourneyPage onNavigate={setActiveRoute} />;
      case 'guardians':
        return <GuardianGuidePage onNavigate={setActiveRoute} />;
      case 'members':
        return <MembersPage />;
      case 'governance':
        return <GovernancePage />;
      case 'treasury':
        return <TreasuryPage />;
      case 'contributions':
        return <ContributionsPage />;
      case 'collateral':
        return <CollateralPage />;
      case 'marketplace':
        return <MarketplacePage />;
      case 'investments':
        return <InvestmentsPage />;
      case 'cooling-off':
        return <CoolingOffPage />;
      case 'security':
        return <SecurityCenterPage />;
      case 'disputes':
        return <DisputesPage />;
      case 'exit':
        return <MemberExitPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#060A14] text-slate-100">
      <Sidebar
        activeRoute={activeRoute}
        onSelectRoute={setActiveRoute}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeRoute={activeRoute}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {renderPage()}
        </main>
      </div>

      <SquadVaultGuide activeRoute={activeRoute} onNavigate={setActiveRoute} />
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <ExperienceModeProvider>
      <WalletProvider>
        <VaultProvider>
          <SquadVaultShell />
        </VaultProvider>
      </WalletProvider>
    </ExperienceModeProvider>
  );
}

export default App;
