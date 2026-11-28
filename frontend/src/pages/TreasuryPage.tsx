import { Coins, Landmark, Lock, PieChart as PieIcon, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatEther } from 'ethers';
import { AVALANCHE_FUJI, DEFAULT_GOVERNANCE_RULES } from '../config/network';
import { useVault } from '../hooks/useVault';
import { formatAvax, shortenAddr } from '../services/blockchain/groupVault';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { DataSourceNotice } from '../components/ui/DataSourceNotice';
import { EmptyState } from '../components/ui/EmptyState';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { TreasuryFlowSimulator } from '../components/simulators/EducationalSimulators';
import { StatTile } from '../components/ui/StatTile';

const BUCKET_SCHEMA_DATA = [
  { bucket: 'Available', amount: 100 },
  { bucket: 'Single Cap', amount: DEFAULT_GOVERNANCE_RULES.maxConcentrationPercent },
  { bucket: 'Reserved', amount: 0 },
  { bucket: 'Collateral', amount: 0 },
];

export function TreasuryPage() {
  const { isDeployed, treasury, groupConfig, recentEvents } = useVault();

  const chartData = isDeployed
    ? [
        { bucket: 'Available', amount: Number(formatEther(treasury.availableCapital)) },
        { bucket: 'Reserved', amount: Number(formatEther(treasury.reservedCapital)) },
        { bucket: 'Invested', amount: Number(formatEther(treasury.investedCapital)) },
        { bucket: 'Collateral', amount: Number(formatEther(treasury.totalSecurityCollateral)) },
        { bucket: 'Max 30% Inv', amount: Number(formatEther(treasury.maxSingleInvestmentAllowed)) },
      ]
    : BUCKET_SCHEMA_DATA;

  return (
    <div className="space-y-6">
      <DataSourceNotice moduleName="Shared Treasury" />
      <HowItWorksBanner
        title="How Shared Group Funds Are Organized"
        summary="SquadVault separates your group's AVAX into distinct safety buckets so security deposits and exit payouts are never spent on investments."
        bullets={[
          'Ready to Invest (Available): Unallocated contributions ready for approved deals.',
          'Held in Review (Reserved): Funds set aside during the 24-hour Review Period.',
          'Active Investments (Invested): Capital currently deployed to whitelisted recipients.',
          'Security Deposits (Collateral): Refundable member bonds kept strictly separate.',
        ]}
        technicalNote="Max single investment is capped at maxConcentrationBps (30% default) of total pool."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile
          label="Available Capital"
          value={`${formatAvax(treasury.availableCapital, 3)} AVAX`}
          icon={<Landmark className="h-5 w-5" />}
          accent="blue"
        />
        <StatTile
          label="Reserved Capital"
          value={`${formatAvax(treasury.reservedCapital, 3)} AVAX`}
          icon={<PieIcon className="h-5 w-5" />}
          accent="violet"
        />
        <StatTile
          label="Invested Capital"
          value={`${formatAvax(treasury.investedCapital, 3)} AVAX`}
          icon={<Coins className="h-5 w-5" />}
          accent="emerald"
        />
        <StatTile
          label="Security Collateral"
          value={`${formatAvax(treasury.totalSecurityCollateral, 3)} AVAX`}
          icon={<Lock className="h-5 w-5" />}
          accent="amber"
        />
        <StatTile
          label="Obligations Due"
          value={`${formatAvax(treasury.totalOutstandingObligations, 3)} AVAX`}
          icon={<ShieldAlert className="h-5 w-5" />}
          accent="slate"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Treasury Buckets & Concentration Guardrail"
            subtitle={`Contributions and collateral are strictly isolated on-chain; max ${Math.round(groupConfig.maxConcentrationBps / 100)}% per investment`}
            icon={<Landmark className="h-4 w-4" />}
            action={<Badge tone="emerald">No Unilateral Withdrawals</Badge>}
          />
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
              <span>
                {isDeployed
                  ? 'Live Segregated Treasury Breakdown (AVAX)'
                  : 'Protocol Allocation Limits (% Reference — Not Live Balance)'}
              </span>
              <span className="font-mono text-slate-300">
                Max Single Investment:{' '}
                {isDeployed
                  ? `${formatAvax(treasury.maxSingleInvestmentAllowed, 3)} AVAX`
                  : `${Math.round(groupConfig.maxConcentrationBps / 100)}%`}
              </span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2A45" />
                  <XAxis dataKey="bucket" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} unit={isDeployed ? ' AVAX' : '%'} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A1020',
                      borderColor: '#1E2A45',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Accounting Invariants"
            subtitle="Verified before every state transition"
            icon={<Lock className="h-4 w-4" />}
          />
          <div className="p-5 space-y-3 text-xs text-slate-300">
            <div className="rounded-lg border border-vault-border bg-vault-950/70 p-3">
              <div className="font-semibold text-blue-300">Bucket Segregation</div>
              <p className="mt-1 text-slate-400">
                Security collateral can never be used to fund investment proposals.
              </p>
            </div>
            <div className="rounded-lg border border-vault-border bg-vault-950/70 p-3">
              <div className="font-semibold text-violet-300">Concentration Exception</div>
              <p className="mt-1 text-slate-400">
                Exceeding {Math.round(groupConfig.maxConcentrationBps / 100)}% requires a{' '}
                {Math.round(groupConfig.exceptionMajorityBps / 100)}%+ supermajority exception flag.
              </p>
            </div>
            <div className="rounded-lg border border-vault-border bg-vault-950/70 p-3">
              <div className="font-semibold text-emerald-300">Solvency & Vault Balance</div>
              <p className="mt-1 font-mono text-slate-300">
                Vault Native Balance: {formatAvax(treasury.vaultBalance, 4)} AVAX
              </p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="On-Chain Treasury & Event Ledger"
          subtitle="Immutable audit log queried from GroupVault.sol"
          icon={<Landmark className="h-4 w-4" />}
        />
        <div className="p-5">
          {isDeployed && recentEvents.length > 0 ? (
            <div className="space-y-2 text-xs">
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-vault-border bg-vault-950/60 px-3.5 py-2.5"
                >
                  <div>
                    <span className="font-semibold text-blue-300">{ev.eventName}</span>
                    <span className="ml-2 font-mono text-slate-400">{ev.summary}</span>
                  </div>
                  <a
                    href={`${AVALANCHE_FUJI.explorerUrl}/tx/${ev.txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[11px] text-emerald-400 hover:underline"
                  >
                    {shortenAddr(ev.txHash)} (blk #{ev.blockNumber})
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Landmark className="h-5 w-5 text-slate-400" />}
              title="On-Chain Treasury Ledger Empty"
              description="Deposits, capital reservations, investment disbursements, and exit settlements will stream from Avalanche Fuji events once GroupVault.sol is deployed."
            />
          )}
        </div>
      </Card>

      <TreasuryFlowSimulator />
    </div>
  );
}
