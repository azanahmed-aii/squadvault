import { useState } from 'react';
import { ShoppingBag, PlusCircle, XCircle, CheckCircle, RefreshCw } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { ARRANGEMENT_LABELS, formatAvax, shortenAddr } from '../services/blockchain/groupVault';

export function MarketplacePage() {
  const { offers, isDeployed, isSubmitting, actions } = useVault();
  const { address } = useWallet();

  const [form, setForm] = useState({
    beneficiary: '',
    arrangementType: 0,
    amount: '',
    conditions: '',
    terms: '',
    repaymentDeadline: '',
  });
  const [repayAmounts, setRepayAmounts] = useState<Record<number, string>>({});

  const handlePublish = async () => {
    const deadline = form.repaymentDeadline
      ? Math.floor(new Date(form.repaymentDeadline).getTime() / 1000)
      : 0;
    await actions.createMarketplaceOffer(
      form.beneficiary,
      form.arrangementType,
      form.amount,
      form.conditions,
      form.terms,
      deadline,
    );
    setForm({ beneficiary: '', arrangementType: 0, amount: '', conditions: '', terms: '', repaymentDeadline: '' });
  };

  const activeOffers = isDeployed ? offers.filter((o) => !o.cancelled) : [];

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="Voluntary Help & Temporary Advances"
        summary="Members can voluntarily help teammates with temporary advances or extra contributions—nobody is ever forced to cover another person's commitment."
        bullets={[
          'Temporary Advance: One member spots another member’s cycle amount with explicit repayment terms.',
          'Additional Contribution / Voluntary Transfer: Separate arrangements with clear conditions.',
          'Offers must be voluntarily accepted by the counterparty and can be cancelled if unaccepted.',
        ]}
        technicalNote="Escrowed in _state.marketplaceEscrow via createMarketplaceOffer() / acceptMarketplaceOffer()."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Publish Offer */}
        <div className="lg:col-span-1 bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
          <h2 className="text-white font-semibold flex items-center gap-2"><PlusCircle size={18} /> Publish Offer</h2>
          {!isDeployed && <p className="text-xs text-amber-400">Connect to a deployed vault to create offers.</p>}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Beneficiary Address</label>
            <input
              value={form.beneficiary} onChange={(e) => setForm({ ...form, beneficiary: e.target.value })}
              placeholder="0x…"
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Arrangement Type</label>
            <select
              value={form.arrangementType}
              onChange={(e) => setForm({ ...form, arrangementType: Number(e.target.value) })}
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
            >
              {ARRANGEMENT_LABELS.map((label, idx) => (
                <option key={label} value={idx}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount (AVAX)</label>
            <input
              type="number" min="0" step="0.01"
              value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="e.g. 2.5"
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Conditions</label>
            <textarea rows={2} value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })}
              placeholder="Conditions…" disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50 resize-none" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Terms</label>
            <textarea rows={2} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })}
              placeholder="Terms…" disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50 resize-none" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Repayment Deadline</label>
            <input type="date" value={form.repaymentDeadline}
              onChange={(e) => setForm({ ...form, repaymentDeadline: e.target.value })}
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50" />
          </div>
          <button
            onClick={handlePublish}
            disabled={!isDeployed || isSubmitting || !form.beneficiary || !form.amount}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Processing…' : 'Publish Offer'}
          </button>
        </div>

        {/* Active Offers List */}
        <div className="lg:col-span-2 bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2"><ShoppingBag size={18} /> Active Offers</h2>
          {!isDeployed ? (
            <p className="text-slate-500 text-sm">Vault not deployed.</p>
          ) : activeOffers.length === 0 ? (
            <p className="text-slate-500 text-sm">No active offers.</p>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {activeOffers.map((o) => {
                const isOwn = o.offeror.toLowerCase() === address?.toLowerCase();
                const isOpen = !o.accepted;
                const isAdvance = o.arrangementType === 0;
                return (
                  <div key={o.id} className="border border-slate-700 rounded-lg p-4 space-y-2 bg-slate-900/40">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-slate-400">#{o.id}</span>
                        <span className="ml-2 text-xs bg-blue-900/50 text-blue-300 px-2 py-0.5 rounded-full">
                          {ARRANGEMENT_LABELS[o.arrangementType] ?? `Type ${o.arrangementType}`}
                        </span>
                        {isOwn && <span className="ml-2 text-xs text-purple-400">your offer</span>}
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${isOpen ? 'bg-emerald-900/50 text-emerald-300' : o.fulfilled ? 'bg-slate-700 text-slate-300' : 'bg-amber-900/50 text-amber-300'}`}>
                        {isOpen ? 'Open' : o.fulfilled ? 'Fulfilled' : 'Accepted'}
                      </span>
                    </div>
                    <div className="text-sm text-white font-medium">{formatAvax(o.amount)} AVAX</div>
                    <div className="text-xs text-slate-400 truncate">
                      Offeror: {shortenAddr(o.offeror)} → Beneficiary: {shortenAddr(o.beneficiary)}
                    </div>

                    <div className="flex gap-2 flex-wrap pt-1">
                      {isOpen && !isOwn && (
                        <button
                          onClick={() => actions.acceptMarketplaceOffer(o.id)}
                          disabled={isSubmitting}
                          className="text-xs bg-emerald-700 hover:bg-emerald-600 text-white px-3 py-1 rounded-lg disabled:opacity-40 transition-colors flex items-center gap-1"
                        >
                          <CheckCircle size={12} /> Accept
                        </button>
                      )}
                      {isOpen && isOwn && (
                        <button
                          onClick={() => actions.cancelMarketplaceOffer(o.id)}
                          disabled={isSubmitting}
                          className="text-xs bg-red-800 hover:bg-red-700 text-white px-3 py-1 rounded-lg disabled:opacity-40 transition-colors flex items-center gap-1"
                        >
                          <XCircle size={12} /> Cancel
                        </button>
                      )}
                      {o.accepted && !o.fulfilled && isAdvance && (
                        <div className="flex gap-1 items-center">
                          <input
                            type="number" min="0" step="0.01"
                            value={repayAmounts[o.id] ?? ''}
                            onChange={(e) => setRepayAmounts((prev) => ({ ...prev, [o.id]: e.target.value }))}
                            placeholder="AVAX"
                            className="w-20 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                          />
                          <button
                            onClick={() => actions.repayMarketplaceAdvance(o.id, repayAmounts[o.id] ?? '0')}
                            disabled={isSubmitting || !repayAmounts[o.id]}
                            className="text-xs bg-blue-700 hover:bg-blue-600 text-white px-3 py-1 rounded-lg disabled:opacity-40 transition-colors flex items-center gap-1"
                          >
                            <RefreshCw size={12} /> Repay
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MarketplacePage;
