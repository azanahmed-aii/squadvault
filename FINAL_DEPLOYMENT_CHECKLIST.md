# SquadVault — Final Deployment Readiness Checklist (Avalanche Fuji)

**Status:** Ready for controlled testnet deployment upon explicit approval. **Not yet deployed to Fuji.**

---

## 1. Independent Test Verification
- **Command:** `npx hardhat test`
- **Result:** **15 passing (2s), 0 failing, 0 skipped**
- **Suites verified:**
  - `test/GroupVault.core.test.ts` (5 tests): EIP-170 bytecode size (`GroupVault` 19,641 bytes, `VaultGovernanceLib` 12,711 bytes, `VaultOperationsLib` 12,918 bytes, `MockAVAX` 1,994 bytes — all `< 24,576` bytes), founder 1P1V & zero unilateral withdrawal, onboarding lock after `closeInitialSetup()`, Probationary restrictions & 7-day voting maturity, collateral segregation.
  - `test/GroupVault.governance.test.ts` (4 tests): `ceil(60%)` quorum & Routine tie rejection, `ceil(2/3)` supermajority + 30% concentration cap + 75% exception, 24h Cooling-Off Vault + challenge cap + execution/PnL, challenge upheld cancellation & `RuleChange`.
  - `test/GroupVault.modules.test.ts` (5 tests): bounded penalties + dispute locking + single appeal, Commitment Marketplace voluntary offers, multi-guardian pause-only controls + founder replacement, orderly exit + inactivity dissolution, hardship request + `QuotaAdjustment`.
  - `test/GroupVault.e2e-demo.test.ts` (1 test): 15-step Hackathon E2E Demo Sequence across Founder, Member A, and Member B with `assertSolvencyInvariant`.

---

## 2. Deployment Script Review (`scripts/deploy.ts`)
- **Dry-run command:** `npx hardhat run scripts/deploy.ts` (exited `0` on `hardhat` chainId `31337`).
- **Sequence:**
  1. Deploys `VaultGovernanceLib` and `VaultOperationsLib` and verifies non-empty bytecode (`verifyBytecode`).
  2. Links both libraries into `GroupVault` and deploys with `GroupConfigInit` + founder params + `initialApprovedRecipients`.
  3. Optionally deploys `MockAVAX` (`SQUAD_DEPLOY_MOCK_AVAX !== "false"`).
  4. On persistent networks (`network.name !== "hardhat"`), writes `frontend/src/config/deployments.ts` with `isDeployed: true`, live addresses, deployer, timestamp, and `GROUP_VAULT_ABI`.
- **Potential deployment failure points:**
  - Missing `DEPLOYER_PRIVATE_KEY` in `.env` causes `No deployer account configured` error.
  - Insufficient Fuji AVAX balance for 4 contract deployments (`VaultGovernanceLib`, `VaultOperationsLib`, `GroupVault`, `MockAVAX`) will fail gas estimation/broadcast.
  - Invalid `SQUAD_APPROVED_RECIPIENTS` address (non-checksummed/malformed or `0x000...000`) causes constructor revert (`InvalidAddress()`).

---

## 3. Avalanche Fuji Chain ID Verification (`43113`)
- `hardhat.config.ts`: `networks.fuji.chainId = 43113`, RPC defaults to `https://api.avax-test.network/ext/bc/C/rpc`.
- `frontend/src/config/network.ts`: `AVALANCHE_FUJI.chainId = 43113`, `chainIdHex = '0xa869'`, `explorerUrl = 'https://testnet.snowtrace.io'`.
- `frontend/src/config/deployments.ts`: `chainId: 43113`, `network: "fuji"`.
- `.env.example`: `VITE_FUJI_CHAIN_ID=43113`.

---

## 4. Constructor Parameters & Initial Configuration
Defaults in `scripts/deploy.ts` (`getDeployConfig()`), validated against `GroupVault.sol` constructor guards:
- `groupName`: `"SquadVault Genesis Club"` (non-empty required)
- `cycleDuration`: `90 days` (`7776000s`)
- `contributionWindow`: `30 days` (`2592000s`, `<= cycleDuration`)
- `gracePeriod`: `7 days` (`604800s`)
- `votingMaturityPeriod`: `7 days` (`604800s`)
- `coolingOffDuration`: `24 hours` (`86400s`)
- `inactivityThreshold`: `60 days` (`5184000s`)
- `reactivationWindow`: `14 days` (`1209600s`)
- `quorumBps`: `6000` (60%, guard `>= 5000 && <= 10000`)
- `exceptionMajorityBps`: `7500` (75%, guard `>= 6667 && <= 10000`)
- `maxConcentrationBps`: `3000` (30%, guard `> 0 && <= 10000`)
- `maxPenaltyBps`: `1500` (15%, guard `<= 5000`)
- `maxChallengesPerProposal`: `2`
- `guardianThreshold`: `2` (guard `> 0`)
- `founderQuotaAvax`: `"0.1"` AVAX | `founderRequiredCollateralAvax`: `"0.05"` AVAX
- `initialApprovedRecipients`: `[]` (from `SQUAD_APPROVED_RECIPIENTS`)

---

## 5. Guardian Permissions & Treasury Protections
Verified in `contracts/GroupVault.sol`:
- **Pause-Only Guardians:** `approveGuardianPause(bool targetPaused)` only calls `_pause()` or `_unpause()` when `count >= guardianThreshold`. Guardians have **zero** functions to move, seize, or redirect funds.
- **No Unilateral Founder Withdrawal:** Contract exposes **no** `ownerWithdraw`, `sweepTreasury`, or `emergencyDrain` functions. Founder has strictly 1P1V voting power.
- **ReentrancyGuard:** Applied (`nonReentrant`) on all AVAX-transferring functions (`claimExitSettlement`, `claimIlliquidExitShare`, `claimDissolutionShare`, contributions, collateral, investments, marketplace).
- **Segregated Accounting:** `availableCapital`, `reservedCapital`, `investedCapital`, `totalSecurityCollateral`, `pendingExitCapital`, and `marketplaceEscrow` are isolated.

---

## 6. Frontend Address & ABI Wiring
- `frontend/src/config/network.ts` resolves `CONTRACT_CONFIG.groupVaultAddress` via:
  `VITE_GROUP_VAULT_ADDRESS || (DEPLOYMENT_INFO.isDeployed ? DEPLOYMENT_INFO.addresses.groupVault : '')`
- `frontend/src/services/blockchain/groupVault.ts` imports `GROUP_VAULT_ABI` from `frontend/src/config/deployments.ts` to instantiate `VAULT_INTERFACE` and `ethers.Contract`.
- `frontend/src/hooks/useVault.tsx` allows overriding the address in `localStorage` (`squadvault_custom_vault_address`) via `SettingsPage.tsx`.
- Frontend TypeScript (`tsc -b`) and Vite production build (`npm run build`) both exit `0`.

---

## 7. Secrets & Private Key Exposure Check
- No `.env` or `.env.local` file exists in the repository.
- `.gitignore` excludes `.env`, `.env.local`, `node_modules/`, `dist/`, `artifacts/`, `cache/`.
- `Select-String` scan across `scripts/*.ts`, `hardhat.config.ts`, and `frontend/src/config/*.ts` confirmed **zero hardcoded private keys**; `DEPLOYER_PRIVATE_KEY` is read strictly from `process.env`.

---

## 8. Risks That Could Cause Deployment Failure or Financial/Operational Loss
1. **Empty `SQUAD_APPROVED_RECIPIENTS` (`[]`):** By default, no investment recipient is whitelisted at genesis. Until members pass a `RuleChange` governance proposal to approve a recipient, investment finalization will revert with `UnapprovedRecipient()`. **Mitigation:** Set `SQUAD_APPROVED_RECIPIENTS` in `.env` before deploying, or plan a `RuleChange` proposal post-setup.
2. **Guardian Threshold (`2`) vs. Single Genesis Guardian (`1`):** At deployment, only the Founder is a guardian (`isGuardian = true`). With `guardianThreshold = 2`, emergency pause/unpause cannot execute until a second guardian is added via `GuardianChange`. **Mitigation:** Expect pause-threshold `2` to activate only after onboarding/appointing a second guardian (do not set `guardianThreshold=1` in production as it grants unilateral pause power).
3. **Unclosed Setup Window (`initialSetupClosed == false`):** Until the founder calls `closeInitialSetup()`, the founder can unilaterally call `registerMember()`. **Mitigation:** Call `closeInitialSetup()` immediately after registering the initial cohort.
4. **Raw AVAX Transfers via `receive()`:** `GroupVault.sol` accepts raw AVAX via `receive() external payable {}`. Any AVAX sent directly (outside `depositContribution`, `depositCollateral`, `recordInvestmentReturn`, or `createMarketplaceOffer`) increases `address(this).balance` without crediting `availableCapital` and cannot be recovered by any unilateral sweep. **Mitigation:** Never send AVAX directly to the contract address; always use the contract methods.
5. **Stale `VITE_GROUP_VAULT_ADDRESS` Override:** `network.ts` prioritizes `VITE_GROUP_VAULT_ADDRESS` over `deployments.ts`. Leaving an old address in `.env` will point the frontend to the wrong contract even after `deploy:fuji` updates `deployments.ts`. **Mitigation:** Clear or update `VITE_GROUP_VAULT_ADDRESS` and rebuild `frontend/` (`npm --prefix frontend run build`) after deployment.

---

## 9. Step-by-Step Deployment Guide (When Ready & Approved)
1. **Create `.env`** in the repository root from `.env.example`:
   - Set `DEPLOYER_PRIVATE_KEY=<fuji-testnet-only-key>` (funded with Fuji test AVAX).
   - Set `SQUAD_APPROVED_RECIPIENTS=<comma-separated-recipient-addresses>` (recommended).
   - Verify `AVALANCHE_FUJI_RPC_URL=https://api.avax-test.network/ext/bc/C/rpc`.
2. **Compile & verify tests one final time:**
   ```powershell
   npx hardhat compile
   npx hardhat test
   ```
3. **Deploy to Avalanche Fuji (`43113`):**
   ```powershell
   npm run deploy:fuji
   ```
   Confirm `VaultGovernanceLib`, `VaultOperationsLib`, `GroupVault`, and `MockAVAX` addresses and bytecode sizes in console output, and verify `frontend/src/config/deployments.ts` was updated with `isDeployed: true`.
4. **Update frontend env & rebuild:**
   - Set `VITE_GROUP_VAULT_ADDRESS=<deployed-GroupVault-address>` in `.env` (or leave empty so `deployments.ts` is used).
   - Rebuild frontend:
     ```powershell
     cd frontend
     npm run build
     ```
5. **Post-deploy on-chain initialization:**
   - Register initial cohort members via `registerMember(...)`, then call `closeInitialSetup()`.
   - Verify contract on Snowtrace (`https://testnet.snowtrace.io`) if desired.
