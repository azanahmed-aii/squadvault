import { ethers, network, artifacts } from "hardhat";
import * as fs from "fs";
import * as path from "path";

export interface DeployConfig {
  groupName: string;
  cycleDuration: number;
  contributionWindow: number;
  gracePeriod: number;
  votingMaturityPeriod: number;
  coolingOffDuration: number;
  inactivityThreshold: number;
  reactivationWindow: number;
  quorumBps: number;
  exceptionMajorityBps: number;
  maxConcentrationBps: number;
  maxPenaltyBps: number;
  maxChallengesPerProposal: number;
  guardianThreshold: number;
  founderName: string;
  founderQuotaAvax: string;
  founderRequiredCollateralAvax: string;
  initialApprovedRecipients: string[];
  initialExtraGuardians: string[];
  deployMockAvax: boolean;
}

const ONE_DAY = 86400;

export function getDeployConfig(): DeployConfig {
  const recipientsRaw = (process.env.SQUAD_APPROVED_RECIPIENTS || "").trim();
  const initialApprovedRecipients = recipientsRaw
    ? recipientsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const guardiansRaw = (process.env.SQUAD_GENESIS_GUARDIANS || "").trim();
  const initialExtraGuardians = guardiansRaw
    ? guardiansRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return {
    groupName: process.env.SQUAD_GROUP_NAME || "SquadVault Genesis Club",
    cycleDuration: Number(process.env.SQUAD_CYCLE_DURATION || 90 * ONE_DAY),
    contributionWindow: Number(process.env.SQUAD_CONTRIBUTION_WINDOW || 30 * ONE_DAY),
    gracePeriod: Number(process.env.SQUAD_GRACE_PERIOD || 7 * ONE_DAY),
    votingMaturityPeriod: Number(process.env.SQUAD_VOTING_MATURITY || 7 * ONE_DAY),
    coolingOffDuration: Number(process.env.SQUAD_COOLING_OFF || 24 * 3600),
    inactivityThreshold: Number(process.env.SQUAD_INACTIVITY_THRESHOLD || 60 * ONE_DAY),
    reactivationWindow: Number(process.env.SQUAD_REACTIVATION_WINDOW || 14 * ONE_DAY),
    quorumBps: Number(process.env.SQUAD_QUORUM_BPS || 6000),
    exceptionMajorityBps: Number(process.env.SQUAD_EXCEPTION_MAJORITY_BPS || 7500),
    maxConcentrationBps: Number(process.env.SQUAD_MAX_CONCENTRATION_BPS || 3000),
    maxPenaltyBps: Number(process.env.SQUAD_MAX_PENALTY_BPS || 1500),
    maxChallengesPerProposal: Number(process.env.SQUAD_MAX_CHALLENGES || 2),
    guardianThreshold: Number(process.env.SQUAD_GUARDIAN_THRESHOLD || 2),
    founderName: process.env.SQUAD_FOUNDER_NAME || "Founder",
    founderQuotaAvax: process.env.SQUAD_FOUNDER_QUOTA_AVAX || "0.1",
    founderRequiredCollateralAvax: process.env.SQUAD_FOUNDER_COLLATERAL_AVAX || "0.05",
    initialApprovedRecipients,
    initialExtraGuardians,
    deployMockAvax: process.env.SQUAD_DEPLOY_MOCK_AVAX === "true",
  };
}

async function verifyBytecode(name: string, address: string): Promise<number> {
  const code = await ethers.provider.getCode(address);
  if (!code || code === "0x") {
    throw new Error(`Deployment verification failed: ${name} at ${address} has empty bytecode.`);
  }
  const bytes = (code.length - 2) / 2;
  console.log(`  [verified] ${name} @ ${address} (${bytes} bytes)`);
  return bytes;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer account configured. Set DEPLOYER_PRIVATE_KEY in .env for Fuji.");
  }

  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const balance = await ethers.provider.getBalance(deployer.address);
  const cfg = getDeployConfig();

  console.log("=== SquadVault Deployment ===");
  console.log(`Network : ${network.name} (chainId=${chainId})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance : ${ethers.formatEther(balance)} AVAX`);
  console.log(`Group   : ${cfg.groupName}`);

  // 1. Deploy linked external libraries
  const GovLib = await ethers.getContractFactory("VaultGovernanceLib");
  const govLib = await GovLib.deploy();
  await govLib.waitForDeployment();
  const govLibAddr = await govLib.getAddress();
  await verifyBytecode("VaultGovernanceLib", govLibAddr);

  const OpsLib = await ethers.getContractFactory("VaultOperationsLib");
  const opsLib = await OpsLib.deploy();
  await opsLib.waitForDeployment();
  const opsLibAddr = await opsLib.getAddress();
  await verifyBytecode("VaultOperationsLib", opsLibAddr);

  // 2. Deploy GroupVault linked to VaultGovernanceLib and VaultOperationsLib
  const GroupVault = await ethers.getContractFactory("GroupVault", {
    libraries: {
      VaultGovernanceLib: govLibAddr,
      VaultOperationsLib: opsLibAddr,
    },
  });

  const groupConfigInit = {
    groupName: cfg.groupName,
    cycleDuration: cfg.cycleDuration,
    contributionWindow: cfg.contributionWindow,
    gracePeriod: cfg.gracePeriod,
    votingMaturityPeriod: cfg.votingMaturityPeriod,
    coolingOffDuration: cfg.coolingOffDuration,
    inactivityThreshold: cfg.inactivityThreshold,
    reactivationWindow: cfg.reactivationWindow,
    quorumBps: cfg.quorumBps,
    exceptionMajorityBps: cfg.exceptionMajorityBps,
    maxConcentrationBps: cfg.maxConcentrationBps,
    maxPenaltyBps: cfg.maxPenaltyBps,
    maxChallengesPerProposal: cfg.maxChallengesPerProposal,
    guardianThreshold: cfg.guardianThreshold,
  };

  const extraGuardiansInit = cfg.initialExtraGuardians.map((wallet, idx) => ({
    wallet,
    displayName: `Genesis Guardian ${idx + 2}`,
    contributionQuota: ethers.parseEther(cfg.founderQuotaAvax),
    requiredCollateral: ethers.parseEther(cfg.founderRequiredCollateralAvax),
    riskPreference: 1,
  }));

  const vault = await GroupVault.deploy(
    groupConfigInit,
    cfg.founderName,
    ethers.parseEther(cfg.founderQuotaAvax),
    ethers.parseEther(cfg.founderRequiredCollateralAvax),
    cfg.initialApprovedRecipients,
    [],
    extraGuardiansInit
  );
  await vault.waitForDeployment();
  const vaultAddr = await vault.getAddress();
  await verifyBytecode("GroupVault", vaultAddr);

  // 3. Optionally deploy MockAVAX helper
  let mockAvaxAddr = "";
  if (cfg.deployMockAvax) {
    const MockAVAX = await ethers.getContractFactory("MockAVAX");
    const mockAvax = await MockAVAX.deploy();
    await mockAvax.waitForDeployment();
    mockAvaxAddr = await mockAvax.getAddress();
    await verifyBytecode("MockAVAX", mockAvaxAddr);
  }

  // 4. Export frontend/src/config/deployments.ts when running on persistent networks (e.g. fuji, localhost)
  const shouldExport = network.name !== "hardhat" || process.env.FORCE_EXPORT_DEPLOYMENTS === "true";
  const groupVaultArtifact = await artifacts.readArtifact("GroupVault");

  if (shouldExport) {
    const outPath = path.resolve(__dirname, "..", "frontend", "src", "config", "deployments.ts");
    const fileContent = `// Auto-generated by scripts/deploy.ts on ${new Date().toISOString()}
export const DEPLOYMENT_INFO = {
  network: ${JSON.stringify(network.name)},
  chainId: ${chainId},
  isDeployed: true,
  deployedAt: ${JSON.stringify(new Date().toISOString())},
  deployer: ${JSON.stringify(deployer.address)},
  addresses: {
    groupVault: ${JSON.stringify(vaultAddr)},
    vaultGovernanceLib: ${JSON.stringify(govLibAddr)},
    vaultOperationsLib: ${JSON.stringify(opsLibAddr)},
    mockAvax: ${JSON.stringify(mockAvaxAddr)},
  },
} as const;

export const GROUP_VAULT_ABI = ${JSON.stringify(groupVaultArtifact.abi, null, 2)} as const;
`;
    fs.writeFileSync(outPath, fileContent, "utf8");
    console.log(`Exported deployment & ABI to ${outPath}`);
  } else {
    console.log("Ephemeral hardhat network dry-run: skipped overwriting frontend/src/config/deployments.ts.");
  }

  console.log("=== Deployment Complete ===");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
