import { NavRouteId } from '../types/squadvault';

export type AcademyCategory =
  | 'Getting Started'
  | 'Membership & Roles'
  | 'Funds & Deposits'
  | 'Voting & Investments'
  | 'Safety & Exit';

export interface AcademyQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyGuide {
  id: string;
  title: string;
  technicalTerm?: string;
  category: AcademyCategory;
  readTimeMin: number;
  targetRoute: NavRouteId;
  actionLabel: string;
  whatIsIt: string;
  whyItExists: string;
  whenToUse: string;
  howToUse: string[];
  whatHappensNext: string;
  risksAndResponsibilities: string;
  practicalExample: string;
  flowSteps: string[];
  quiz?: AcademyQuiz;
}

export const ACADEMY_CATEGORIES: AcademyCategory[] = [
  'Getting Started',
  'Membership & Roles',
  'Funds & Deposits',
  'Voting & Investments',
  'Safety & Exit',
];

export const ACADEMY_GUIDES: AcademyGuide[] = [
  {
    id: 'creating-group',
    title: 'Creating a SquadVault Group',
    technicalTerm: 'GroupVault Deployment & Genesis Config',
    category: 'Getting Started',
    readTimeMin: 2,
    targetRoute: 'settings',
    actionLabel: 'View Group Settings',
    whatIsIt:
      'A SquadVault group is a shared digital vault on Avalanche Fuji where friends or syndicates pool AVAX under fixed, transparent rules.',
    whyItExists:
      'Instead of trusting one person to hold money in a personal wallet, the smart contract holds all funds and enforces every rule automatically.',
    whenToUse:
      'When starting a new investment club or connecting to an already-deployed group address in Settings.',
    howToUse: [
      'Deploy GroupVault with the group name, cycle duration (90 days default), quorum (60%), and concentration limit (30%).',
      'Set the Founder account, approved recipient addresses, penalty tiers, and optional Genesis Guardians.',
      'Bind the deployed contract address in Settings (or via environment config).',
    ],
    whatHappensNext:
      'The Founder is registered at Veteran level with 1 vote, Cycle #1 begins, and initial member setup is open until closed.',
    risksAndResponsibilities:
      'Even the Founder has strictly 1 vote and cannot withdraw shared funds unilaterally. All parameters are public on-chain.',
    practicalExample:
      'A 5-person student club deploys "SquadVault Genesis Club" with a 0.1 AVAX cycle commitment and 0.05 AVAX security deposit.',
    flowSteps: ['Configure Rules', 'Deploy Contract', 'Bind Address', 'Onboard Members'],
    quiz: {
      question: 'Can the Founder of a SquadVault group withdraw everyone’s funds at any time?',
      options: [
        'Yes, as the creator they have full admin access',
        'No, there is no unilateral withdrawal function and the Founder has strictly 1 vote',
      ],
      correctIndex: 1,
      explanation: 'GroupVault.sol has zero owner-withdrawal or treasury-sweep functions.',
    },
  },
  {
    id: 'connecting-wallet',
    title: 'Connecting a Wallet',
    technicalTerm: 'EIP-1193 Provider & Avalanche Fuji (43113)',
    category: 'Getting Started',
    readTimeMin: 2,
    targetRoute: 'dashboard',
    actionLabel: 'Go to Dashboard',
    whatIsIt:
      'Connecting your MetaMask or Core Wallet links your personal blockchain account to SquadVault so you can view your status and sign actions.',
    whyItExists:
      'SquadVault has no username/password database. Your wallet address is your identity and your cryptographic signature.',
    whenToUse:
      'Every time you open SquadVault to deposit funds, vote on a proposal, or check your personal membership status.',
    howToUse: [
      'Click "Connect Wallet" in the top-right header.',
      'Approve the connection request in MetaMask or Core Wallet.',
      'If prompted, click "Switch to Fuji" so your wallet uses Avalanche Fuji Testnet (Chain ID 43113).',
    ],
    whatHappensNext:
      'The header displays your shortened address and test AVAX balance, and the app loads your personal membership profile.',
    risksAndResponsibilities:
      'Never share your seed phrase or private key. SquadVault is a testnet prototype—always verify you are on Avalanche Fuji (43113).',
    practicalExample:
      'You connect MetaMask on Fuji Testnet, see your 0.5 AVAX test balance, and your Dashboard immediately updates with your next steps.',
    flowSteps: ['Click Connect', 'Approve Wallet', 'Switch to Fuji (43113)', 'Load Profile'],
  },
  {
    id: 'registering-member',
    title: 'Registering as a Member',
    technicalTerm: 'registerMember()',
    category: 'Getting Started',
    readTimeMin: 2,
    targetRoute: 'members',
    actionLabel: 'Open Members Page',
    whatIsIt:
      'Registration adds a wallet address to the group roster with a display name, commitment quota, required security deposit, and risk preference.',
    whyItExists:
      'Only registered members can contribute to the shared pool, participate in votes, and build a reliability score.',
    whenToUse:
      'When joining a group during initial setup (by the Founder) or right after your address has been approved by a group vote.',
    howToUse: [
      'Open the Members page.',
      'Enter the wallet address, display name, cycle commitment (AVAX), required security deposit (AVAX), and risk preference.',
      'Submit the transaction and confirm in your wallet.',
    ],
    whatHappensNext:
      'The new account starts as a Probationary Member with a 7-day waiting period before voting.',
    risksAndResponsibilities:
      'Registration itself only costs gas; you must separately deposit your contribution and security deposit to stay in good standing.',
    practicalExample:
      'Squad Member B is registered with a 0.1 AVAX cycle quota and 0.05 AVAX required security deposit.',
    flowSteps: ['Ensure Approval', 'Fill Member Form', 'Confirm Transaction', 'Start at Probationary'],
  },
  {
    id: 'membership-approval',
    title: 'Membership Approval',
    technicalTerm: 'Initial Setup vs. Routine Proposal Onboarding',
    category: 'Getting Started',
    readTimeMin: 3,
    targetRoute: 'governance',
    actionLabel: 'Open Proposals & Voting',
    whatIsIt:
      'Once initial group setup is closed, existing members must vote YES on a Routine proposal to approve a new member before they can register.',
    whyItExists:
      'Prevents strangers or unauthorized wallets from joining the group without the squad’s consent.',
    whenToUse:
      'Whenever registration reverts with UnauthorizedOnboarding() or after the first proposal has closed initial setup.',
    howToUse: [
      'An active member goes to Governance and selects Proposal Type: "Routine".',
      'Enter a title (e.g., "Approve Member B") and paste the candidate’s wallet into Target Address.',
      'Eligible members vote YES until quorum (60%) and simple majority (>50%) are met, then click Finalize.',
    ],
    whatHappensNext:
      'The contract marks that wallet as approved for onboarding, allowing registerMember() to succeed.',
    risksAndResponsibilities:
      'Approvals are one-time per wallet; once registered, the approval flag resets. Ties fail automatically.',
    practicalExample:
      'Both Founder and Genesis Guardian 2 vote YES on a Routine proposal targeting Member B, finalize it, and then register Member B.',
    flowSteps: ['Create Routine Proposal', 'Members Vote YES', 'Finalize Proposal', 'Register Member'],
    quiz: {
      question: 'What happens if a Routine onboarding vote ends in a 1-to-1 tie?',
      options: ['The Founder breaks the tie', 'The proposal is defeated (ties always fail)'],
      correctIndex: 1,
      explanation: 'SquadVault requires strictly more YES votes than NO votes; ties always fail.',
    },
  },
  {
    id: 'probationary-membership',
    title: 'Probationary Membership (Level 1)',
    technicalTerm: 'MembershipLevel.Probationary + 7-Day Voting Maturity',
    category: 'Membership & Roles',
    readTimeMin: 2,
    targetRoute: 'journey',
    actionLabel: 'View Membership Journey',
    whatIsIt:
      'The entry-level tier for every newly registered member, designed as an onboarding and trust-building period.',
    whyItExists:
      'Protects the group from last-minute joiners who might try to swing an active investment vote immediately.',
    whenToUse:
      'Automatically applies when you first register.',
    howToUse: [
      'Make your cycle contribution and security deposit.',
      'Wait for the 7-day voting maturity period to complete.',
      'Meet the Active Member criteria (14 days, 1 completed cycle, 65+ reliability score) and advance.',
    ],
    whatHappensNext:
      'After 14 days, 1 completed cycle, and 65+ reliability, anyone can trigger your advancement to Active Member.',
    risksAndResponsibilities:
      'Probationary members cannot vote on active investment execution or serve as dispute reviewers.',
    practicalExample:
      'A new member deposits 0.1 AVAX and 0.05 AVAX security deposit, waits 7 days for voting maturity, and completes Cycle 1.',
    flowSteps: ['Register', 'Deposit Funds', '7-Day Maturity', 'Complete 1 Cycle'],
  },
  {
    id: 'active-membership',
    title: 'Active Membership (Level 2)',
    technicalTerm: 'MembershipLevel.Active',
    category: 'Membership & Roles',
    readTimeMin: 2,
    targetRoute: 'journey',
    actionLabel: 'Check Tier Progress',
    whatIsIt:
      'The standard participating tier with full proposal creation, investment voting, and Commitment Marketplace access.',
    whyItExists:
      'Rewards members who stayed at least 14 days, completed 1 cycle, and maintained a 65+ reliability score.',
    whenToUse:
      'Once you meet the 14-day, 1-cycle, and 65-reliability requirements.',
    howToUse: [
      'Check your progress on the Membership Journey page.',
      'When all 3 requirements are green, click "Advance Tier" to update your on-chain level.',
    ],
    whatHappensNext:
      'You can submit investment proposals, vote on investment execution (1 vote), and use the Commitment Marketplace.',
    risksAndResponsibilities:
      'You still hold strictly 1 vote, and you cannot yet act as an independent dispute reviewer.',
    practicalExample:
      'After Cycle 1 finishes with on-time payment, Member B advances from Probationary to Active Member.',
    flowSteps: ['14+ Days Joined', '1+ Completed Cycle', '65+ Reliability', 'Advance to Active'],
  },
  {
    id: 'established-membership',
    title: 'Established Membership (Level 3)',
    technicalTerm: 'MembershipLevel.Established',
    category: 'Membership & Roles',
    readTimeMin: 2,
    targetRoute: 'journey',
    actionLabel: 'Check Tier Progress',
    whatIsIt:
      'A trusted mid-senior tier that unlocks the ability to serve as a conflict-free reviewer for challenges and disputes.',
    whyItExists:
      'Ensures disputes and investment challenges are judged by experienced, reliable members who have no conflict of interest.',
    whenToUse:
      'After 90 days of membership, 2 completed cycles, and a reliability score of at least 80.',
    howToUse: [
      'Maintain on-time contributions and vote participation across 2 cycles.',
      'Trigger advancement on Membership Journey once eligible.',
      'Review unconflicted challenges or disputes on the Review Period / Disputes pages.',
    ],
    whatHappensNext:
      'You can adjudicate disputes and Cooling-Off challenges where you are not the proposer, challenger, subject, or recipient.',
    risksAndResponsibilities:
      'Still strictly 1 vote in governance; conflict-of-interest checks block biased reviews on-chain.',
    practicalExample:
      'An Established member reviews an evidence-backed challenge during the 24-hour Review Period.',
    flowSteps: ['90+ Days', '2+ Cycles', '80+ Reliability', 'Conflict-Free Reviewer'],
  },
  {
    id: 'veteran-membership',
    title: 'Veteran Membership (Level 4)',
    technicalTerm: 'MembershipLevel.Veteran',
    category: 'Membership & Roles',
    readTimeMin: 2,
    targetRoute: 'journey',
    actionLabel: 'Check Tier Progress',
    whatIsIt:
      'The highest membership tier in SquadVault, recognizing long-term consistency and making a member eligible for Guardian appointment.',
    whyItExists:
      'Only long-standing, proven members (or genesis guardians) should hold emergency pause responsibility.',
    whenToUse:
      'After 180 days of membership, 4 completed cycles, and a reliability score of at least 90.',
    howToUse: [
      'Complete 4 cycles over 180+ days while keeping your reliability score at 90 or above.',
      'Advance your tier on Membership Journey.',
    ],
    whatHappensNext:
      'You become eligible to be proposed as a Safety Guardian via a GuardianChange governance vote.',
    risksAndResponsibilities:
      'Even Veterans have strictly 1 vote and zero unilateral access to group funds.',
    practicalExample:
      'After 180 days and 4 clean cycles, a member reaches Veteran tier and can be nominated as a Guardian.',
    flowSteps: ['180+ Days', '4+ Cycles', '90+ Reliability', 'Eligible for Guardian'],
  },
  {
    id: 'becoming-guardian',
    title: 'Becoming a Guardian',
    technicalTerm: 'GuardianChange Proposal + GuardianMustBeVeteran()',
    category: 'Membership & Roles',
    readTimeMin: 3,
    targetRoute: 'guardians',
    actionLabel: 'Open Guardian Guide',
    whatIsIt:
      'Safety Guardians are designated Veteran members who can vote to pause or unpause the vault during an emergency.',
    whyItExists:
      'Provides a fast safety brake if a vulnerability or suspicious activity is detected, without giving anyone power to steal funds.',
    whenToUse:
      'When appointing or removing a Guardian through a 2/3 supermajority GuardianChange proposal.',
    howToUse: [
      'Reach Veteran tier (or be appointed at contract deployment as a Genesis Guardian).',
      'Create a GuardianChange proposal targeting the Veteran member’s address.',
      'Pass the vote with 60% quorum and 2/3 supermajority, then finalize.',
    ],
    whatHappensNext:
      'Once appointed, the Guardian can call approveGuardianPause() on the Security Center page.',
    risksAndResponsibilities:
      'Guardians CANNOT withdraw funds, change rules, or bypass votes. Pausing requires reaching the guardian threshold (2 approvals on Fuji).',
    practicalExample:
      'Two Guardians both approve an emergency pause, halting disbursements until the group investigates and Guardians unpause.',
    flowSteps: ['Reach Veteran Tier', 'GuardianChange Vote (2/3)', 'Appointed Guardian', 'Pause-Only Oversight'],
    quiz: {
      question: 'What is the ONLY special power a Safety Guardian has?',
      options: [
        'Transferring funds to a safe wallet',
        'Voting with other Guardians to pause or unpause the contract',
      ],
      correctIndex: 1,
      explanation: 'Guardians have pause-only multi-sig authority and zero withdrawal access.',
    },
  },
  {
    id: 'contributions',
    title: 'Contributions & Cycles',
    technicalTerm: 'depositContribution() & CycleInfo',
    category: 'Funds & Deposits',
    readTimeMin: 2,
    targetRoute: 'contributions',
    actionLabel: 'Go to Contributions',
    whatIsIt:
      'Regular AVAX deposits you make into the group’s shared investment pool during each 90-day commitment cycle.',
    whyItExists:
      'Predictable cycles keep the group funded and measure member commitment fairly.',
    whenToUse:
      'Whenever you have an outstanding obligation in the active cycle before the due date.',
    howToUse: [
      'Open Contributions (My Contributions).',
      'Check your Cycle Quota and Outstanding Obligation.',
      'Enter the AVAX amount and click "Deposit AVAX", then confirm in your wallet.',
    ],
    whatHappensNext:
      'Your deposit is added to Available Capital (Ready to Invest), your obligation drops, and on-time payments boost your reliability score.',
    risksAndResponsibilities:
      'Missing the due date starts a 7-day grace period; paying late after grace can trigger a capped penalty unless hardship protection applies.',
    practicalExample:
      'You deposit 0.1 AVAX for Cycle #1 before the deadline, clearing your obligation to 0.',
    flowSteps: ['Check Obligation', 'Enter AVAX Amount', 'Confirm Deposit', 'Pool & Score Updated'],
  },
  {
    id: 'security-deposits',
    title: 'Security Deposits (Collateral)',
    technicalTerm: 'Segregated Security Collateral',
    category: 'Funds & Deposits',
    readTimeMin: 3,
    targetRoute: 'collateral',
    actionLabel: 'Open Security Deposit',
    whatIsIt:
      'A separate, refundable AVAX bond that backs your membership commitment—never mixed with shared investment funds.',
    whyItExists:
      'Protects the group if someone defaults on obligations or opens frivolous disputes, while guaranteeing your deposit isn’t risked in investments.',
    whenToUse:
      'Right after joining (to meet your required deposit), or when withdrawing excess unlocked collateral.',
    howToUse: [
      'Open Security Deposit (Collateral & Bonds).',
      'Check your Required Bond vs. Current Balance.',
      'Deposit AVAX to cover your required bond, or withdraw any Excess Available above required + dispute-locked amounts.',
    ],
    whatHappensNext:
      'Your security deposit sits in an isolated ledger bucket (`totalSecurityCollateral`) and is returned when you exit cleanly.',
    risksAndResponsibilities:
      'Opening a dispute locks a portion of collateral until resolved; finalized penalties can deduct from collateral up to the 15% cap.',
    practicalExample:
      'You deposit 0.05 AVAX as your required security deposit; it stays untouched even while the group invests 0.2 AVAX from shared funds.',
    flowSteps: ['Check Required Bond', 'Deposit Separate AVAX', 'Protected from Investments', 'Refunded on Clean Exit'],
  },
  {
    id: 'investment-proposals',
    title: 'Investment Proposals',
    technicalTerm: 'createProposal(Investment) + Disclosures',
    category: 'Voting & Investments',
    readTimeMin: 3,
    targetRoute: 'governance',
    actionLabel: 'Create Proposal',
    whatIsIt:
      'A formal pitch to deploy shared group funds to an approved recipient, complete with mandatory risk, exit, and conflict disclosures.',
    whyItExists:
      'Forces every deal to state its risks, exit plan, and conflicts of interest up front before anyone votes.',
    whenToUse:
      'When you are an Active (or higher) member and want the group to fund a specific opportunity.',
    howToUse: [
      'Open Proposals & Voting (Governance).',
      'Select "Investment", set voting days, title, requested AVAX, and whitelisted recipient address.',
      'Fill in Risk Disclosure, Exit Conditions, and Conflict of Interest, then submit.',
    ],
    whatHappensNext:
      'Eligible non-probationary members are snapshotted and can vote YES or NO until the deadline.',
    risksAndResponsibilities:
      'The recipient must be whitelisted (ApprovedRecipient) and the amount must fit within the 30% single-deal limit unless marked as a 75% exception.',
    practicalExample:
      'An Active member proposes 0.05 AVAX for a whitelisted demo project with a 30-day unwind disclosure.',
    flowSteps: ['Fill Disclosures', 'Submit Proposal', 'Eligible Snapshot', 'Open for Voting'],
  },
  {
    id: 'voting',
    title: 'Voting (1 Member = 1 Vote)',
    technicalTerm: 'castVote() & 1P1V Snapshot',
    category: 'Voting & Investments',
    readTimeMin: 2,
    targetRoute: 'governance',
    actionLabel: 'Vote on Proposals',
    whatIsIt:
      'Every eligible member casts exactly one equal YES or NO vote—regardless of how much AVAX they deposited.',
    whyItExists:
      'Prevents wealthy members from buying control of the group’s decisions.',
    whenToUse:
      'Whenever a proposal is Active and you are in the eligible voter snapshot.',
    howToUse: [
      'Open Proposals & Voting (Governance).',
      'Review the proposal details and disclosures.',
      'Click "Vote YES" or "Vote NO" and confirm in your wallet.',
    ],
    whatHappensNext:
      'Your vote is recorded on-chain and increments your participation count. Once all eligible voters vote (or deadline passes), anyone can Finalize.',
    risksAndResponsibilities:
      'You can only vote once per proposal. Probationary members and members still in their 7-day maturity window cannot vote on investments.',
    practicalExample:
      'Both Founder (0.1 AVAX) and Member A (0.1 AVAX) cast 1 vote each; neither has extra weight.',
    flowSteps: ['Check Eligibility', 'Review Proposal', 'Cast 1 Vote', 'Finalize When Complete'],
  },
  {
    id: 'quorum-thresholds',
    title: 'Quorum & Approval Thresholds',
    technicalTerm: 'ceil(60%) Quorum, >50% / ceil(2/3) / 75% Rules',
    category: 'Voting & Investments',
    readTimeMin: 3,
    targetRoute: 'governance',
    actionLabel: 'Try Voting Simulator',
    whatIsIt:
      'The minimum number of participants (quorum) and YES votes needed for a proposal to pass.',
    whyItExists:
      'Ensures major financial decisions have broad group backing and prevents small cliques from passing proposals quietly.',
    whenToUse:
      'Whenever checking if a vote will pass before or during voting.',
    howToUse: [
      'Check Minimum Participation (Quorum): at least 60% of eligible voters (rounded up) must cast a vote.',
      'Routine & Quota Adjustment proposals need >50% YES of cast votes (ties fail).',
      'Investment, RuleChange, GuardianChange, FounderReplacement, and Dissolution need ceil(2/3) YES (or 75% for concentration exceptions).',
    ],
    whatHappensNext:
      'If quorum and threshold are met on Finalize, the proposal passes; otherwise it is marked Defeated.',
    risksAndResponsibilities:
      'Abstaining reduces participation—if quorum is not met, even unanimous YES votes fail.',
    practicalExample:
      'With 3 eligible voters, quorum is ceil(0.6 × 3) = 2 voters, and a 2/3 supermajority of 3 votes requires 2 YES votes.',
    flowSteps: ['60% Ceiling Quorum', 'Simple (>50%) or 2/3', 'Ties Always Fail', 'Pass or Defeat'],
  },
  {
    id: 'two-key-system',
    title: 'The Two-Key Investment System',
    technicalTerm: 'Key 1 (Vote + Reserve) & Key 2 (Cooling-Off + Checks)',
    category: 'Voting & Investments',
    readTimeMin: 3,
    targetRoute: 'investments',
    actionLabel: 'Open Investments',
    whatIsIt:
      'A two-stage security lock requiring both democratic member approval (Key 1) and automated smart-contract + review checks (Key 2) before funds leave the vault.',
    whyItExists:
      'Separates the excitement of voting from the actual release of AVAX so mistakes or unvetted recipients are caught.',
    whenToUse:
      'For every Investment proposal from submission through payout.',
    howToUse: [
      'Key 1: Pass the 2/3 supermajority vote and finalize—the contract verifies recipient whitelist and 30% cap, then moves funds to Reserved.',
      'Key 2: Wait for the 24-hour Review Period (and resolve any challenges), then click "Execute Investment".',
    ],
    whatHappensNext:
      'AVAX is transferred to the approved recipient and tracked under Active Investments until returns are recorded.',
    risksAndResponsibilities:
      'If a challenge is upheld during Key 2, the investment is cancelled and reserved funds return safely to Available Capital.',
    practicalExample:
      'Proposal #1 passes 2/2 votes (Key 1), waits 24 hours with zero challenges (Key 2), and executes to the whitelisted recipient.',
    flowSteps: ['Key 1: 2/3 Vote', 'Reserve Capital', 'Key 2: 24h Review', 'Execute Payout'],
  },
  {
    id: 'review-period',
    title: 'The 24-Hour Review Period',
    technicalTerm: 'Cooling-Off Vault & challengeInvestment()',
    category: 'Voting & Investments',
    readTimeMin: 3,
    targetRoute: 'cooling-off',
    actionLabel: 'Open Review Period',
    whatIsIt:
      'A mandatory 24-hour waiting window after an investment passes its vote, during which funds are locked and members can submit evidence-backed challenges.',
    whyItExists:
      'Gives everyone time to spot hidden conflicts, scam recipients, or math errors before AVAX actually leaves the contract.',
    whenToUse:
      'Immediately after an Investment proposal is finalized and moves to ApprovedCoolingOff.',
    howToUse: [
      'Open 24-Hour Review Period (Cooling-Off Vault).',
      'Watch the live countdown timer.',
      'Non-probationary members can submit a challenge (max 2 per proposal) with a reason and evidence hash; conflict-free Established+ reviewers resolve it.',
    ],
    whatHappensNext:
      'If the timer expires with no upheld challenge, the investment becomes Ready to Execute.',
    risksAndResponsibilities:
      'Challenge limit (2 per proposal) prevents infinite stalling/griefing by a single member.',
    practicalExample:
      'A member notices an undisclosed conflict, files a challenge during the 24h window, and an unconflicted Established reviewer upholds it to cancel the payout.',
    flowSteps: ['24h Timer Starts', 'Optional Challenge (Max 2)', 'Conflict-Free Review', 'Cancel or Execute'],
  },
  {
    id: 'treasury-management',
    title: 'Shared Funds & Treasury Management',
    technicalTerm: 'Segregated VaultState Buckets & 30% Concentration Cap',
    category: 'Funds & Deposits',
    readTimeMin: 2,
    targetRoute: 'treasury',
    actionLabel: 'Open Shared Funds',
    whatIsIt:
      'A real-time breakdown of the group’s AVAX across distinct, non-overlapping buckets: Ready to Invest, Held in Review, Active Investments, and Security Deposits.',
    whyItExists:
      'Prevents hidden accounting or accidental spending of member security deposits and exit payouts.',
    whenToUse:
      'Before proposing an investment, to check how much AVAX is available and what the 30% single-deal limit allows.',
    howToUse: [
      'Open Shared Group Funds (Treasury).',
      'Inspect the 5 stat tiles and the live bar chart.',
      'Check "Max Single Investment" to stay within the 30% concentration guardrail.',
    ],
    whatHappensNext:
      'Every deposit, reservation, execution, and return updates these buckets automatically on-chain.',
    risksAndResponsibilities:
      'Only Available Capital can be reserved for new investments; Security Deposits and Pending Exits are strictly isolated.',
    practicalExample:
      'With 1.0 AVAX in the pool, the default 30% single-deal cap limits a single proposal to 0.30 AVAX.',
    flowSteps: ['Available Capital', 'Reserved (Review)', 'Invested Capital', 'Returned PnL'],
  },
  {
    id: 'commitment-marketplace',
    title: 'Commitment Marketplace',
    technicalTerm: 'Voluntary Peer-to-Peer Arrangements',
    category: 'Funds & Deposits',
    readTimeMin: 2,
    targetRoute: 'marketplace',
    actionLabel: 'Open Help & Advances',
    whatIsIt:
      'A voluntary peer-to-peer board where members can offer or accept temporary payment help or additional contributions.',
    whyItExists:
      'Helps members facing short-term cash crunches stay in good standing without forcing anyone to take over another member’s debt.',
    whenToUse:
      'When you want to offer help to a teammate or accept an open voluntary offer.',
    howToUse: [
      'Open Help & Advances (Commitment Marketplace).',
      'To offer help, enter beneficiary (or leave open), arrangement type, AVAX amount, conditions, and repayment terms.',
      'Eligible counterparties can voluntarily Accept and later Repay advances.',
    ],
    whatHappensNext:
      'Escrowed AVAX is tracked in `marketplaceEscrow` until fulfilled or cancelled.',
    risksAndResponsibilities:
      'All arrangements are strictly voluntary—SquadVault never transfers obligations automatically.',
    practicalExample:
      'Member A posts a 0.1 AVAX Temporary Advance offer with a 30-day repayment deadline, and Member B voluntarily accepts it.',
    flowSteps: ['Publish Offer', 'Voluntary Accept', 'Escrow Fulfilled', 'Repay Advance'],
  },
  {
    id: 'temporary-advances',
    title: 'Temporary Advances',
    technicalTerm: 'ArrangementType.TemporaryAdvance',
    category: 'Funds & Deposits',
    readTimeMin: 2,
    targetRoute: 'marketplace',
    actionLabel: 'View Marketplace Offers',
    whatIsIt:
      'A specific Commitment Marketplace arrangement where one member temporarily covers another member’s cycle amount with agreed repayment terms.',
    whyItExists:
      'Gives squads a transparent, on-chain way to help a member avoid late penalties while keeping repayment terms explicit.',
    whenToUse:
      'When a member is temporarily short on AVAX before a cycle deadline and another member agrees to spot them.',
    howToUse: [
      'Create an offer with Arrangement Type = "TemporaryAdvance", amount, and repayment deadline.',
      'The beneficiary accepts and fulfills the offer; later, the beneficiary uses "Repay Advance".',
    ],
    whatHappensNext:
      'Repayments are recorded on-chain against the offer until `repaidAmount` reaches the advance amount.',
    risksAndResponsibilities:
      'Both parties must agree to the terms voluntarily; unfulfilled open offers can be cancelled by the offeror.',
    practicalExample:
      'Member A advances 0.1 AVAX for Member B’s cycle, and Member B repays 0.1 AVAX two weeks later via the Marketplace.',
    flowSteps: ['Create Advance Offer', 'Beneficiary Accepts', 'Fulfill Escrow', 'Repay On-Chain'],
  },
  {
    id: 'reputation-reliability',
    title: 'Reputation & Reliability',
    technicalTerm: 'ReputationEngine (Wealth-Independent Score)',
    category: 'Membership & Roles',
    readTimeMin: 2,
    targetRoute: 'members',
    actionLabel: 'Inspect Member Profiles',
    whatIsIt:
      'A score (0–100) reflecting on-time payments, voting participation, and rule compliance—completely independent of how much AVAX you deposit.',
    whyItExists:
      'Ensures trustworthy, active members advance to Established and Veteran tiers rather than rewarding big wallets or risky bets.',
    whenToUse:
      'Check your score on the Dashboard, Members page, or Membership Journey.',
    howToUse: [
      'Pay cycle contributions on time.',
      'Participate in governance votes.',
      'Avoid rule violations and finalized late penalties.',
    ],
    whatHappensNext:
      'Your reliability score unlocks higher membership tiers (65 for Active, 80 for Established, 90 for Veteran).',
    risksAndResponsibilities:
      'SquadVault never rewards higher financial risk-taking; reliability only measures consistency and stewardship.',
    practicalExample:
      'A member depositing 0.1 AVAX on time every cycle can reach a 95 reliability score and Veteran tier, while a careless large depositor drops below 65.',
    flowSteps: ['On-Time Payments', 'Vote Participation', 'No Violations', 'Unlock Higher Tiers'],
  },
  {
    id: 'disputes',
    title: 'Disputes & Appeals',
    technicalTerm: 'openDispute(), resolveDispute(), appealDispute()',
    category: 'Safety & Exit',
    readTimeMin: 3,
    targetRoute: 'disputes',
    actionLabel: 'Open Disputes',
    whatIsIt:
      'A formal process to contest penalties, reputation changes, contribution records, or membership decisions with evidence and conflict-free review.',
    whyItExists:
      'Gives every member fair recourse if a penalty was assessed unfairly or during an unacknowledged issue.',
    whenToUse:
      'When you disagree with a finalized penalty or governance/membership action and have supporting evidence.',
    howToUse: [
      'Open Disputes & Appeals.',
      'Select the category, subject member address, Reference ID (e.g., Penalty #), and evidence hash/note, then submit.',
      'An unconflicted Established+ member resolves the dispute; if denied, a single appeal is permitted before the appeal deadline.',
    ],
    whatHappensNext:
      'If upheld, penalties can be voided and reputation restored; locked dispute collateral is released.',
    risksAndResponsibilities:
      'Opening a dispute temporarily locks dispute collateral to deter spam, and only one appeal is allowed.',
    practicalExample:
      'A member contests Penalty #1 with an evidence hash; an unconflicted Established reviewer upholds it and voids the penalty.',
    flowSteps: ['Submit Dispute', 'Lock Dispute Bond', 'Conflict-Free Review', 'Optional 1 Appeal'],
  },
  {
    id: 'member-exit',
    title: 'Member Exit & Settlement',
    technicalTerm: 'requestExit(), claimExitSettlement(), claimIlliquidExitShare()',
    category: 'Safety & Exit',
    readTimeMin: 3,
    targetRoute: 'exit',
    actionLabel: 'Open Leave Group & Settle',
    whatIsIt:
      'A deterministic way to leave the group, deduct any outstanding liabilities, recover your security deposit, and claim your share of liquid and illiquid funds.',
    whyItExists:
      'Members should never be trapped in a group, nor should an exit drain active investments mid-flight.',
    whenToUse:
      'When you decide to permanently leave the SquadVault group.',
    howToUse: [
      'Open Leave Group & Settle (Member Exit).',
      'Click "Request Voluntary Exit" and confirm.',
      'Claim your immediate liquid entitlement + returned security deposit, and later claim your illiquid share as active investments return capital.',
    ],
    whatHappensNext:
      'Your membership becomes exiting, liquid funds are reserved in `pendingExitCapital`, and illiquid shares unlock as returns arrive.',
    risksAndResponsibilities:
      'Outstanding liabilities are deducted from settlement; exiting removes active voting rights.',
    practicalExample:
      'An exiting member immediately claims 0.08 AVAX liquid + 0.05 AVAX security deposit, and claims the remaining 0.02 AVAX once an active investment returns.',
    flowSteps: ['Request Exit', 'Deduct Liabilities', 'Claim Liquid + Deposit', 'Claim Illiquid Returns'],
  },
  {
    id: 'emergency-pause',
    title: 'Emergency Pause',
    technicalTerm: 'approveGuardianPause() Multi-Sig',
    category: 'Safety & Exit',
    readTimeMin: 2,
    targetRoute: 'security',
    actionLabel: 'Open Safety & Pause Controls',
    whatIsIt:
      'A circuit breaker that freezes new proposals and disbursements when the required number of Guardians approve a pause.',
    whyItExists:
      'Stops potential exploits or urgent anomalies while keeping all funds safely inside the contract.',
    whenToUse:
      'Only when Guardians detect an active threat, bug, or emergency.',
    howToUse: [
      'Guardians open Safety & Pause Controls (Security Center).',
      'Each Guardian clicks "Approve Emergency Pause".',
      'Once threshold approvals are reached, `paused()` becomes true; Guardians later approve unpause to resume.',
    ],
    whatHappensNext:
      'All paused-guarded functions halt immediately, with a clear red banner shown across every page.',
    risksAndResponsibilities:
      'Pausing NEVER allows Guardians to move or withdraw funds—it only freezes actions.',
    practicalExample:
      'Both Genesis Guardians approve a pause (2/2), freezing disbursements until the issue is cleared and both approve unpause.',
    flowSteps: ['Guardian Approves', 'Threshold Reached', 'Vault Paused', 'Guardians Unpause'],
  },
  {
    id: 'group-dissolution',
    title: 'Group Dissolution & Inactivity Protection',
    technicalTerm: 'Inactivity Threshold, Reactivation Window & Pro-Rata Dissolution',
    category: 'Safety & Exit',
    readTimeMin: 3,
    targetRoute: 'exit',
    actionLabel: 'View Dissolution Controls',
    whatIsIt:
      'Automatic protection ensuring funds are never permanently stranded if a group goes completely inactive.',
    whyItExists:
      'If members stop participating for 60 days, anyone can trigger a 14-day reactivation window—and if nobody reactivates, dissolve the group fairly.',
    whenToUse:
      'When no on-chain activity has occurred for the inactivity threshold (60 days), or when a Dissolution supermajority vote passes.',
    howToUse: [
      'Monitor Last Activity on Safety & Pause Controls (Security Center).',
      'After the inactivity threshold, trigger "Start Reactivation Window" (14 days).',
      'If not reactivated in time, trigger Inactivity Dissolution and claim your pro-rata share + security deposit on Member Exit.',
    ],
    whatHappensNext:
      'The group enters `dissolved = true`, halting new investments and letting every member claim their fair share.',
    risksAndResponsibilities:
      'Active members can cancel dissolution during the 14-day window by clicking "Reactivate Group".',
    practicalExample:
      'After 60 days of silence and a 14-day reactivation window with no reactivation, members dissolve the club and claim their pro-rata AVAX.',
    flowSteps: ['60d Inactivity', '14d Reactivation Window', 'Dissolve Group', 'Claim Pro-Rata Share'],
  },
];
