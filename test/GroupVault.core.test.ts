import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  assertSolvencyInvariant,
  CYCLE_DURATION,
  DEFAULT_QUOTA,
  DEFAULT_REQUIRED_COLLATERAL,
  deployGroupVaultFixture,
  EMPTY_INVESTMENT,
  EMPTY_RULE_ACTION,
  ONE_DAY,
  VOTING_MATURITY,
} from "./helpers/fixture";

describe("GroupVault — Core Membership, Treasury, Collateral & Reputation", function () {
  it("enforces EIP-170 deployed bytecode size under 24,576 bytes", async function () {
    const { vault } = await deployGroupVaultFixture();
    const code = await ethers.provider.getCode(await vault.getAddress());
    const byteLength = (code.length - 2) / 2;
    expect(byteLength).to.be.lt(24576);

    const MockAVAX = await ethers.getContractFactory("MockAVAX");
    const mock = await MockAVAX.deploy();
    await mock.waitForDeployment();
    const [founder] = await ethers.getSigners();
    await mock.mint(founder.address, ethers.parseEther("100"));
    expect(await mock.balanceOf(founder.address)).to.equal(ethers.parseEther("100"));
    await mock.burn(founder.address, ethers.parseEther("25"));
    expect(await mock.balanceOf(founder.address)).to.equal(ethers.parseEther("75"));
  });

  it("initializes founder as Veteran with 1P1V and zero unilateral withdrawal privileges", async function () {
    const { vault, founder } = await deployGroupVaultFixture();
    const cfg = await vault.getGroupConfig();
    expect(cfg.groupName).to.equal("Alpha Squad");
    expect(cfg.founder).to.equal(founder.address);

    const founderMember = await vault.getMember(founder.address);
    expect(founderMember.level).to.equal(4); // Veteran
    expect(founderMember.isGuardian).to.equal(true);
    expect(founderMember.reliabilityScore).to.equal(70);

    // Founder deposits 50 AVAX contribution; cannot withdraw it via collateral withdrawal
    await vault.connect(founder).depositContribution({ value: ethers.parseEther("50") });
    await expect(
      vault.connect(founder).withdrawExcessCollateral(ethers.parseEther("1"))
    ).to.be.revertedWithCustomError(vault, "InsufficientUnlockedCollateral");
  });

  it("allows initial setup onboarding and blocks unilateral founder onboarding after setup closes", async function () {
    const { vault, founder, alice, bob, outsider } = await deployGroupVaultFixture();

    await vault
      .connect(founder)
      .registerMember(alice.address, "Alice", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 1);

    await expect(
      vault
        .connect(alice)
        .registerMember(bob.address, "Bob", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 0)
    ).to.be.revertedWithCustomError(vault, "UnauthorizedOnboarding");

    await vault.connect(founder).closeInitialSetup();

    await expect(
      vault
        .connect(founder)
        .registerMember(bob.address, "Bob", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 0)
    ).to.be.revertedWithCustomError(vault, "UnauthorizedOnboarding");

    // Governance Routine proposal approves onboarding for Bob
    const tx = await vault
      .connect(founder)
      .createProposal(0, "Onboard Bob", 3 * ONE_DAY, bob.address, 0, false, 0, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);
    await tx.wait();
    await vault.connect(founder).castVote(1, true);
    await vault.connect(founder).finalizeProposal(1);

    await vault
      .connect(outsider)
      .registerMember(bob.address, "Bob", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 2);
    const bobMember = await vault.getMember(bob.address);
    expect(bobMember.level).to.equal(1); // Probationary
  });

  it("enforces Probationary restrictions, 7-day voting maturity, and deterministic advancement", async function () {
    const { vault, founder, alice, recipient1 } = await deployGroupVaultFixture();
    await vault
      .connect(founder)
      .registerMember(alice.address, "Alice", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 1);

    // Probationary Alice cannot create Investment proposal
    await expect(
      vault.connect(alice).createProposal(
        1,
        "Invest",
        3 * ONE_DAY,
        ethers.ZeroAddress,
        0,
        false,
        0,
        EMPTY_RULE_ACTION,
        {
          projectName: "Test",
          description: "Desc",
          requestedCapital: ethers.parseEther("1"),
          recipient: recipient1.address,
          expectedDurationDays: 30,
          riskDisclosure: "Low",
          exitConditions: "90d",
          conflictOfInterest: "None",
          isConcentrationException: false,
        }
      )
    ).to.be.revertedWithCustomError(vault, "ProbationaryRestricted");

    // Founder creates Routine proposal before Alice passes 7-day voting maturity
    await vault
      .connect(founder)
      .createProposal(0, "Routine Check", 10 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);

    await expect(vault.connect(alice).castVote(1, true)).to.be.revertedWithCustomError(
      vault,
      "NotEligibleVoter"
    );

    // Alice deposits Cycle 1 contribution on time (+3 reliability -> 73)
    await vault.connect(alice).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(founder).depositContribution({ value: DEFAULT_QUOTA });

    // Advance past 90-day cycle and advance cycle (+5 reliability -> 78, completedCycles -> 1)
    await time.increase(CYCLE_DURATION + 1);
    await vault.advanceCycle();

    await vault.checkAndAdvanceMember(alice.address);
    const aliceAfter = await vault.getMember(alice.address);
    expect(aliceAfter.level).to.equal(2); // Active
    expect(aliceAfter.completedCycles).to.equal(1);
    expect(aliceAfter.reliabilityScore).to.equal(78);

    // Past 7-day maturity & Active -> Alice can now vote on Investment proposals
    await time.increase(VOTING_MATURITY);
    await vault.connect(founder).createProposal(
      1,
      "Invest 1",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "DeFi Yield",
        description: "Conservative AVAX LP",
        requestedCapital: ethers.parseEther("2"),
        recipient: recipient1.address,
        expectedDurationDays: 60,
        riskDisclosure: "Smart contract risk",
        exitConditions: "Redeemable anytime",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );
    await expect(vault.connect(alice).castVote(2, true)).to.emit(vault, "VoteCast");
  });

  it("maintains strict collateral segregation and wealth-independent reliability", async function () {
    const { vault, founder, alice, bob } = await deployGroupVaultFixture();
    await vault
      .connect(founder)
      .registerMember(alice.address, "Alice", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 0);
    await vault
      .connect(founder)
      .registerMember(bob.address, "Bob", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 2);

    // Alice contributes exact 10 AVAX; Bob contributes 100 AVAX (10x more)
    await vault.connect(alice).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(bob).depositContribution({ value: ethers.parseEther("100") });

    const aliceState = await vault.getMember(alice.address);
    const bobState = await vault.getMember(bob.address);
    expect(aliceState.reliabilityScore).to.equal(bobState.reliabilityScore); // Both 73

    // Collateral is strictly isolated from availableCapital
    await vault.connect(alice).depositCollateral({ value: ethers.parseEther("8") });
    const snap = await vault.getTreasurySnapshot();
    expect(snap.availableCapital).to.equal(ethers.parseEther("110"));
    expect(snap.totalSecurityCollateral).to.equal(ethers.parseEther("8"));

    // Alice has 0 outstanding obligation and 5 required collateral, so 3 AVAX excess is withdrawable
    await vault.connect(alice).withdrawExcessCollateral(ethers.parseEther("3"));
    const aliceAfter = await vault.getMember(alice.address);
    expect(aliceAfter.collateralBalance).to.equal(ethers.parseEther("5"));

    // Cannot withdraw below requiredCollateral
    await expect(
      vault.connect(alice).withdrawExcessCollateral(ethers.parseEther("1"))
    ).to.be.revertedWithCustomError(vault, "InsufficientUnlockedCollateral");

    await assertSolvencyInvariant(vault);
  });

  it("initializes extra genesis guardians as Veteran with 2-of-2 pause and preserves post-deploy rules", async function () {
    const [, alice, bob] = await ethers.getSigners();
    const { vault, founder } = await deployGroupVaultFixture([], [
      {
        wallet: alice.address,
        displayName: "Co-Guardian Alice",
        contributionQuota: DEFAULT_QUOTA,
        requiredCollateral: DEFAULT_REQUIRED_COLLATERAL,
        riskPreference: 1,
      },
    ]);

    const aliceMember = await vault.getMember(alice.address);
    expect(aliceMember.level).to.equal(4); // Veteran
    expect(aliceMember.isGuardian).to.equal(true);
    expect(aliceMember.isActive).to.equal(true);

    // Single guardian approval must NOT pause when guardianThreshold = 2
    await vault.connect(founder).approveGuardianPause(true);
    expect(await vault.paused()).to.equal(false);

    // Second genesis guardian approval triggers pause
    await vault.connect(alice).approveGuardianPause(true);
    expect(await vault.paused()).to.equal(true);

    // Unpause also requires 2-of-2 guardian approvals
    await vault.connect(founder).approveGuardianPause(false);
    expect(await vault.paused()).to.equal(true);
    await vault.connect(alice).approveGuardianPause(false);
    expect(await vault.paused()).to.equal(false);

    // Post-deploy registerMember still starts at Probationary (isGuardian=false)
    await vault
      .connect(founder)
      .registerMember(bob.address, "Bob", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 1);
    const bobMember = await vault.getMember(bob.address);
    expect(bobMember.level).to.equal(1); // Probationary
    expect(bobMember.isGuardian).to.equal(false);

    // GuardianChange for non-Veteran Bob still reverts with GuardianMustBeVeteran
    await vault.connect(founder).createProposal(
      4,
      "Make Bob Guardian",
      3 * ONE_DAY,
      bob.address,
      0,
      true,
      0,
      EMPTY_RULE_ACTION,
      EMPTY_INVESTMENT
    );
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await expect(vault.finalizeProposal(1)).to.be.revertedWithCustomError(
      vault,
      "GuardianMustBeVeteran"
    );
  });

  it("rejects zero-address or duplicate wallets in initialExtraGuardians", async function () {
    const [founder, alice] = await ethers.getSigners();
    await expect(
      deployGroupVaultFixture([], [
        {
          wallet: ethers.ZeroAddress,
          displayName: "Zero",
          contributionQuota: DEFAULT_QUOTA,
          requiredCollateral: DEFAULT_REQUIRED_COLLATERAL,
          riskPreference: 1,
        },
      ])
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("GroupVault", {
        libraries: {
          VaultGovernanceLib: await (await ethers.getContractFactory("VaultGovernanceLib")).deploy().then((c) => c.getAddress()),
          VaultOperationsLib: await (await ethers.getContractFactory("VaultOperationsLib")).deploy().then((c) => c.getAddress()),
        },
      }),
      "InvalidAddress"
    );

    await expect(
      deployGroupVaultFixture([], [
        {
          wallet: founder.address,
          displayName: "Dup Founder",
          contributionQuota: DEFAULT_QUOTA,
          requiredCollateral: DEFAULT_REQUIRED_COLLATERAL,
          riskPreference: 1,
        },
      ])
    ).to.be.reverted;

    await expect(
      deployGroupVaultFixture([], [
        {
          wallet: alice.address,
          displayName: "Alice 1",
          contributionQuota: DEFAULT_QUOTA,
          requiredCollateral: DEFAULT_REQUIRED_COLLATERAL,
          riskPreference: 1,
        },
        {
          wallet: alice.address,
          displayName: "Alice 2",
          contributionQuota: DEFAULT_QUOTA,
          requiredCollateral: DEFAULT_REQUIRED_COLLATERAL,
          riskPreference: 1,
        },
      ])
    ).to.be.reverted;
  });
});
