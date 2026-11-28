import { useState } from 'react';
import { Scale, PlusCircle, CheckCircle, XCircle, RotateCcw } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import {
  DISPUTE_CATEGORY_LABELS,
  DISPUTE_STATUS_LABELS,
  formatAvax,
  shortenAddr,
} from '../services/blockchain/groupVault';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { MembershipLevel } from '../types/squadvault';

export function DisputesPage() {
  const { disputes, currentMember, isDeployed, isSubmitting, actions } = useVault();
  const { address } = useWallet();

  const [form, setForm] = useState({
    category: 0,
    subjectMember: '',
    referenceId: '0',
    evidenceHash: '',
  });
  const [resolutionNotes, setResolutionNotes] = useState<Record<number, string>>({});
  const [appealEvidence, setAppealEvidence] = useState<Record<number, string>>({});

  const handleOpenDispute = async () => {
    if (!form.subjectMember.trim()) return;
    await actions.openDispute(
      form.category,
      form.subjectMember.trim(),
      Number(form.referenceId) || 0,
      form.evidenceHash.trim(),
    );
    setForm({ category: 0, subjectMember: '', referenceId: '0', evidenceHash: '' });
  };

  const canResolve =
    currentMember && currentMember.isActive && currentMember.level >= MembershipLevel.Established;

  const now = Math.floor(Date.now() / 1000);

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="How Disputes & Appeals Work"
        summary="If you believe a penalty, reputation change, or decision was unfair, you can open a formal dispute for conflict-free review."
        bullets={[
          'Only unconflicted Established or Veteran members can resolve disputes.',
          'Opening a dispute temporarily locks a small dispute bond to discourage spam.',
          'If a dispute is denied, you may submit one appeal before the appeal deadline.',
        ]}
        technicalNote="openDispute(), resolveDispute(), and appealDispute() enforce conflict-of-interest checks."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Submit Dispute */}
        <div className="lg:col-span-1 bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-3">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <PlusCircle size={18} /> Submit Dispute
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: Number(e.target.value) })}
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
            >
              {DISPUTE_CATEGORY_LABELS.map((label, idx) => (
                <option key={label} value={idx}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Subject Member Address</label>
            <input
              value={form.subjectMember}
              onChange={(e) => setForm({ ...form, subjectMember: e.target.value })}
              placeholder="0x..."
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Reference ID (Penalty / Cycle / Proposal #)</label>
            <input
              type="number"
              min="0"
              value={form.referenceId}
              onChange={(e) => setForm({ ...form, referenceId: e.target.value })}
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Evidence Hash / URI</label>
            <input
              value={form.evidenceHash}
              onChange={(e) => setForm({ ...form, evidenceHash: e.target.value })}
              placeholder="ipfs://..."
              disabled={!isDeployed || isSubmitting}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          </div>
          <button
            onClick={handleOpenDispute}
            disabled={!isDeployed || isSubmitting || !form.subjectMember.trim()}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Submitting…' : 'Open Dispute'}
          </button>
        </div>

        {/* Disputes List */}
        <div className="lg:col-span-2 bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2">
            <Scale size={18} /> On-Chain Disputes ({isDeployed ? disputes.length : 0})
          </h2>
          {!isDeployed ? (
            <p className="text-slate-500 text-sm">Vault not deployed.</p>
          ) : disputes.length === 0 ? (
            <p className="text-slate-500 text-sm">No disputes recorded.</p>
          ) : (
            <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
              {disputes.map((d) => {
                const isOpen = d.status === 0 || d.status === 1;
                const isRejected = d.status === 3;
                const isParticipant =
                  address &&
                  (d.initiator.toLowerCase() === address.toLowerCase() ||
                    d.subjectMember.toLowerCase() === address.toLowerCase());
                const canAppeal = isRejected && !d.appealed && isParticipant && now <= d.appealDeadline;

                return (
                  <div key={d.id} className="border border-slate-700 rounded-lg p-4 space-y-2 bg-slate-900/40">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-400">#{d.id}</span>
                        <span className="text-xs bg-blue-900/50 text-blue-300 px-2 py-0.5 rounded-full">
                          {DISPUTE_CATEGORY_LABELS[d.category] ?? `Cat ${d.category}`}
                        </span>
                        <span className="text-xs text-slate-400">Ref #{d.referenceId}</span>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-200">
                        {DISPUTE_STATUS_LABELS[d.status] ?? `Status ${d.status}`}
                      </span>
                    </div>

                    <div className="text-xs text-slate-300">
                      Initiator: <span className="font-mono">{shortenAddr(d.initiator)}</span> · Subject:{' '}
                      <span className="font-mono">{shortenAddr(d.subjectMember)}</span> · Locked:{' '}
                      {formatAvax(d.lockedAmount)} AVAX
                    </div>
                    {d.evidenceHash && (
                      <div className="text-xs text-slate-400 font-mono truncate">Evidence: {d.evidenceHash}</div>
                    )}
                    {d.resolutionNote && (
                      <div className="text-xs text-slate-300 italic">Resolution: {d.resolutionNote}</div>
                    )}

                    {/* Resolve */}
                    {isOpen && canResolve && !isParticipant && (
                      <div className="pt-2 border-t border-slate-700/70 space-y-2">
                        <input
                          value={resolutionNotes[d.id] ?? ''}
                          onChange={(e) => setResolutionNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder="Resolution note..."
                          className="w-full bg-slate-900 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => actions.resolveDispute(d.id, true, resolutionNotes[d.id] || 'Upheld')}
                            disabled={isSubmitting}
                            className="text-xs bg-emerald-700 hover:bg-emerald-600 text-white px-3 py-1 rounded-lg disabled:opacity-40 flex items-center gap-1"
                          >
                            <CheckCircle size={12} /> Uphold
                          </button>
                          <button
                            onClick={() => actions.resolveDispute(d.id, false, resolutionNotes[d.id] || 'Rejected')}
                            disabled={isSubmitting}
                            className="text-xs bg-red-700 hover:bg-red-600 text-white px-3 py-1 rounded-lg disabled:opacity-40 flex items-center gap-1"
                          >
                            <XCircle size={12} /> Reject
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Appeal */}
                    {canAppeal && (
                      <div className="pt-2 border-t border-slate-700/70 flex gap-2">
                        <input
                          value={appealEvidence[d.id] ?? ''}
                          onChange={(e) => setAppealEvidence((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder="Appeal evidence hash..."
                          className="flex-1 bg-slate-900 border border-slate-600 rounded px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                        />
                        <button
                          onClick={() => actions.appealDispute(d.id, appealEvidence[d.id] || '')}
                          disabled={isSubmitting}
                          className="text-xs bg-amber-600 hover:bg-amber-500 text-white px-3 py-1 rounded-lg disabled:opacity-40 flex items-center gap-1"
                        >
                          <RotateCcw size={12} /> Appeal
                        </button>
                      </div>
                    )}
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
