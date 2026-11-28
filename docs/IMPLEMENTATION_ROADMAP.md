# SquadVault — Implementation Roadmap

This roadmap follows the 6-phase incremental delivery plan defined in the specification. No contracts are deployed to Avalanche Fuji until deployment configuration is explicitly approved.

---

## Phase 1: Architecture, Scaffolding & Frontend Shell *(Complete)*
- [x] Analyze full specification and threat model (Problems A–D).
- [x] Author `SYSTEM_ARCHITECTURE.md`, `SMART_CONTRACT_DESIGN.md`, `DATABASE_AND_STATE_MODEL.md`, `IMPLEMENTATION_ROADMAP.md`.
- [x] Scaffold `squadvault/` directory structure (`frontend/`, `contracts/`, `scripts/`, `test/`, `docs/`).
- [x] Initialize React + TypeScript + Vite + Tailwind CSS + Lucide + Recharts + `ethers` v6.
- [x] Build persistent dark-navy fintech layout with all **13 sidebar routes**, wallet connection header, network indicator (Avalanche Fuji `43113`), transaction notification feed, and reusable UI primitives.
- [x] Verify clean TypeScript compilation and production frontend bundle (`vite build`).

## Phase 2: Smart Contracts & Comprehensive Unit Testing *(Complete)*
- [x] Initialize Hardhat + OpenZeppelin v5 + TypeChain toolchain in root.
- [x] Implement `ISquadVaultTypes.sol`, `GovernanceMath.sol`, `ReputationEngine.sol`, `GroupVault.sol`, and `MockAVAX.sol`.
- [x] Enforce all invariants: 1P1V, 7-day voting maturity, Probationary restrictions, 60% ceiling quorum, 2/3 ceiling supermajority, Two-Key Investment checks, 30% concentration limit, 24h Cooling-Off Vault, segregated collateral, bounded penalty tiers, Commitment Marketplace voluntary acceptance, conflict-free disputes, multi-guardian pause-only controls, member exit, and group dissolution.
- [x] Write and pass full Hardhat test suite covering happy paths, edge cases, and adversarial attacks (double-voting, unilateral founder withdrawal, collateral commingling, concentration bypass, unauthorized pause).

## Phase 3: Avalanche Fuji Deployment *(Scripts Ready — Live Deploy Requires User Approval)*
- [x] Prepare `hardhat.config.ts` and `scripts/deploy.ts` for Avalanche Fuji C-Chain (`43113`) and verify dry-run deployment.
- [ ] Obtain explicit user approval of deployment configuration before running live Fuji deploy.
- [x] Author `scripts/export-abi.ts` and generate pre-deployment `frontend/src/config/deployments.ts` ABI artifact (`isDeployed: false` until live deploy).

## Phase 4: Frontend–Blockchain Integration *(Complete)*
- [x] Connect `WalletContext` to MetaMask & Core Wallet (`window.ethereum`) with automatic Fuji network switching (`wallet_switchEthereumChain` / `wallet_addEthereumChain`).
- [x] Wire live `ethers.js v6` contract reads, writes, pending/confirmed tx notifications, Snowtrace links, and real-time event listeners across all 13 modules (`groupVault.ts`, `useVault.tsx`, and all 13 pages).
- [x] Verify clean TypeScript compilation (`tsc -b`) and production frontend bundle (`vite build`).

## Phase 5: Remaining Features & End-to-End Rule Verification *(Complete)*
- [x] Wire remaining modules: Commitment Marketplace, Cooling-Off challenges, Dispute review/appeals, Emergency Guardian multi-sig pause, Hardship requests, Member Exit settlement, and Group Dissolution.
- [x] Test all governance thresholds, reputation updates, and financial edge cases against live contracts (`npx hardhat test`).

## Phase 6: Security Review, Demo Walkthrough & Presentation Polish *(Complete — Local/Dry-Run Verified)*
- [x] Conduct smart contract security review (reentrancy, overflow, DoS, griefing, access control, EIP-170 size).
- [x] Execute and verify the **15-step Hackathon Demo Sequence** across 3 test wallets (**Founder**, **Member A**, **Member B**) in `test/GroupVault.e2e-demo.test.ts`:
  1. Create SquadVault group
  2. Register Member A and Member B
  3. Deposit test AVAX contributions
  4. Deposit separate security collateral
  5. Inspect 3-part member reputation profiles
  6. Create investment proposal with disclosures
  7. Cast 1P1V votes
  8. Verify ceiling(60%) quorum & ceiling(2/3) approval
  9. Reserve investment capital (`available -> reserved`)
  10. Start 24h Cooling-Off Vault timer
  11. Verify 30% concentration limit enforcement
  12. Execute approved investment (Key 1 + Key 2)
  13. Demonstrate missed contribution + grace/penalty
  14. Demonstrate Commitment Marketplace voluntary offer & acceptance
  15. Prove founder cannot withdraw treasury funds unilaterally
- [x] Finalize presentation & demo guide in `docs/DEMO_AND_SECURITY_GUIDE.md`.
