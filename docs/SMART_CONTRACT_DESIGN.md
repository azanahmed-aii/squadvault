# SquadVault — Smart Contract Design

## 1. Design Goals & Constraints

- **Target EVM:** Solidity `^0.8.24` with `viaIR` or modular architecture to remain well within the EIP-170 24 KB contract size limit on Avalanche Fuji C-Chain (`43113`).
- **Libraries:** OpenZeppelin Contracts v5 (`ReentrancyGuard`, `Pausable`, `IERC20`, `SafeERC20`).
- **Native Asset:** AVAX (`msg.value` / native transfers) as primary group asset, plus `MockAVAX.sol` (optional wrapped ERC-20 helper for deterministic test scenarios).
- **Custom Errors & Rich Events:** Gas-efficient custom errors and indexed events for every state transition so the React frontend can reconstruct full history from chain logs.

---

## 2. Contract Architecture

To avoid a monolithic contract hitting the 24,576-byte limit while preserving a single unified treasury and clean frontend integration, SquadVault uses a **Modular Vault Architecture**:

```text
contracts/
├── interfaces/
│   ├── ISquadVaultTypes.sol     # Shared enums, structs, custom errors, events
│   └── IGroupVault.sol          # External interface consumed by frontend ABI
├── libraries/
│   ├── GovernanceMath.sol       # Quorum ceil(60%), supermajority ceil(2/3), concentration checks
│   └── ReputationEngine.sol     # Deterministic 0-100 reliability score & tier advancement math
├── GroupVaultStorage.sol        # Segregated state variables & mappings
├── GroupVault.sol               # Main deployable contract (Treasury, Membership, Governance,
│                                # Two-Key Investments, Cooling-Off, Marketplace, Disputes, Exit)
└── MockAVAX.sol                 # Optional ERC-20 test token for unit/integration test harnesses
```

> **Note on Modularity:** Pure/view math (`GovernanceMath`, `ReputationEngine`) and shared types (`ISquadVaultTypes`) are separated into libraries/interfaces. If `GroupVault.sol` approaches 20 KB during Phase 2 compilation, feature modules (e.g., `MarketplaceModule` or `DisputeModule`) will be extracted into linked libraries (`external` library functions using `delegatecall`) or companion contracts with strict vault-only authorization so bytecode remains compact without fragmenting treasury custody.

---

## 3. Core Accounting & Treasury Invariants

### 3.1 Segregated Buckets
`GroupVault` tracks five distinct financial buckets in wei:
1. `availableCapital`: Liquid investment funds ready for proposals.
2. `reservedCapital`: Funds locked for approved proposals in the Cooling-Off Vault.
3. `investedCapital`: Historical/active principal deployed to external recipients (tracked off-balance once transferred, reconciled on return).
4. `totalSecurityCollateral`: Sum of all `member.collateralBalance` (strictly isolated from investment capital).
5. `pendingExitCapital`: Settled but unclaimed exit entitlements / collateral refunds (pull-payment pattern).

### 3.2 Solvency Invariant
At all times, the native AVAX balance held by `GroupVault` MUST satisfy:

```solidity
address(this).balance >= availableCapital + reservedCapital + totalSecurityCollateral + pendingExitCapital
```
*(Any excess represents unallocated investment returns/yield awaiting `recordInvestmentReturn` distribution.)*

### 3.3 Concentration Limit & Anti-Bypass
- Default `maxConcentrationBps = 3000` (30.00% of `availableCapital + reservedCapital + investedCapital`).
- Exception proposals (`isConcentrationException = true`) require a configurable higher threshold (e.g., `7500` bps = 75% supermajority) and are still capped by `availableCapital >= requestedCapital`.
- **Two-Key Investment Enforcement:**
  - **Key 1 (Democratic Approval):** `proposal.status == Approved`, `totalVotesCast >= quorumRequired`, `yesVotes >= approvalThreshold`, voter eligibility verified at `proposal.createdAt`.
  - **Key 2 (Smart Contract Verification):** `!paused()`, `availableCapital >= requestedCapital`, `concentrationCheckPasses`, `approvedRecipients[recipient] == true`, `!proposal.executed`, `coolingOffCompleted`, `!activeBlockingChallenge`.

---

## 4. Membership Hierarchy & Configurability

### 4.1 Levels (`enum MembershipLevel`)
1. `Probationary` (Level 1): View info, deposit contributions & collateral. **Cannot vote on active investment execution (`Investment` proposals)**; subject to 7-day voting maturity (`joinedAt + votingMaturityPeriod`).
2. `Active` (Level 2): Participates in investment proposals, votes on eligible decisions, manages commitments.
3. `Established` (Level 3): Qualifies for higher commitment limits, independent dispute review, investment reviews.
4. `Veteran` (Level 4): Qualifies for Emergency Guardian nomination, mentorship, governance oversight.

### 4.2 Configurable `AdvancementConfig`
Each level transition (`1->2`, `2->3`, `3->4`) reads from configurable on-chain structs:
- `minMembershipDuration` (seconds)
- `minCompletedCycles` (count)
- `minReliabilityScore` (0–100)

**Invariant:** `votingWeight` is **always 1** for every eligible member regardless of level or capital contributed.

---

## 5. Contributions, Collateral, Penalties & Reputation

### 5.1 Contributions & 3-Month Cycles
- Standard commitment cycle duration: `90 days` (`7_776_000` seconds), configurable at group creation / governance update.
- Members agree to a fixed `contributionQuota` (in wei). Changes require a `RuleChange` governance proposal.
- Every deposit records `ContributionRecord(cycleId, member, amount, timestamp, onTime)` and decrements `outstandingObligation`.

### 5.2 Collateral & Bounded Penalty Tiers
- Collateral is deposited via `depositCollateral()` and withdrawn via `withdrawExcessCollateral(amount)` (only when no active obligations, defaults, or locked disputes exist).
- **Grace Period:** `7 days` (`604_800` seconds) past `dueDate`.
- **Penalty Tiers (`PenaltyTier[]`):** Configurable array, e.g.:
  - Tier 1 (1–7 days past grace): 2% (`200 bps`) of missed amount
  - Tier 2 (8–21 days past grace): 5% (`500 bps`) of missed amount
  - Tier 3 (22+ days past grace): 10% (`1000 bps`) of missed amount
- **Hard Cap:** Total penalty per default is capped at `maxPenaltyBps` (e.g., 15% = `1500 bps`), adjusted downward for high reliability scores and upward (within cap) for repeated defaults.
- **Hardship & Disputes:** Members can call `requestHardship(cycleId, reason)` during/before grace or `disputePenalty(penaltyId, evidenceHash)` to lock the disputed collateral amount until independent review completes.

### 5.3 Transparent Reputation Calculation
- **Reliability Score (0–100):**
  Starts at `70` (configurable baseline). Deterministic updates:
  - On-time contribution: `+3` (capped at `100`)
  - Completed 3-month cycle: `+5`
  - Late within grace period: `-2`
  - Default / missed after grace: `-12`
  - Upheld rule violation: `-10`
  - Overturned penalty via dispute: full restoration
  - **Crucial Rule:** `contributedCapital` and investment losses NEVER alter `reliabilityScore`.
- **Investor Profile:** `experienceLevel`, `RiskPreference` (`Conservative`, `Balanced`, `Aggressive`), `proposalsCreated`, `investmentsBacked`.
- **Capital Profile:** `totalContributed`, `allocatedCapital`, `outstandingObligations`, dynamically computed `economicEntitlement`.

---

## 6. Governance & Voting Math

Let `E` = `eligibleVoterCount` snapshotted at `proposal.createdAt` (for `Investment` proposals, excludes `Probationary` members and members with `block.timestamp < joinedAt + votingMaturityPeriod`).

- **Quorum:**
  $$\text{quorum} = \left\lceil \frac{60 \times E}{100} \right\rceil = \frac{60 \cdot E + 99}{100}$$
- **Routine Majority (`Routine`, `Hardship`, `QuotaAdjustment`):**
  Passes iff `totalVotes >= quorum` AND `yesVotes > noVotes` (ties strictly fail).
- **Two-Thirds Supermajority (`Investment`, `RuleChange`, `GuardianChange`, `FounderReplacement`):**
  Let `V = yesVotes + noVotes` (`totalVotesCast`).
  $$\text{requiredYes} = \left\lceil \frac{2 \times V}{3} \right\rceil = \frac{2 \cdot V + 2}{3}$$
  Passes iff `V >= quorum` AND `yesVotes >= requiredYes` AND `yesVotes > noVotes`.
- **Concentration Exception (`isConcentrationException == true`):**
  Requires `exceptionThresholdBps` (default `7500` = 75% of `V`, i.e. `(75 * V + 99) / 100`) AND `V >= quorum`.

---

## 7. Cooling-Off Vault & Anti-Spam Challenges

1. When an `Investment` proposal passes Key 1 (`finalizeProposal`), capital is moved `availableCapital -> reservedCapital`, and `coolingOffEnd = block.timestamp + coolingOffDuration` (default `24 hours`).
2. During `[now, coolingOffEnd]`, any non-probationary member may submit a challenge via `challengeInvestment(proposalId, reason, evidenceHash)`.
3. **Anti-Blockade Safeguards:**
   - A member can challenge a given proposal at most once.
   - Maximum `maxChallengesPerProposal` (e.g., 2) review cycles per proposal to prevent infinite griefing.
   - Challenge pauses execution and routes to conflict-free `Established`/`Veteran` reviewers (or governance override) who must resolve (`uphold` -> cancels proposal & releases `reservedCapital` to `availableCapital`, or `dismiss` -> allows execution once cooling-off elapses).
4. Once `block.timestamp >= coolingOffEnd` and no unresolved upheld challenge exists, `executeInvestment(proposalId)` runs Key 2 verification and transfers `requestedCapital` to `recipient`.

---

## 8. Commitment Marketplace

Supports three voluntary arrangement types (`ArrangementType`):
1. `TemporaryAdvance`: Helper fronts AVAX toward a member's or group's shortfall with agreed repayment terms.
2. `AdditionalContribution`: Helper contributes extra investment capital, increasing their capital share.
3. `VoluntaryTransfer`: Helper voluntarily assumes part/all of an offered commitment quota (only active when both parties explicitly accept).

**Rules:**
- Offer specifies `targetMember` (or `address(0)` for group pool shortfall), `amount`, `arrangementType`, `terms`, `repaymentDeadline`.
- Lifecycle: `Open -> Accepted -> Fulfilled` or `Cancelled`.
- Zero automatic obligation transfers: `acceptOffer(offerId)` MUST be called by the explicit counterparty (or governance/recipient where applicable) and transfers funds cleanly.

---

## 9. Disputes, Emergency Guardians & Exit/Dissolution

- **Disputes:** Covers `Penalty`, `Reputation`, `Contribution`, `Membership`, `InvestmentRule`. Tracks `evidenceHash`, `lockedAmount`, `conflictedAddresses` (disputer, subject, proposer), `reviewer`, `resolution`, and `appealed` flag (one appeal to full governance).
- **Emergency Guardians:** Appointed/removed solely via `GuardianChange` governance proposals (`Veteran` tier eligible). `pause()` / `unpause()` requires `guardianThreshold` (e.g., 2-of-3) guardian approvals. Guardians have **no** fund movement functions.
- **Founder Replacement:** A `FounderReplacement` supermajority proposal transfers the non-privileged `founder` designation (ceremonial/group creator label only; never grants withdrawal rights).
- **Member Exit:** `requestExit()` freezes new obligations for the exiting member, computes `entitlement = (totalContributed + realizedNetPnL - outstandingObligations)`, holds illiquid invested share as `pendingIlliquidShare` until investments return, and immediately allows claiming liquid entitlement + eligible `collateralBalance` (minus locked dispute amounts).
- **Group Dissolution:** Triggered if group inactivity exceeds `inactivityThreshold` without reactivation during `reactivationWindow` (or via supermajority `Dissolution` vote). Settles obligations, distributes liquid treasury pro-rata, and returns remaining collateral.

---

## 10. Custom Errors & Events (Summary)

Key custom errors: `NotMember()`, `ProbationaryRestricted()`, `VotingMaturityNotMet()`, `AlreadyVoted()`, `ProposalNotActive()`, `QuorumNotReached()`, `ConcentrationLimitExceeded()`, `CoolingOffActive()`, `ChallengeLimitReached()`, `UnapprovedRecipient()`, `InsufficientAvailableCapital()`, `CollateralLockedInDispute()`, `ConflictedReviewer()`, `UnauthorizedGuardian()`, `UnilateralWithdrawalForbidden()`, `InvalidZeroAmount()`.

All state mutations emit indexed events (`GroupInitialized`, `MemberRegistered`, `MemberAdvanced`, `ContributionRecorded`, `CollateralDeposited`, `PenaltyAssessed`, `ProposalCreated`, `VoteCast`, `CapitalReserved`, `InvestmentChallenged`, `InvestmentExecuted`, `MarketplaceOfferCreated`, `MarketplaceOfferAccepted`, `DisputeOpened`, `DisputeResolved`, `GuardianPauseApproved`, `ExitRequested`, `ExitSettled`, `GroupDissolved`).
