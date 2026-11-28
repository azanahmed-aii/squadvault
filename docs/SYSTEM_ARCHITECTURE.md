# SquadVault — System Architecture

> **"Trust your squad. Govern your money. Protect everyone's contribution."**

## 1. Executive Summary

SquadVault is a decentralized group investment and governance platform built for friend groups and private investment clubs on **Avalanche Fuji C-Chain** (Chain ID `43113`). It replaces informal spreadsheets, chat-based promises, and single-admin multi-sigs with enforceable on-chain rules: segregated capital vs. security collateral accounting, reputation-aware commitments, democratic one-member-one-vote governance, a Two-Key Investment System, a 24-hour Cooling-Off Vault, a Commitment Marketplace, multi-guardian emergency controls, dispute resolution, and orderly member exit/dissolution.

---

## 2. Architectural Principles

1. **Blockchain-First State (Zero Unnecessary Backend):**
   All authoritative financial balances, membership states, proposals, votes, collateral locks, marketplace offers, disputes, and audit events live on-chain in Solidity smart contracts. No centralized database or custodial server sits between users and their funds.
2. **Non-Custodial & No Unilateral Founder Control:**
   The founder has exactly **one vote** and **zero unilateral withdrawal privileges**. Every treasury movement requires either democratic governance approval + smart contract invariant verification (Two-Key Investment System) or deterministic settlement rules (member exit / collateral release).
3. **Strict Accounting Segregation:**
   Contribution capital, reserved investment capital, active invested capital, security collateral, and exit settlements are tracked in isolated buckets and cannot be commingled.
4. **Defense-in-Depth Against Governance & Operational Failures:**
   - **Majority Error:** 30% concentration limit, mandatory risk & conflict disclosures, Two-Key verification, 24h Cooling-Off Vault with evidence-backed challenges.
   - **Member Default:** 7-day grace period, hardship requests, governance-approved quota adjustments, Commitment Marketplace, capped reputation-weighted penalties.
   - **Dishonest Founder:** 1-person-1-vote, zero admin withdrawals, M-of-N Emergency Guardians (pause-only), governance-driven founder replacement.
   - **Group Inactivity:** Configurable inactivity timer, reactivation window, deterministic dissolution and pro-rata settlement.
5. **Honest Frontend Integration:**
   The frontend uses `ethers.js v6` with MetaMask / Core Wallet (EIP-1193). It never stores private keys, never fakes transaction success, and explicitly labels any placeholder/demo preview data prior to live contract binding.

---

## 3. High-Level System Topology

```text
+-------------------------------------------------------------------------+
|                       FRONTEND (React + Vite + TS)                      |
|  - Dark Fintech Dashboard (13 Persistent Modules)                       |
|  - Wallet Manager (MetaMask / Core Wallet via EIP-1193)                 |
|  - ethers.js v6 Contract Client & Event Stream Listener                 |
|  - Recharts Treasury / Contribution / Reputation Visualizations         |
+------------------------------------+------------------------------------+
                                     |
                          JSON-RPC / EIP-1193 Provider
                     (Avalanche Fuji C-Chain | ID: 43113)
                                     |
+------------------------------------v------------------------------------+
|                    SMART CONTRACT LAYER (Solidity)                      |
|                                                                         |
|  +-------------------------------------------------------------------+  |
|  |                     GroupVault (Core Facade / Router)             |  |
|  +---+--------------------+--------------------+-----------------+---+  |
|      |                    |                    |                 |      |
|  +---v----------+  +------v-------+  +---------v------+  +-------v---+  |
|  | Membership & |  | Treasury &   |  | Governance &   |  | Disputes &|  |
|  | Reputation   |  | Collateral   |  | Two-Key Vault  |  | Guardians |  |
|  +--------------+  +--------------+  +----------------+  +-----------+  |
|                                                                         |
|  +--------------+  +--------------+  +----------------+                 |
|  | Commitments  |  | Commitment   |  | Exit &         |                 |
|  | & Penalties  |  | Marketplace  |  | Dissolution    |                 |
|  +--------------+  +--------------+  +----------------+                 |
+-------------------------------------------------------------------------+
```

---

## 4. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend Framework** | React 18+, TypeScript, Vite | Fast typed SPA with modular domain views |
| **Styling & UI** | Tailwind CSS, Lucide Icons | Dark navy fintech aesthetic, crisp iconography |
| **Charts** | Recharts | Treasury breakdown, commitment compliance, reputation radar/trends |
| **Web3 Client** | `ethers.js` v6 | ABI-typed contract reads/writes, event subscription, Fuji chain switching |
| **Wallets** | MetaMask, Core Wallet (`window.ethereum`) | EIP-1193 signing, multi-account hackathon demo (Founder, Member A, Member B) |
| **Smart Contracts** | Solidity `^0.8.24`, OpenZeppelin v5 | `ReentrancyGuard`, `Pausable`, `SafeERC20`, custom errors |
| **Build & Test** | Hardhat, Mocha/Chai, TypeChain | Unit/integration tests covering all governance & financial invariants |
| **Network** | Avalanche Fuji C-Chain (`43113`) | RPC: `https://api.avax-test.network/ext/bc/C/rpc`, Currency: `AVAX` |

---

## 5. Repository Structure

```text
squadvault/
├── docs/
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── SMART_CONTRACT_DESIGN.md
│   ├── DATABASE_AND_STATE_MODEL.md
│   └── IMPLEMENTATION_ROADMAP.md
├── contracts/                   # Solidity smart contracts & interfaces
├── scripts/                     # Hardhat deployment & demo verification scripts
├── test/                        # Comprehensive Hardhat test suite
└── frontend/                    # React + Vite + TypeScript + Tailwind application
    ├── src/
    │   ├── components/
    │   │   ├── layout/          # Sidebar (13 items), Header, WalletStatus, ToastFeed
    │   │   └── ui/              # Card, Badge, StatTile, Modal, EmptyState, DemoBanner
    │   ├── config/              # Network config (Fuji 43113), navigation, constants
    │   ├── hooks/               # Wallet hook, contract state hooks
    │   ├── pages/               # 13 dedicated dashboard module views
    │   ├── services/
    │   │   └── blockchain/      # ethers.js v6 provider, signer, contract adapters
    │   ├── types/               # TypeScript domain models mirroring Solidity structs
    │   ├── App.tsx
    │   └── main.tsx
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    └── tsconfig.json
```

---

## 6. Frontend Module Map (13 Navigation Views)

| # | Sidebar Route | Core Responsibilities |
|---|---|---|
| 1 | **Dashboard** | Squad overview, treasury KPIs, active votes, upcoming obligations, recent chain activity |
| 2 | **Members** | 4-tier membership hierarchy, advancement progress, 7-day voting maturity tracker, reputation profiles |
| 3 | **Governance** | Proposal creation (routine, investment, rule change, founder replacement), quorum/majority calculators, 1P1V voting |
| 4 | **Treasury** | Segregated accounting (Available, Reserved, Invested, Collateral, Obligations), 30% concentration gauge, tx ledger |
| 5 | **Contributions** | 3-month commitment cycles, payment history, upcoming deadlines, member comparison |
| 6 | **Collateral & Penalties** | Security bond management, 7-day grace tracker, tiered penalty schedule, hardship requests, penalty disputes |
| 7 | **Commitment Marketplace** | Create & voluntarily accept Temporary Advance, Additional Contribution, and Voluntary Transfer offers |
| 8 | **Investments** | Investment proposals, Two-Key verification checklist (Key 1 Democratic + Key 2 Contract Checks), execution |
| 9 | **Cooling-Off Vault** | 24-hour post-approval reserve queue, countdown timers, evidence-backed challenge submission & review |
| 10 | **Security Center** | Multi-guardian status, pause/unpause multi-sig actions, guardian appointment/removal, founder safeguards |
| 11 | **Disputes** | Submit disputes with evidence, conflict-free reviewer assignment, locked collateral tracking, appeals |
| 12 | **Member Exit** | Entitlement calculator (capital + realized PnL - liabilities - illiquid reserves), collateral return, exit settlement |
| 13 | **Settings** | Configurable thresholds (advancement, quorum, cooling-off, concentration, penalty tiers, inactivity/dissolution), network info |

---

## 7. Security & Trust Boundaries

1. **EIP-170 Bytecode Size Management:** Because SquadVault encompasses 13 interconnected modules, contracts are structured cleanly using modular sub-contracts/libraries so every deployed contract stays safely below the 24,576-byte limit.
2. **Checks-Effects-Interactions & ReentrancyGuard:** All AVAX payouts (`executeInvestment`, `withdrawCollateral`, `settleExit`, `settleDissolution`) use `ReentrancyGuard` and update state before external `.call{value: ...}("")`.
3. **Deterministic Voting Snapshots:** Eligible voter count and member eligibility are snapshotted at proposal creation to prevent flash-joining or mid-vote probation changes from skewing quorum.
4. **No Arbitrary Confiscation:** Penalties are strictly bounded by configurable on-chain `PenaltyTier` caps and can be frozen via `Disputes` before deduction.
5. **No Hidden Privileges:** Zero `ownerWithdraw`, `sweepTreasury`, or `emergencyDrain` functions exist anywhere in the codebase.
