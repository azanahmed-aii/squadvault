import { useEffect, useState } from 'react';
import { ShieldAlert, Clock, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useVault } from '../hooks/useVault';
import { useWallet } from '../hooks/useWallet';
import {
  formatAvax,
  PROPOSAL_STATUS_LABELS,
  shortenAddr,
} from '../services/blockchain/groupVault';
import { HowItWorksBanner } from '../components/ui/HowItWorksBanner';
import { MembershipLevel } from '../types/squadvault';

export function CoolingOffPage() {
  const {
    proposals,
    challengesByProposal,
    currentMember,
    isDeployed,
    isSubmitting,
    actions,
  } = useVault();
  const { address } = useWallet();
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));
  const [challengeForms, setChallengeForms] = useState<Record<number, { reason: string; evidenceHash: string }>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<number, string>>({});

  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  // Status 2 = ApprovedCoolingOff, 3 = Challenged
  const coolingProposals = isDeployed
    ? proposals.filter((p) => p.status === 2 || p.status === 3)
    : [];

  const canResolve =
    currentMember &&
    currentMember.isActive &&
    currentMember.level >= MembershipLevel.Established;

  const formatCountdown = (endUnix: number) => {
    const diff = endUnix - now;
    if (diff <= 0) return 'Window ended';
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };

  return (
    <div className="space-y-6">
      <HowItWorksBanner
        title="The 24-Hour Review Period (Cooling-Off Vault)"
        summary="After an investment vote passes, funds are locked for 24 hours so any member can raise an evidence-backed concern before money moves."
        bullets={[
          'Active+ members can file up to 2 challenges per proposal with a reason and evidence hash.',
          'Conflict-free Established or Veteran members review and uphold or reject the challenge.',
          'If upheld, the investment is cancelled and reserved funds return to Ready to Invest.',
        ]}
        technicalNote="challengeInvestment() & resolveChallenge() enforce anti-spam caps and conflict checks."
      />

      {!isDeployed ? (
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-6 text-slate-400 text-sm">
          Connect to a deployed vault to view cooling-off proposals and challenges.
        </div>
      ) : coolingProposals.length === 0 ? (
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-6 text-slate-400 text-sm">
          No proposals currently in cooling-off or challenged state.
        </div>
      ) : (
        <div className="space-y-5">
          {coolingProposals.map((p) => {
            const challenges = challengesByProposal[p.id] ?? [];
            const form = challengeForms[p.id] ?? { reason: '', evidenceHash: '' };
            const note = resolutionNotes[p.id] ?? '';
            const isConflicted =
              address &&
              (p.proposer.toLowerCase() === address.toLowerCase() ||
                p.investment.recipient.toLowerCase() === address.toLowerCase() ||
                challenges.some((c) => c.challenger.toLowerCase() === address.toLowerCase()));

            return (
              <div key={p.id} className="bg-slate-800/60 border border-slate-700 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">#{p.id}</span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          p.status === 3 ? 'bg-red-900/50 text-red-300' : 'bg-amber-900/50 text-amber-300'
                        }`}
                      >
                        {PROPOSAL_STATUS_LABELS[p.status] ?? `Status ${p.status}`}
                      </span>
                    </div>
                    <h3 className="text-white font-semibold mt-1">{p.title || p.investment.projectName}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Requested: {formatAvax(p.investment.requestedCapital)} AVAX · Recipient:{' '}
                      {shortenAddr(p.investment.recipient)} · Challenges: {p.challengeCount}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-400 text-xs font-mono bg-slate-900/70 px-3 py-1.5 rounded-lg border border-slate-700">
                    <Clock size={14} />
                    {formatCountdown(p.coolingOffEnd)}
                  </div>
                </div>

                {/* Existing Challenges */}
                {challenges.length > 0 && (
                  <div className="space-y-2 border-t border-slate-700 pt-3">
                    <div className="text-xs font-medium text-slate-300 uppercase tracking-wide">
                      Recorded Challenges ({challenges.length})
                    </div>
                    {challenges.map((c, idx) => (
                      <div
                        key={`${p.id}-${idx}`}
                        className="bg-slate-900/60 border border-slate-700 rounded-lg p-3 text-xs space-y-1"
                      >
                        <div className="flex justify-between text-slate-400">
                          <span>Challenger: {shortenAddr(c.challenger)}</span>
                          <span>
                            {c.resolved ? (
                              c.upheld ? (
                                <span className="text-red-400">Upheld</span>
                              ) : (
                                <span className="text-emerald-400">Dismissed</span>
                              )
                            ) : (
                              <span className="text-amber-400">Pending Review</span>
                            )}
                          </span>
                        </div>
                        <div className="text-white">{c.reason}</div>
                        {c.evidenceHash && (
                          <div className="text-slate-400 font-mono truncate">Evidence: {c.evidenceHash}</div>
                        )}
                        {c.resolved && c.resolutionNote && (
                          <div className="text-slate-300 italic">Resolution: {c.resolutionNote}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Submit Challenge (when ApprovedCoolingOff) */}
                {p.status === 2 && (
                  <div className="border-t border-slate-700 pt-3 space-y-2">
                    <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <ShieldAlert size={14} className="text-amber-400" /> Submit Challenge
                    </div>
                    <input
                      value={form.reason}
                      onChange={(e) =>
                        setChallengeForms((prev) => ({
                          ...prev,
                          [p.id]: { ...form, reason: e.target.value },
                        }))
                      }
                      placeholder="Reason for challenging this proposal..."
                      disabled={isSubmitting}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex gap-2">
                      <input
                        value={form.evidenceHash}
                        onChange={(e) =>
                          setChallengeForms((prev) => ({
                            ...prev,
                            [p.id]: { ...form, evidenceHash: e.target.value },
                          }))
                        }
                        placeholder="IPFS / evidence hash (optional)"
                        disabled={isSubmitting}
                        className="flex-1 bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={async () => {
                          if (!form.reason.trim()) return;
                          await actions.challengeInvestment(p.id, form.reason.trim(), form.evidenceHash.trim());
                          setChallengeForms((prev) => ({ ...prev, [p.id]: { reason: '', evidenceHash: '' } }));
                        }}
                        disabled={isSubmitting || !form.reason.trim()}
                        className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium px-4 py-2 rounded-lg disabled:opacity-40 transition-colors"
                      >
                        Challenge
                      </button>
                    </div>
                  </div>
                )}

                {/* Resolve Challenge (Established+ and non-conflicted) */}
                {p.status === 3 && canResolve && !isConflicted && (
                  <div className="border-t border-slate-700 pt-3 space-y-2">
                    <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-blue-400" /> Resolve Challenge (Established+ Reviewer)
                    </div>
                    <input
                      value={note}
                      onChange={(e) => setResolutionNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder="Resolution note..."
                      disabled={isSubmitting}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => actions.resolveChallenge(p.id, true, note.trim() || 'Challenge upheld')}
                        disabled={isSubmitting}
                        className="bg-red-700 hover:bg-red-600 text-white text-xs font-medium px-4 py-1.5 rounded-lg disabled:opacity-40 flex items-center gap-1"
                      >
                        <XCircle size={13} /> Uphold Challenge (Defeat Proposal)
                      </button>
                      <button
                        onClick={() => actions.resolveChallenge(p.id, false, note.trim() || 'Challenge dismissed')}
                        disabled={isSubmitting}
                        className="bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium px-4 py-1.5 rounded-lg disabled:opacity-40 flex items-center gap-1"
                      >
                        <CheckCircle size={13} /> Dismiss Challenge
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
