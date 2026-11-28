# SquadVault — Pre-Deployment Blockers & Decisions

**Status:** Deployment paused pending decision on **Blocker 1 (Genesis Guardian Contract Change)** and `.env` configuration (`SQUAD_DEPLOY_MOCK_AVAX=false`, `SQUAD_APPROVED_RECIPIENTS`).

---

## 1. Guardian Initialization (Contract Change Required for Hackathon Demo)

### Current State & Problem
- `scripts/deploy.ts` and `GroupVault.sol` set `guardianThreshold = 2` by default.
- In `GroupVault.sol` (`constructor`, lines 132–141), **only `msg.sender` (the Founder)** is initialized as `MembershipLevel.Veteran` with `isGuardian = true`.
- `registerMember()` (lines 173–183) always registers new members as `MembershipLevel.Probationary` with `isGuardian = false`.
- `VaultGovernanceLib.sol` (`_executeGovernanceProposal`, lines 472–474) enforces `GuardianMustBeVeteran()` on `GuardianChange` proposals.
- Advancing to `Veteran` (`GroupVault.sol` lines 96–100) requires **180 days membership**, **4 completed cycles**, and **90 reliability score**.
- **Result:** With `guardianThreshold = 2`, emergency pause/unpause is **unusable** during a short hackathon demo because a second `Veteran` guardian cannot exist for 180 days.

### Proposed Safe Contract Change (Awaiting Approval Before Implementation)
Add an optional `GenesisMemberInit[]` (or `GenesisGuardianInit[]`) parameter to `GroupVault.constructor` so deployment can initialize **at least 2 distinct genesis guardians** (Founder + 1 or more co-founders/genesis guardians) strictly at contract creation:

- **Constructor-only authorization:** Only `constructor` can accept `initialExtraGuardians` (each validated for `wallet != address(0)`, `wallet != msg.sender`, no duplicate addresses, and `guardianThreshold <= 1 + initialExtraGuardians.length`).
- **Normal advancement rules untouched:** `advancementConfigs` (14d/90d/180d, 1/2/4 cycles, 65/80/90 reliability) and `GuardianMustBeVeteran()` in `VaultGovernanceLib.sol` remain 100% unchanged.
- **No arbitrary post-deploy guardian appointment:** After deployment, `registerMember()` still creates `Probationary` non-guardians, and `GuardianChange` still requires a governance vote + `Veteran` status.
- **Multi-person authorization preserved:** `guardianThreshold = 2` requires 2 distinct guardians to call `approveGuardianPause(bool)` before `_pause()` / `_unpause()` executes.
- **Pause-only permissions preserved:** Guardians still cannot move, withdraw, or redirect treasury or collateral funds.
- **EIP-170 headroom:** `GroupVault` is currently `19,641` bytes (vs. `24,576`-byte limit), leaving `4,935` bytes of headroom for this constructor addition.

**Decision:** Do **not** weaken advancement rules or lower `guardianThreshold` to `1`. Implement the constructor-only `initialExtraGuardians` change once approved, add unit tests verifying duplicate/zero-address rejection and 2-guardian pause/unpause, and re-run `npx hardhat test`.

---

## 2. AVAX Accounting & `SQUAD_DEPLOY_MOCK_AVAX`

### Investigation Findings
- **Contributions (`depositContribution`):** `external payable` in `GroupVault.sol` (lines 252–294) — uses **native AVAX (`msg.value`)** only.
- **Collateral (`depositCollateral` / `withdrawExcessCollateral`):** `external payable` in `GroupVault.sol` (lines 296–323) — uses **native AVAX (`msg.value`)** only.
- **Frontend:** `useVault.tsx` sends native AVAX via `parseEther(amountAvax)` as `{ value }`, and `useWallet.tsx` reads native AVAX balance via `provider.getBalance(address)`. Neither `GroupVault.sol` nor the frontend references `MockAVAX`.
- **`MockAVAX.sol` (`mWAVAX`):** An unreferenced ERC-20 helper with public `mint()` / `burn()` used only in `test/GroupVault.core.test.ts` (to verify bytecode/deployment helper).
- **Misleading Balance Risk:** If `SQUAD_DEPLOY_MOCK_AVAX=true` (currently the default in `scripts/deploy.ts` line 57), deploying an unused `MockAVAX` ERC-20 alongside `GroupVault` on Fuji wastes gas and can mislead explorer/demo observers into thinking the vault uses `mWAVAX` instead of native Fuji AVAX.

**Decision:** Set **`SQUAD_DEPLOY_MOCK_AVAX=false`** in `.env` for Fuji deployment (and consider defaulting `deployMockAvax` to `false` on non-hardhat networks).

---

## 3. Deployment Safety Verification

| Check | Status | Evidence |
|---|---|---|
| Deployer becomes intended founder | Verified | `GroupVault.sol` lines 66, 132–141 (`founder: msg.sender`, `Veteran`, `isGuardian: true`) |
| Approved recipient configuration | Verified with caveat | `scripts/deploy.ts` lines 30–36, 130 passes `SQUAD_APPROVED_RECIPIENTS`; **must be set** in `.env` or investments revert with `UnapprovedRecipient()` |
| Constructor parameters | Verified | All defaults in `scripts/deploy.ts` satisfy `GroupVault.sol` constructor bounds (`quorumBps=6000`, `exceptionMajorityBps=7500`, `maxConcentrationBps=3000`, `maxPenaltyBps=1500`, `guardianThreshold=2`) |
| Artifact generation | Verified | `scripts/deploy.ts` writes `frontend/src/config/deployments.ts` on persistent networks (`network.name !== "hardhat"`); `frontend/src/config/network.ts` reads it automatically unless `VITE_GROUP_VAULT_ADDRESS` overrides it |
| Secrets exposure | Verified clean | No `.env` / `.env.local` in workspace; `.gitignore` excludes them; zero hardcoded private keys in `scripts/`, `hardhat.config.ts`, or `frontend/src/config/` |

---

## 4. Verification Baseline
- `npx hardhat test`: **15 passing, 0 failing**
- `frontend` production build (`tsc -b && vite build`): **exits 0**
