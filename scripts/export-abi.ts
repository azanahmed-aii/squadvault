import { artifacts } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const art = await artifacts.readArtifact("GroupVault");
  const outPath = path.resolve(__dirname, "..", "frontend", "src", "config", "deployments.ts");

  const content = `// Pre-deployment ABI export; live addresses are populated by scripts/deploy.ts upon approved deployment.
export const DEPLOYMENT_INFO = {
  network: "fuji",
  chainId: 43113,
  isDeployed: false,
  deployedAt: "",
  deployer: "",
  addresses: {
    groupVault: "",
    vaultGovernanceLib: "",
    vaultOperationsLib: "",
    mockAvax: "",
  },
} as const;

export const GROUP_VAULT_ABI = ${JSON.stringify(art.abi, null, 2)} as const;
`;

  fs.writeFileSync(outPath, content, "utf8");
  console.log(`Exported GroupVault ABI to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
