import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  HelpCircle,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { DEFAULT_ADVANCEMENT_REQUIREMENTS } from '../../config/network';
import { getNavDisplay, NAVIGATION_ITEMS } from '../../config/navigation';
import { useExperienceMode } from '../../hooks/useExperienceMode';
import { useVault } from '../../hooks/useVault';
import { useWallet } from '../../hooks/useWallet';
import { MEMBERSHIP_LEVEL_LABELS, MembershipLevel, NavRouteId } from '../../types/squadvault';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface SquadVaultGuideProps {
  activeRoute: NavRouteId;
  onNavigate: (route: NavRouteId) => void;
}

interface GuideMessage {
  id: string;
  sender: 'user' | 'guide';
  text: string;
  bullets?: string[];
  actionRoute?: NavRouteId;
  actionLabel?: string;
}

const QUICK_QUESTIONS = [
  'How do I join this group?',
  'How do I become an Active Member?',
  'How do I become a Guardian?',
  "Why can't I vote?",
  'What should I do next?',
];

export function SquadVaultGuide({ activeRoute, onNavigate }: SquadVaultGuideProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<GuideMessage[]>([
    {
      id: 'welcome',
      sender: 'guide',
      text: 'Hi! I am SquadVault Guide. Ask me a question or pick a topic below—I will check your live wallet and membership state (and tell you honestly if something cannot be verified on-chain).',
    },
  ]);

  const { mode } = useExperienceMode();
  const { address, isOnFuji } = useWallet();
  const { isDeployed, currentMember, groupConfig, proposals, paused } = useVault();

  const currentNav = useMemo(() => {
    const item = NAVIGATION_ITEMS.find((n) => n.id === activeRoute);
    return item ? getNavDisplay(item, mode) : { label: 'SquadVault', subtitle: '' };
  }, [activeRoute, mode]);

  const buildReply = (rawQuestion: string): Omit<GuideMessage, 'id' | 'sender'> => {
    const q = rawQuestion.toLowerCase();
    const now = Math.floor(Date.now() / 1000);

    // 1. Joining the group
    if (q.includes('join') || q.includes('register') || q.includes('onboard')) {
      const bullets: string[] = [];
      if (!address) {
        bullets.push('Wallet: Not connected yet. Click "Connect Wallet" in the top bar first.');
        return {
          text: 'To join this SquadVault group, you first need to connect your MetaMask or Core Wallet on Avalanche Fuji (Chain ID 43113).',
          bullets,
          actionRoute: 'dashboard',
          actionLabel: 'Go to Dashboard',
        };
      }
      if (!isOnFuji) {
        bullets.push('Network: Your wallet is not on Avalanche Fuji (43113). Click "Switch to Fuji" in the header.');
      }
      if (!isDeployed) {
        bullets.push('Contract: No deployed GroupVault contract is currently bound.');
        return {
          text: 'Connect to a deployed GroupVault contract in Settings before registering.',
          bullets,
          actionRoute: 'settings',
          actionLabel: 'Open Settings',
        };
      }
      if (currentMember) {
        bullets.push(
          `Already registered as "${currentMember.displayName}" (${MEMBERSHIP_LEVEL_LABELS[currentMember.level]}).`
        );
        return {
          text: 'Good news—your connected wallet is already a registered member of this group!',
          bullets,
          actionRoute: 'journey',
          actionLabel: 'View Membership Journey',
        };
      }

      bullets.push(`Wallet connected (${address.slice(0, 6)}...${address.slice(-4)}) and not yet registered.`);
      bullets.push(
        'Contract note: SquadVault does not expose a public read getter for whether initial setup is closed or whether your address is pre-approved.'
      );
      bullets.push(
        'If initial setup is still open, the Founder can register you directly on the Members page. If setup is closed, an active member must first pass a Routine proposal with your address as Target Address.'
      );
      return {
        text: 'Here is what your wallet needs to join this group:',
        bullets,
        actionRoute: 'members',
        actionLabel: 'Open Members Page',
      };
    }

    // 2. Active Member progression
    if (q.includes('active member') || q.includes('advance') || q.includes('level') || q.includes('tier')) {
      const activeReq = DEFAULT_ADVANCEMENT_REQUIREMENTS.find(
        (r) => r.targetLevel === MembershipLevel.Active
      )!;
      if (!address || !isDeployed || !currentMember) {
        return {
          text: `To become an Active Member, you must first be registered as a Probationary Member and meet: ${activeReq.minDays} days joined, ${activeReq.minCompletedCycles} completed cycle, and ${activeReq.minReliabilityScore}+ reliability score.`,
          bullets: [
            !address
              ? 'Your wallet is not connected, so I cannot inspect your personal progress.'
              : 'Your connected wallet is not registered in this group yet.',
          ],
          actionRoute: 'journey',
          actionLabel: 'Open Membership Journey',
        };
      }

      if (currentMember.level >= MembershipLevel.Active) {
        return {
          text: `You are already ${MEMBERSHIP_LEVEL_LABELS[currentMember.level]}!`,
          bullets: [
            `Completed cycles: ${currentMember.completedCycles}`,
            `Reliability score: ${currentMember.reliabilityScore}/100`,
          ],
          actionRoute: 'journey',
          actionLabel: 'View Full Journey',
        };
      }

      const daysJoined = Math.floor((now - currentMember.joinedAt) / 86400);
      const metDays = daysJoined >= activeReq.minDays;
      const metCycles = currentMember.completedCycles >= activeReq.minCompletedCycles;
      const metScore = currentMember.reliabilityScore >= activeReq.minReliabilityScore;
      const ready = metDays && metCycles && metScore;

      return {
        text: ready
          ? 'You meet all on-chain requirements to advance to Active Member!'
          : 'Here is your live progress toward Active Member:',
        bullets: [
          `${metDays ? 'Done' : 'Remaining'}: Time in group (${daysJoined} / ${activeReq.minDays} days)`,
          `${metCycles ? 'Done' : 'Remaining'}: Completed cycles (${currentMember.completedCycles} / ${activeReq.minCompletedCycles})`,
          `${metScore ? 'Done' : 'Remaining'}: Reliability score (${currentMember.reliabilityScore} / ${activeReq.minReliabilityScore})`,
        ],
        actionRoute: 'journey',
        actionLabel: ready ? 'Advance Tier Now' : 'View Membership Journey',
      };
    }

    // 3. Becoming a Guardian
    if (q.includes('guardian')) {
      const bullets: string[] = [
        'What Guardians do: They provide emergency pause-only protection (multi-sig pause/unpause). They CANNOT withdraw or sweep group funds.',
        `Appointment rule: On-chain rule GuardianMustBeVeteran() requires Veteran tier (180 days, 4 cycles, 90+ reliability) and a passed GuardianChange proposal (2/3 supermajority), unless appointed at deployment.`,
      ];

      if (currentMember) {
        if (currentMember.isGuardian) {
          bullets.push('Your status: You are currently an active Safety Guardian.');
        } else if (currentMember.level === MembershipLevel.Veteran) {
          bullets.push(
            'Your status: You are at Veteran tier, so you meet the tier requirement for a GuardianChange proposal.'
          );
        } else {
          bullets.push(
            `Your status: Currently ${MEMBERSHIP_LEVEL_LABELS[currentMember.level]}. Reach Veteran tier first before a GuardianChange proposal can appoint you.`
          );
        }
      } else {
        bullets.push('Your status: Connect a registered wallet to check your Veteran/Guardian status.');
      }

      return {
        text: 'Safety Guardians protect the group during emergencies without holding custody of funds:',
        bullets,
        actionRoute: 'guardians',
        actionLabel: 'Open Guardian Guide',
      };
    }

    // 4. Why can't I vote?
    if (q.includes('vote') || q.includes('voting')) {
      if (!address) {
        return {
          text: 'You cannot vote yet because no wallet is connected.',
          actionRoute: 'dashboard',
          actionLabel: 'Connect Wallet',
        };
      }
      if (!isOnFuji) {
        return {
          text: 'Your wallet is on the wrong network. Switch to Avalanche Fuji Testnet (43113) in the header to cast votes.',
        };
      }
      if (!isDeployed || !currentMember) {
        return {
          text: 'Your connected wallet is not a registered member of this SquadVault group, so it is not included in voting snapshots.',
          actionRoute: 'members',
          actionLabel: 'Check Members',
        };
      }

      const reasons: string[] = [];
      if (!currentMember.isActive) reasons.push('Your membership is currently inactive.');
      if (currentMember.exiting) reasons.push('Your account has requested exit, which removes active voting rights.');
      if (now < currentMember.votingEligibleAt) {
        const hrsLeft = Math.ceil((currentMember.votingEligibleAt - now) / 3600);
        reasons.push(
          `Your 7-day voting maturity period is still active (~${hrsLeft}h remaining).`
        );
      }
      if (currentMember.level === MembershipLevel.Probationary) {
        reasons.push(
          'Probationary members cannot vote on active Investment proposals (though after 7-day maturity they can vote on non-investment proposals).'
        );
      }
      const activeProps = proposals.filter((p) => p.status === 0);
      if (activeProps.length === 0) {
        reasons.push('There are currently 0 Active proposals open for voting.');
      }

      if (reasons.length === 0) {
        return {
          text: `Your wallet looks eligible to vote, and there ${activeProps.length === 1 ? 'is 1 active proposal' : `are ${activeProps.length} active proposals`}. Note: only members who were already eligible when a proposal was created are included in its snapshot.`,
          actionRoute: 'governance',
          actionLabel: 'Go to Proposals & Voting',
        };
      }

      return {
        text: 'Here is what I found from your live membership state:',
        bullets: reasons,
        actionRoute: 'governance',
        actionLabel: 'Open Proposals & Voting',
      };
    }

    // 5. Default / Next steps
    const nextBullets: string[] = [];
    if (!address) nextBullets.push('1. Connect MetaMask or Core Wallet in the top-right header.');
    else if (!isOnFuji) nextBullets.push('1. Switch your wallet network to Avalanche Fuji (43113).');
    else if (!currentMember) nextBullets.push('1. Register your wallet (or request Routine approval) on Members.');
    else {
      if (currentMember.outstandingObligation > 0n) {
        nextBullets.push('Make your outstanding cycle contribution on Contributions.');
      }
      if (currentMember.collateralBalance < currentMember.requiredCollateral) {
        nextBullets.push('Top up your required Security Deposit on Security Deposit.');
      }
      const openProps = proposals.filter((p) => p.status === 0);
      if (openProps.length > 0) {
        nextBullets.push(`Review ${openProps.length} active proposal(s) on Proposals & Voting.`);
      }
    }
    if (paused) nextBullets.push('Notice: Vault is currently PAUSED by Safety Guardians.');
    if (groupConfig.dissolved) nextBullets.push('Notice: Group is dissolved—claim shares on Member Exit.');
    if (nextBullets.length === 0) {
      nextBullets.push('Explore SquadVault Academy or inspect Shared Group Funds.');
    }

    return {
      text: `You are currently viewing "${currentNav.label}". Based on your live state, here are your best next steps:`,
      bullets: nextBullets,
      actionRoute: 'academy',
      actionLabel: 'Open SquadVault Academy',
    };
  };

  const askQuestion = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = buildReply(clean);
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, sender: 'user', text: clean },
      { id: `${Date.now()}-g`, sender: 'guide', ...reply },
    ]);
    setInput('');
  };

  return (
    <>
      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close SquadVault Guide' : 'Open SquadVault Guide'}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-blue-400/40 bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-blue-950/60 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-400"
      >
        {open ? <X className="h-4 w-4" /> : <Compass className="h-4 w-4" />}
        <span>SquadVault Guide</span>
      </button>

      {/* Assistant Drawer */}
      {open && (
        <div
          role="dialog"
          aria-label="SquadVault Guide Assistant"
          className="fixed bottom-20 right-5 z-40 flex w-[calc(100vw-2.5rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-vault-border bg-vault-950 shadow-2xl shadow-black/70"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-vault-border bg-vault-900 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/30">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-100">SquadVault Guide</div>
                <div className="text-[10px] text-slate-400">
                  Context-aware helper · Viewing {currentNav.label}
                </div>
              </div>
            </div>
            <Badge tone={currentMember ? 'emerald' : 'blue'}>
              {currentMember ? currentMember.displayName : address ? 'Guest Wallet' : 'Disconnected'}
            </Badge>
          </div>

          {/* Messages */}
          <div className="max-h-80 overflow-y-auto p-4 space-y-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 space-y-2 ${
                    m.sender === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'border border-vault-border bg-vault-900 text-slate-200'
                  }`}
                >
                  <p className="leading-relaxed">{m.text}</p>
                  {m.bullets && m.bullets.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-300">
                      {m.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {m.actionRoute && (
                    <div className="pt-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          onNavigate(m.actionRoute!);
                          setOpen(false);
                        }}
                        icon={<ArrowRight className="h-3 w-3" />}
                      >
                        {m.actionLabel ?? 'Open Page'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Prompts */}
          <div className="border-t border-vault-border bg-vault-900/50 px-3 py-2 flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="inline-flex items-center gap-1 rounded-full border border-vault-border bg-vault-950 px-2.5 py-1 text-[10px] text-slate-300 hover:border-blue-500/40 hover:text-blue-200"
              >
                <HelpCircle className="h-2.5 w-2.5 text-blue-400" />
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-vault-border bg-vault-900 px-3 py-2.5"
          >
            <MessageSquare className="h-4 w-4 shrink-0 text-slate-500" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about joining, voting, tiers, guardians..."
              aria-label="Ask SquadVault Guide"
              className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send question"
              className="rounded-lg bg-blue-600 p-1.5 text-white hover:bg-blue-500"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
