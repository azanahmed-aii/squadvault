# SquadVault — GIKI BASECAMP / Team1 Hackathon Submission

## Project Name
**SquadVault**  
*Trust your squad. Govern your money. Protect everyone's contribution.*

---

## Short Description
SquadVault is a decentralized group investment and governance platform built on the **Avalanche Fuji C-Chain (Chain ID `43113`)**. It enables friend groups, investment clubs, and student/founder syndicates to pool AVAX, enforce equal 1-member-1-vote governance, segregate security collateral from investment capital, and execute investments through a Two-Key (Vote + 24-Hour Cooling-Off Vault) security pipeline.

---

## Full Project Description
Informal group investments and savings clubs often fail due to custody risk (one admin holding all funds), unclear contribution tracking, wealth-skewed voting, or rushed capital deployment without an independent review window.

SquadVault replaces informal trust with deterministic on-chain rules enforced by `GroupVault.sol` and its linked Solidity libraries (`VaultGovernanceLib` and `VaultOperationsLib`) on Avalanche Fuji. Every member holds strictly **1 vote regardless of capital contributed**, security collateral is segregated from investable liquidity, and every investment must pass two distinct on-chain keys:
1. **Key 1 (Governance Approval & Reservation):** A `ceil(2/3)` supermajority vote (with `ceil(60%)` quorum) reserves capital from `availableCapital` into `reservedCapital` and starts a **24-hour Cooling-Off Vault** window.
2. **Key 2 (Challenge Window & Execution):** If unchallenged (or if challenges are resolved as rejected by an Established+ conflict-free reviewer), the investment is executed to a governance-whitelisted `approvedRecipient`, subject to a **30% max concentration cap** (overridable only by a **75% supermajority**).

A 13-module React + TypeScript + ethers.js v6 dashboard connects directly to `GroupVault.sol` via injected EVM wallets (MetaMask / Core Wallet) and an Avalanche Fuji JSON-RPC read provider.

---

## Problem Statement
Group investing among peers and small syndicates suffers from four recurring failure modes:
1. **Custodial & Founder Risk:** Traditional multi-sigs or shared wallets give founders or admins unilateral ability to sweep or withdraw pooled funds.
2. **Plutocratic Capture:** Token-weighted voting lets the largest contributor override the rest of the group.
3. **Impulsive or Unvetted Capital Deployment:** Groups lack a built-in cooling-off period and structured challenge mechanism before funds leave the treasury.
4. **Unclear Accountability & Exit Friction:** Late contributions, collateral vs. contribution accounting, and member exits while capital is illiquid often cause disputes or deadlocks.

---

## Proposed Solution
SquadVault solves these problems at the smart-contract level on Avalanche Fuji:
- **Zero Unilateral Fund Access:** `GroupVault.sol` has **no** `ownerWithdraw`, `sweepTreasury`, or `emergencyDrain` function. Emergency Guardians hold **pause-only** multi-sig authority (`guardianThreshold = 2`) and cannot move funds.
- **1 Member = 1 Vote Always:** Voting power is strictly 1 vote per eligible active member (`Probationary` members have a 7-day `votingMaturityPeriod` and cannot vote on active investment execution).
- **Strict Capital & Collateral Segregation:** `VaultState` tracks `availableCapital`, `reservedCapital`, `investedCapital`, `totalSecurityCollateral`, `pendingExitCapital`, and `marketplaceEscrow` separately.
- **Two-Key Investment & Cooling-Off Vault:** Investments require `ceil(2/3)` approval, a 24-hour `coolingOffDuration`, anti-spam challenge limits (`maxChallengesPerProposal = 2`), conflict-free Established+ dispute/challenge reviewers, and whitelisted recipients.
- **Deterministic Reputation & Orderly Exit:** Wealth-independent `reliabilityScore` drives tier advancement (`Probationary` → `Active` → `Established` → `Veteran`), while exiting members receive immediate liquid entitlement plus tracked claims on illiquid invested capital as returns arrive.

---

## How the Application Works
1. **Deployment & Genesis Setup:** `scripts/deploy.ts` deploys `VaultGovernanceLib`, `VaultOperationsLib`, and `GroupVault` to Avalanche Fuji (`43113`), initializing the Founder and any configured Genesis Extra Guardians (`Veteran` tier, `isGuardian = true`) and approved recipients. During initial setup (`!initialSetupClosed`), the Founder can register initial members; once setup is closed (or any proposal is created), new members are onboarded via a passed `Routine` governance proposal (`approvedOnboarding[wallet] = true`).
2. **Contributions & Collateral:** Members deposit cycle contributions (`depositContribution`) and separate security collateral (`depositCollateral`) in native **AVAX** (`msg.value`). Excess unlocked collateral can be withdrawn via `withdrawExcessCollateral`.
3. **Governance & Two-Key Investments:** Eligible members create proposals (`createProposal`), vote (`castVote`), and finalize (`finalizeProposal`). Investment proposals reserve capital and enter a 24-hour Cooling-Off period where non-probationary members can challenge (`challengeInvestment`) and conflict-free Established+ members can resolve (`resolveChallenge`). After cooling-off, `executeInvestment` transfers AVAX to the whitelisted recipient, and `recordInvestmentReturn` returns principal and PnL.
4. **Accountability, Marketplace & Exit:** Bounded penalties (`assessPenalty` / `finalizePenalty`), hardship requests (`requestHardship`), voluntary Commitment Marketplace offers (`createMarketplaceOffer`, `acceptMarketplaceOffer`, `fulfillMarketplaceOffer`, `repayMarketplaceAdvance`), formal disputes with single appeal (`openDispute`, `resolveDispute`, `appealDispute`), orderly exits (`requestExit`, `claimExitSettlement`, `claimIlliquidExitShare`), and inactivity dissolution (`startReactivationWindow`, `reactivateGroup`, `triggerInactivityDissolution`, `claimDissolutionShare`) complete the lifecycle.

---

## Main Features

### Implemented Features
- **Core Vault & Capital Accounting (`GroupVault.sol`, `VaultOperationsLib.sol`):** Native AVAX treasury with segregated buckets (`availableCapital`, `reservedCapital`, `investedCapital`, `totalSecurityCollateral`, `pendingExitCapital`, `marketplaceEscrow`) and cycle management (`advanceCycle`).
- **1-Member-1-Vote Governance & Two-Key Investments (`VaultGovernanceLib.sol`, `GovernanceMath.sol`):** 7 proposal types (`Routine`, `Investment`, `RuleChange`, `QuotaAdjustment`, `GuardianChange`, `FounderReplacement`, `Dissolution`), `ceil(60%)` quorum, `ceil(2/3)` supermajority, `75%` concentration exception, 24h Cooling-Off Vault, and whitelisted recipients.
- **Membership Tiers & Wealth-Independent Reputation (`ReputationEngine.sol`):** 4 deterministic tiers (`Probationary`, `Active`, `Established`, `Veteran`), 7-day voting maturity, and `reliabilityScore` tracking.
- **Accountability, Marketplace & Exit Modules (`VaultOperationsLib.sol`, `GroupVault.sol`):** Bounded penalty tiers, hardship requests, Commitment Marketplace escrow offers, dispute resolution with 1 appeal, 2-of-N pause-only Emergency Guardians, orderly exit with illiquid share settlement, and inactivity dissolution.
- **13-Module Frontend Dashboard (`frontend/src/pages/`):** Full React + TypeScript UI covering `DashboardPage`, `MembersPage`, `ContributionsPage`, `CollateralPage`, `TreasuryPage`, `GovernancePage`, `CoolingOffPage`, `InvestmentsPage`, `MarketplacePage`, `DisputesPage`, `SecurityCenterPage`, `MemberExitPage`, and `SettingsPage`, wired to live contract state via `useVault` and `useWallet` (MetaMask / Core Wallet).

### Partially Implemented / Known Limitations
- **Governance `RuleChange` UI Scope:** `GovernancePage.tsx` exposes 4 `RuleParam` options in its dropdown (`ApprovedRecipient`, `MaxConcentrationBps`, `CoolingOffDuration`, `QuorumBps`) rather than all 16 `RuleParam` enum values defined in `ISquadVaultTypes.sol` (e.g., `InitialSetupClosed` and `AdvancementCriteria` exist on-chain but are not in the UI dropdown).
- **Internal Onboarding State Getters:** `initialSetupClosed` and `approvedOnboarding[address]` are stored inside `VaultState internal _state` without public ABI view getters; onboarding approval is verified via `Routine` proposal `Executed` status or `staticCall`.
- **Constructor Guardian Threshold Guard:** `GroupVault`'s constructor does not enforce `guardianThreshold <= 1 + initialExtraGuardians.length` in Solidity; it relies on valid deployment parameters.
- **Local Production Build Memory Constraint:** `tsc --noEmit` passes with 0 errors, while a recent `vite build` run on the local development machine hit a Node.js out-of-memory error due to low free host RAM (`0.6 GB`).
- **Contract Source Verification:** Snowtrace source verification is not automated in `scripts/deploy.ts`.

### Planned / Future Features (Not Yet Implemented)
- **Avalanche Mainnet (`43114`) Deployment:** Currently deployed only on **Avalanche Fuji testnet (`43113`)**.
- **Automated Block Explorer Verification & Event Indexing:** Dedicated subgraph/indexer and automated Snowtrace verification.
- **Third-Party Security Audit:** External smart contract audit prior to any mainnet launch.

---

## What Makes the Project Unique
- **Pause-Only Emergency Guardians + Zero Admin Drain:** Guardians (`Veteran` members) can only pause/unpause the vault via threshold approval—there is no backdoor, owner sweep, or admin withdrawal function anywhere in the contract.
- **Two-Key Investment Pipeline with Conflict-Free Challenge Review:** Separates voting approval from fund release via a mandatory 24-hour Cooling-Off Vault where challenges must be adjudicated by a conflict-free `Established` or `Veteran` member.
- **Strict Collateral Segregation & Wealth-Independent Reputation:** Security collateral cannot be commingled with investable capital, and reputation/voting power cannot be bought with larger deposits.
- **EIP-170 Modular Library Architecture:** Complex multi-module governance and operations fit cleanly under the 24,576-byte EVM bytecode limit using linked `delegatecall` libraries (`VaultGovernanceLib` and `VaultOperationsLib`).

---

## How It Is Built
- **Smart Contract Architecture:** `GroupVault.sol` inherits `ReentrancyGuard`, `Pausable` (OpenZeppelin v5), `GroupVaultStorage`, and `IGroupVault`, delegating heavy governance and operational logic to `VaultGovernanceLib.sol` and `VaultOperationsLib.sol` while sharing `VaultState internal _state` layout. Pure math and scoring helpers reside in `GovernanceMath.sol` and `ReputationEngine.sol`.
- **Compiler & Bytecode Constraints:** Compiled with Solidity `0.8.24` (`viaIR: true`, optimizer `runs: 50`) in Hardhat to keep `GroupVault` and its libraries within EIP-170 size limits.
- **Frontend Integration:** `frontend/src/config/deployments.ts` stores the deployed Fuji addresses and exported `GROUP_VAULT_ABI`. `frontend/src/services/blockchain/groupVault.ts` and `wallet.ts` use `ethers` v6 (`BrowserProvider` for injected wallets and `JsonRpcProvider` with `https://avalanche-fuji-c-chain-rpc.publicnode.com` fallback for read-only access), while `useVault.tsx` hydrates on-chain state and debounces event-driven refreshes.

---

## Technologies and Tools Used
- **Blockchain & Smart Contracts:** Solidity `^0.8.24`, OpenZeppelin Contracts `^5.1.0`, Hardhat `^2.22.18`, `@nomicfoundation/hardhat-toolbox` `^5.0.0`, `dotenv`, `ts-node`, TypeScript `^5.6.3`
- **Frontend:** React `^18.3.1`, TypeScript `^5.6.3`, Vite `^6.0.5`, Tailwind CSS `^3.4.17`, `ethers` `^6.13.4`, `lucide-react` `^0.469.0`, `recharts` `^2.15.0`
- **Wallets & Network:** MetaMask / Core Wallet (EIP-1193 injected provider), Avalanche Fuji C-Chain (`43113`), `publicnode.com` Fuji JSON-RPC endpoint

---

## Avalanche Integration
- **Network:** **Avalanche Fuji C-Chain Testnet** (Chain ID `43113`, hex `0xa869`, native currency `AVAX`, 18 decimals). *(Not deployed on Avalanche Mainnet.)*
- **Native AVAX Accounting:** Contributions, security collateral, investment disbursements, PnL returns, marketplace escrow, and member exit settlements all operate natively in AVAX (`msg.value`).
- **Hardhat & Frontend Configuration:** Configured in `hardhat.config.ts` (`fuji` network, chain ID `43113`) and `frontend/src/config/network.ts` (`AVALANCHE_FUJI`).

---

## Smart Contract Deployment Address
Deployed on **Avalanche Fuji C-Chain (Chain ID `43113`)** (`deployedAt`: `2026-11-28T00:15:58.132Z`, recorded in `frontend/src/config/deployments.ts`):

- **GroupVault:** `0x051dad0dC4b569D13031b7750a3FcC005EEfc9F9`
- **VaultGovernanceLib:** `0xa63A02D8f9590C18Bc0Ae68d6735Fdcc7CAF131c`
- **VaultOperationsLib:** `0x31bFF681bbA30F7Cf278889Da54F79B4a198fA9d`
- **MockAVAX:** Not deployed (`""`, native AVAX is used)

---

## Testnet Explorer Link
- **GroupVault (Fuji Snowtrace):** https://testnet.snowtrace.io/address/0x051dad0dC4b569D13031b7750a3FcC005EEfc9F9
- **VaultGovernanceLib (Fuji Snowtrace):** https://testnet.snowtrace.io/address/0xa63A02D8f9590C18Bc0Ae68d6735Fdcc7CAF131c
- **VaultOperationsLib (Fuji Snowtrace):** https://testnet.snowtrace.io/address/0x31bFF681bbA30F7Cf278889Da54F79B4a198fA9d

---

## Testing
Executed locally with `npx.cmd hardhat test` across 4 test suites in `test/`:
- `test/GroupVault.core.test.ts` (7 tests): EIP-170 bytecode size under 24,576 bytes, founder initialization & zero unilateral withdrawal, initial setup onboarding & post-setup lock, probationary restrictions & 7-day voting maturity, collateral segregation & wealth-independent reliability, genesis extra guardians & 2-of-2 pause, invalid/duplicate genesis guardian rejection.
- `test/GroupVault.governance.test.ts` (4 tests): `ceil(60%)` quorum & routine tie rejection, `ceil(2/3)` supermajority, 30% concentration cap & 75% exception, 24h Cooling-Off Vault, challenge cap, conflict-free review & PnL returns, upheld challenge cancellation & `RuleChange`.
- `test/GroupVault.modules.test.ts` (5 tests): bounded penalties & dispute locking/appeal, Commitment Marketplace voluntary offers, multi-guardian pause-only controls & ceremonial founder replacement, orderly exit with illiquid capital & inactivity dissolution, hardship request penalty blocking & `QuotaAdjustment`.
- `test/GroupVault.e2e-demo.test.ts` (1 test): 15-step end-to-end demo sequence across Founder, Member A, and Member B.

**Observed Result:** **`17 passing (5s)`**, `0 failing`.
