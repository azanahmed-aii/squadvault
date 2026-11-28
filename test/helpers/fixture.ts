import { ethers } from "hardhat";
import { expect } from "chai";
import { GroupVault } from "../../typechain-types";

export const ONE_DAY = 86400;
export const CYCLE_DURATION = 90 * ONE_DAY;
export const CONTRIBUTION_WINDOW = 30 * ONE_DAY;
export const GRACE_PERIOD = 7 * ONE_DAY;
export const VOTING_MATURITY = 7 * ONE_DAY;
export const COOLING_OFF = 24 * 3600;
export const INACTIVITY_THRESHOLD = 60 * ONE_DAY;
export const REACTIVATION_WINDOW = 14 * ONE_DAY;

export const DEFAULT_QUOTA = ethers.parseEther("10");
export const DEFAULT_REQUIRED_COLLATERAL = ethers.parseEther("5");

export interface ExtraGuardianInput {
  wallet: string;
  displayName: string;
  contributionQuota: bigint;
  requiredCollateral: bigint;
  riskPreference: number;
}

export async function deployGroupVaultFixture(
  approvedRecipients: string[] = [],
  extraGuardians: ExtraGuardianInput[] = []
) {
  const [founder, alice, bob, carol, dave, recipient1, recipient2, outsider] =
    await ethers.getSigners();

  const recipients = approvedRecipients.length > 0 ? approvedRecipients : [recipient1.address];

  const cfg = {
    groupName: "Alpha Squad",
    cycleDuration: CYCLE_DURATION,
    contributionWindow: CONTRIBUTION_WINDOW,
    gracePeriod: GRACE_PERIOD,
    votingMaturityPeriod: VOTING_MATURITY,
    coolingOffDuration: COOLING_OFF,
    inactivityThreshold: INACTIVITY_THRESHOLD,
    reactivationWindow: REACTIVATION_WINDOW,
    quorumBps: 6000,
    exceptionMajorityBps: 7500,
    maxConcentrationBps: 3000,
    maxPenaltyBps: 1500,
    maxChallengesPerProposal: 2,
    guardianThreshold: 2,
  };

  const govLib = await (await ethers.getContractFactory("VaultGovernanceLib")).deploy();
  await govLib.waitForDeployment();
  const opsLib = await (await ethers.getContractFactory("VaultOperationsLib")).deploy();
  await opsLib.waitForDeployment();

  const GroupVaultFactory = await ethers.getContractFactory("GroupVault", {
    libraries: {
      VaultGovernanceLib: await govLib.getAddress(),
      VaultOperationsLib: await opsLib.getAddress(),
    },
  });
  const vault = (await GroupVaultFactory.deploy(
    cfg,
    "Founder",
    DEFAULT_QUOTA,
    DEFAULT_REQUIRED_COLLATERAL,
    recipients,
    [],
    extraGuardians
  )) as unknown as GroupVault;
  await vault.waitForDeployment();

  return {
    vault,
    founder,
    alice,
    bob,
    carol,
    dave,
    recipient1,
    recipient2,
    outsider,
  };
}

export async function assertSolvencyInvariant(vault: GroupVault) {
  const snap = await vault.getTreasurySnapshot();
  const minRequired =
    snap.availableCapital +
    snap.reservedCapital +
    snap.totalSecurityCollateral +
    snap.pendingExitCapital +
    snap.marketplaceEscrow;
  expect(snap.vaultBalance).to.be.gte(minRequired);
}

export const EMPTY_RULE_ACTION = {
  param: 0,
  uintValue: 0n,
  addrValue: ethers.ZeroAddress,
  boolValue: false,
};

export const EMPTY_INVESTMENT = {
  projectName: "",
  description: "",
  requestedCapital: 0n,
  recipient: ethers.ZeroAddress,
  expectedDurationDays: 0,
  riskDisclosure: "",
  exitConditions: "",
  conflictOfInterest: "",
  isConcentrationException: false,
};
