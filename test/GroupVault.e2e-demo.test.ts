import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  assertSolvencyInvariant,
  CONTRIBUTION_WINDOW,
  COOLING_OFF,
  CYCLE_DURATION,
  DEFAULT_QUOTA,
  DEFAULT_REQUIRED_COLLATERAL,
  deployGroupVaultFixture,
  EMPTY_INVESTMENT,
  EMPTY_RULE_ACTION,
  GRACE_PERIOD,
  ONE_DAY,
} from "./helpers/fixture";

describe("GroupVault — Phase 6 15-Step Hackathon E2E Demo Sequence", function () {
  it("executes all 15 demo steps across Founder, Member A, and Member B while preserving invariants", async function () {
    // 1. Create SquadVault group
    const { vault, founder, alice, bob, recipient1 } = await deployGroupVaultFixture();
    const cfg = await vault.getGroupConfig();
    expect(cfg.groupName).to.equal("Alpha Squad");

    // 2. Register Member A and Member B
    await vault.connect(founder).registerMember(alice.address, "Member A", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 1);
    await vault.connect(founder).registerMember(bob.address, "Member B", DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 2);
    await vault.connect(founder).closeInitialSetup();

    // 3. Deposit test AVAX contributions (Founder 20, Member A 15, Member B 15 => 50 AVAX available)
    await vault.connect(founder).depositContribution({ value: ethers.parseEther("20") });
    await vault.connect(alice).depositContribution({ value: ethers.parseEther("15") });
    await vault.connect(bob).depositContribution({ value: ethers.parseEther("15") });

    // 4. Deposit separate security collateral
    await vault.connect(founder).depositCollateral({ value: DEFAULT_REQUIRED_COLLATERAL });
    await vault.connect(alice).depositCollateral({ value: DEFAULT_REQUIRED_COLLATERAL });
    await vault.connect(bob).depositCollateral({ value: DEFAULT_REQUIRED_COLLATERAL });

    let snap = await vault.getTreasurySnapshot();
    expect(snap.availableCapital).to.equal(ethers.parseEther("50"));
    expect(snap.totalSecurityCollateral).to.equal(ethers.parseEther("15"));

    // Advance 1 cycle so Member A & Member B mature to Active (voting-eligible)
    await time.increase(CYCLE_DURATION + 1);
    await vault.advanceCycle();
    await vault.checkAndAdvanceMember(alice.address);
    await vault.checkAndAdvanceMember(bob.address);

    // 5. Inspect 3-part member reputation profiles
    const aliceProfile = await vault.getMember(alice.address);
    expect(aliceProfile.reliabilityScore).to.be.gte(65);
    expect(aliceProfile.experienceRating).to.be.gte(1);
    expect(aliceProfile.riskPreference).to.equal(1);

    // 11 (checked before): Verify 30% concentration limit enforcement (50 * 30% = 15 AVAX max)
    expect(snap.maxSingleInvestmentAllowed).to.equal(ethers.parseEther("15"));
    await vault.connect(founder).createProposal(
      1,
      "Over-Concentrated Deal",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "Too Big",
        description: "Exceeds 30% cap without exception",
        requestedCapital: ethers.parseEther("20"),
        recipient: recipient1.address,
        expectedDurationDays: 30,
        riskDisclosure: "High",
        exitConditions: "30d",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, true);
    await expect(vault.finalizeProposal(1)).to.be.revertedWithCustomError(
      vault,
      "ConcentrationLimitExceeded"
    );

    // 6. Create investment proposal with disclosures (12 AVAX <= 15 AVAX cap) -> Proposal #2
    await vault.connect(founder).createProposal(
      1,
      "Fuji Liquidity Pool",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "Fuji LP",
        description: "Conservative AVAX yield pool",
        requestedCapital: ethers.parseEther("12"),
        recipient: recipient1.address,
        expectedDurationDays: 30,
        riskDisclosure: "Smart contract risk",
        exitConditions: "Withdraw at maturity",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );

    // 7. Cast 1P1V votes (3 eligible voters -> ceil(60% * 3) = 2 quorum, ceil(2/3 * 3) = 2 approval)
    await vault.connect(founder).castVote(2, true);
    await vault.connect(alice).castVote(2, true);
    await vault.connect(bob).castVote(2, true);

    // 8 & 9 & 10. Verify quorum/supermajority, reserve capital (available -> reserved), start 24h Cooling-Off Vault timer
    await time.increase(3 * ONE_DAY + 1);
    await vault.finalizeProposal(2);

    const prop = await vault.getProposal(2);
    expect(prop.status).to.equal(2); // ApprovedCoolingOff
    expect(prop.coolingOffEnd).to.be.gt(0);

    snap = await vault.getTreasurySnapshot();
    expect(snap.availableCapital).to.equal(ethers.parseEther("38"));
    expect(snap.reservedCapital).to.equal(ethers.parseEther("12"));

    // 12. Execute approved investment after 24h Cooling-Off (Key 1 + Key 2)
    await time.increase(COOLING_OFF + 1);
    const recipientBefore = await ethers.provider.getBalance(recipient1.address);
    await vault.connect(founder).executeInvestment(2);
    const recipientAfter = await ethers.provider.getBalance(recipient1.address);
    expect(recipientAfter - recipientBefore).to.equal(ethers.parseEther("12"));

    // 13. Demonstrate missed contribution + grace/penalty (Bob misses Cycle 2)
    await time.increase(CONTRIBUTION_WINDOW + GRACE_PERIOD + 2 * ONE_DAY);
    await vault.assessPenalty(bob.address, 2);
    const bobPenalty = await vault.getPenalty(1);
    expect(bobPenalty.member).to.equal(bob.address);
    expect(bobPenalty.penaltyAmount).to.be.gt(0);

    // 14. Demonstrate Commitment Marketplace voluntary offer & acceptance (Founder helps Bob)
    await vault
      .connect(founder)
      .createMarketplaceOffer(
        bob.address,
        0, // TemporaryAdvance
        ethers.parseEther("2"),
        "Cover Cycle 2 shortfall",
        "Repay within 30 days",
        (await time.latest()) + 30 * ONE_DAY,
        { value: ethers.parseEther("2") }
      );
    await vault.connect(bob).acceptMarketplaceOffer(1);
    const offer = await vault.getMarketplaceOffer(1);
    expect(offer.accepted).to.equal(true);

    // 15. Prove founder cannot withdraw treasury funds unilaterally (no ownerWithdraw/sweepTreasury exists on ABI)
    const abiNames = vault.interface.fragments
      .filter((f) => f.type === "function")
      .map((f) => (f as ethers.FunctionFragment).name);
    expect(abiNames).to.not.include("ownerWithdraw");
    expect(abiNames).to.not.include("sweepTreasury");
    expect(abiNames).to.not.include("emergencyDrain");

    await assertSolvencyInvariant(vault);
  });
});
