# SquadVault — Security Review & Hackathon Demo Guide

## 1. Smart Contract Security Review Summary

### Architecture & Size Compliance (EIP-170)
- `GroupVault.sol` delegates governance and operational logic to two external linked libraries (`VaultGovernanceLib.sol` and `VaultOperationsLib.sol`) sharing a single `VaultState` storage struct in `GroupVaultStorage.sol`.
- All deployed contracts are under the **24,576-byte** EIP-170 limit (`GroupVault`: 19,641 bytes; `VaultGovernanceLib`: 12,711 bytes; `VaultOperationsLib`: 12,918 bytes).

### Key Invariants & Controls Verified
1. **No Unilateral Founder Withdrawal:** `GroupVault` exposes zero `ownerWithdraw`, `sweepTreasury`, or `emergencyDrain` functions. Founder holds 1P1V voting power only after `closeInitialSetup()`.
2. **Reentrancy Protection:** `GroupVault` inherits OpenZeppelin `ReentrancyGuard` and protects all ETH/AVAX-transferring entrypoints (`depositContribution`, `depositCollateral`, `withdrawExcessCollateral`, `executeInvestment`, `recordInvestmentReturn`, `createMarketplaceOffer`, `acceptMarketplaceOffer`, `repayMarketplaceAdvance`, `cancelMarketplaceOffer`, `claimExitSettlement`, `claimIlliquidExitShare`, `claimDissolutionShare`).
3. **Segregated Accounting & Solvency:** `availableCapital`, `reservedCapital`, `investedCapital`, `totalSecurityCollateral`, `pendingExitCapital`, and `marketplaceEscrow` are tracked independently and verified by `assertSolvencyInvariant`:
   `vaultBalance >= availableCapital + reservedCapital + totalSecurityCollateral + pendingExitCapital + marketplaceEscrow`.
4. **Two-Key Investment & Cooling-Off Vault:** Investments require member supermajority (`ceil(2/3)`), 30% concentration limit (or `75%` explicit exception), approved recipient allowlist, and a mandatory 24-hour `ApprovedCoolingOff` window during which any active member can submit a challenge (capped at `maxChallengesPerProposal`).
5. **Conflict-Free Dispute & Challenge Resolution:** Reviewers must be `Established` or `Veteran` and cannot be the proposer, recipient, challenger, initiator, or subject member.
6. **Multi-Guardian Pause-Only Controls:** Guardians can only vote to pause/unpause once `guardianThreshold` is met; guardians cannot move or seize treasury funds.

---

## 2. 15-Step Hackathon Demo Sequence

Automated end-to-end verification is implemented in `test/GroupVault.e2e-demo.test.ts`:

1. **Create SquadVault group** (`Alpha Squad`, Avalanche Fuji Chain ID `43113`)
2. **Register Member A and Member B** and close initial setup
3. **Deposit test AVAX contributions** from Founder, Member A, and Member B
4. **Deposit separate security collateral** into segregated `totalSecurityCollateral`
5. **Inspect 3-part member reputation profiles** (`reliabilityScore`, `experienceRating`, `riskPreference`)
6. **Create investment proposal with disclosures** (`projectName`, `riskDisclosure`, `exitConditions`, `conflictOfInterest`)
7. **Cast 1P1V votes** across matured eligible voters
8. **Verify `ceil(60%)` quorum & `ceil(2/3)` approval**
9. **Reserve investment capital** (`availableCapital -> reservedCapital`)
10. **Start 24h Cooling-Off Vault timer** (`ApprovedCoolingOff`)
11. **Verify 30% concentration limit enforcement** (unexcepted >30% reverts with `ConcentrationLimitExceeded`)
12. **Execute approved investment** (Key 1 + Key 2 checks pass after cooling-off)
13. **Demonstrate missed contribution + grace/penalty** (`assessPenalty` after `contributionWindow + gracePeriod`)
14. **Demonstrate Commitment Marketplace voluntary offer & acceptance** (`TemporaryAdvance`)
15. **Prove founder cannot withdraw treasury funds unilaterally** (no drain/sweep functions exist; solvency invariant holds)
