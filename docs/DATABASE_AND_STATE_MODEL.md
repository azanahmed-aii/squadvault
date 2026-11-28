# SquadVault — Database and State Model

## 1. On-Chain Storage vs. Event Log Model

SquadVault intentionally uses **zero off-chain SQL/NoSQL databases**. All authoritative state resides in Solidity contract storage on Avalanche Fuji C-Chain, supplemented by indexed EVM event logs for historical timelines and frontend caching.

| Data Class | Storage Mechanism | Rationale |
|---|---|---|
| Balances, quotas, votes, collateral, proposals, disputes | Solidity Contract Storage (`mapping` / `struct`) | Enforced atomically by EVM consensus & Two-Key checks |
| Payment ledger, vote history, tx audit trail, guardian logs | Solidity Events (`emit ...`) | Gas-efficient immutable audit history queried via `ethers.js` `queryFilter` |
| Extended evidence documents / rich descriptions | On-chain string or IPFS/SHA-256 hash (`evidenceHash`) | Keeps gas bounded while preserving tamper-evident references |
| UI Preferences / RPC cache | Browser `localStorage` (non-authoritative) | UX convenience only; never trusted for balances or permissions |

---

## 2. Core Entities & Data Structures

### 2.1 Group Configuration (`GroupConfig`)
```typescript
interface GroupConfig {
  groupName: string;
  founder: string;                 // Has 1 vote; zero unilateral withdrawal power
  createdAt: number;
  lastActivityAt: number;
  cycleDuration: number;           // Default: 90 days (7,776,000s)
  gracePeriod: number;             // Default: 7 days (604,800s)
  votingMaturityPeriod: number;    // Default: 7 days (604,800s)
  quorumBps: number;               // Default: 6000 (60%)
  supermajorityBps: number;        // Default: 6667 (ceil 2/3)
  exceptionMajorityBps: number;    // Default: 7500 (75%)
  maxConcentrationBps: number;     // Default: 3000 (30%)
  coolingOffDuration: number;      // Default: 86400s (24 hours)
  maxChallengesPerProposal: number;// Default: 2
  maxPenaltyBps: number;           // Default: 1500 (15%)
  inactivityThreshold: number;     // Default: 60 days
  reactivationWindow: number;      // Default: 14 days
  guardianThreshold: number;       // Default: 2 approvals
  dissolved: boolean;
}
```

### 2.2 Member & Three-Part Reputation Profile
```typescript
enum MembershipLevel {
  Probationary = 1,
  Active = 2,
  Established = 3,
  Veteran = 4,
}

enum RiskPreference {
  Conservative = 0,
  Balanced = 1,
  Aggressive = 2,
}

interface Member {
  wallet: string;
  displayName: string;
  level: MembershipLevel;
  joinedAt: number;
  isActive: boolean;
  isGuardian: boolean;
  exiting: boolean;

  // Commitment & Contribution State
  contributionQuota: bigint;       // Agreed per-cycle quota (wei)
  outstandingObligation: bigint;
  completedCycles: number;
  missedContributions: number;
  onTimeContributions: number;
  consecutiveDefaults: number;

  // Collateral State (Strictly Segregated)
  collateralBalance: bigint;
  requiredCollateral: bigint;
  lockedDisputeCollateral: bigint;

  // A. Reliability Profile
  reliabilityScore: number;        // 0 - 100 (wealth-independent)
  ruleViolations: number;

  // B. Investor Profile
  experienceRating: number;        // 1 - 5
  riskPreference: RiskPreference;
  proposalsCreated: number;
  votesParticipated: number;

  // C. Capital Profile
  totalContributed: bigint;
  allocatedInvestmentCapital: bigint;
  realizedPnL: bigint;             // Signed / tracked via profit & loss accumulators
}
```

### 2.3 Treasury Accounting Model
```typescript
interface TreasurySnapshot {
  availableCapital: bigint;        // Liquid, unreserved investment funds
  reservedCapital: bigint;         // Locked in Cooling-Off Vault
  investedCapital: bigint;         // Active principal deployed to approved recipients
  totalSecurityCollateral: bigint; // Sum of all members' collateral bonds
  totalOutstandingObligations: bigint;
  pendingExitCapital: bigint;      // Claimable exit settlements
  maxSingleInvestmentAllowed: bigint; // 30% of (available + reserved + invested)
}
```

### 2.4 Proposals, Votes & Cooling-Off Vault
```typescript
enum ProposalType {
  Routine = 0,               // Simple majority (>50%)
  Investment = 1,            // Two-thirds + Two-Key + Cooling-Off
  RuleChange = 2,            // Two-thirds majority
  QuotaAdjustment = 3,       // Simple majority (hardship / member quota)
  GuardianChange = 4,        // Two-thirds majority
  FounderReplacement = 5,    // Two-thirds majority
  Dissolution = 6,           // Two-thirds majority
}

enum ProposalStatus {
  Active = 0,
  Defeated = 1,
  ApprovedCoolingOff = 2,
  Challenged = 3,
  ReadyToExecute = 4,
  Executed = 5,
  Cancelled = 6,
}

interface InvestmentMetadata {
  projectName: string;
  description: string;
  requestedCapital: bigint;
  recipient: string;
  expectedDurationDays: number;
  riskDisclosure: string;
  exitConditions: string;
  conflictOfInterest: string;
  isConcentrationException: boolean;
}

interface Proposal {
  id: number;
  proposer: string;
  proposalType: ProposalType;
  title: string;
  createdAt: number;
  votingDeadline: number;
  eligibleVoterSnapshot: number;
  yesVotes: number;
  noVotes: number;
  status: ProposalStatus;
  coolingOffEnd: number;
  challengeCount: number;
  investment?: InvestmentMetadata;
}
```

### 2.5 Commitment Marketplace, Disputes & Exit
```typescript
enum ArrangementType {
  TemporaryAdvance = 0,
  AdditionalContribution = 1,
  VoluntaryTransfer = 2,
}

interface MarketplaceOffer {
  id: number;
  offeror: string;
  beneficiary: string;             // Target member or address(0) for group shortfall
  amount: bigint;
  arrangementType: ArrangementType;
  conditions: string;
  repaymentOrOwnershipTerms: string;
  accepted: boolean;
  fulfilled: boolean;
  cancelled: boolean;
}

enum DisputeCategory {
  Penalty = 0,
  Reputation = 1,
  Contribution = 2,
  Membership = 3,
  InvestmentRule = 4,
}

interface Dispute {
  id: number;
  initiator: string;
  subjectMember: string;
  category: DisputeCategory;
  referenceId: number;             // penaltyId, proposalId, or cycleId
  lockedAmount: bigint;
  evidenceHash: string;
  reviewer: string;                // Must not be initiator, subject, or conflicted
  status: 'Open' | 'UnderReview' | 'Upheld' | 'Rejected' | 'Appealed';
  resolutionNote: string;
}

interface ExitSettlement {
  member: string;
  requestedAt: number;
  liquidEntitlement: bigint;
  collateralReturned: bigint;
  deductedLiabilities: bigint;
  illiquidReservedShare: bigint;
  settled: boolean;
}
```

---

## 3. Core State Machines

### 3.1 Investment Proposal & Two-Key Cooling-Off Lifecycle

```text
  [Create Proposal]
          |
          v
      (Active) ----[Deadline passed & Quorum/Supermajority Failed]----> (Defeated)
          |
     [Key 1 Passed: Quorum >= 60% & Yes >= ceil(2/3)]
          |  (Reserve Capital: available -> reserved)
          v
  (ApprovedCoolingOff: 24h)
          |
          +----[Member submits evidence challenge (count <= max)]----> (Challenged)
          |                                                                |
          |                     +---[Review Dismisses Challenge]-----------+
          |                     +---[Review Upholds Challenge]---> (Cancelled: reserved -> available)
          v
  [24h Elapsed & Unchallenged / Cleared]
          |
          v
  (ReadyToExecute)
          |
     [Key 2 Contract Verification: Balance, 30% Limit, Approved Recipient, !Paused]
          |
          v
      (Executed)  ---> Transfer AVAX to approved recipient; reserved -> invested
```

### 3.2 Collateral & Penalty Dispute State Machine

```text
  [Missed Contribution Past 7-Day Grace]
          |
          +---[Hardship Approved by Governance]---> (Grace Extended / Quota Adjusted)
          |
          v
  [Bounded Tiered Penalty Assessed]
          |
          +---[No Dispute]---> Deduct from Collateral -> Update Reliability Score
          |
          +---[Member Files Dispute + Evidence]---> (Collateral Locked)
                                                          |
                          +---[Independent Reviewer Upholds]---> Penalty Voided, Collateral Unlocked
                          +---[Independent Reviewer Rejects]---> (Optional Appeal) -> Finalize
```

---

## 4. Client-Side Synchronization Strategy

1. **Initial Hydration:** On wallet connection / network match (`43113`), the frontend fetches `GroupConfig`, `TreasurySnapshot`, `Member[]`, `Proposal[]`, `MarketplaceOffer[]`, `Dispute[]`, and `ExitRequest[]` via batched contract view calls.
2. **Real-Time Event Subscription:** `ethers.js v6` `contract.on(...)` listeners trigger targeted re-fetches and push transaction toast notifications with Fuji Explorer links (`https://testnet.snowtrace.io/tx/<hash>`).
3. **Demo Mode Transparency:** Prior to Phase 3 contract deployment (or when no wallet/contract address is configured), the UI displays an explicit **"Preview / Unconnected Mode"** indicator and never fabricates on-chain transaction hashes.
