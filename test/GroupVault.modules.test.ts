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
  INACTIVITY_THRESHOLD,
  ONE_DAY,
  REACTIVATION_WINDOW,
} from "./helpers/fixture";

async function setupVeteranSquad() {
  const ctx = await deployGroupVaultFixture();
  const { vault, founder, alice, bob, carol } = ctx;

  for (const [signer, name] of [
    [alice, "Alice"],
    [bob, "Bob"],
    [carol, "Carol"],
  ] as const) {
    await vault
      .connect(founder)
      .registerMember(signer.address, name, DEFAULT_QUOTA, DEFAULT_REQUIRED_COLLATERAL, 1);
    await vault.connect(signer).depositCollateral({ value: DEFAULT_REQUIRED_COLLATERAL });
  }
  await vault.connect(founder).depositCollateral({ value: DEFAULT_REQUIRED_COLLATERAL });

  // Complete 4 cycles over 360 days so Alice, Bob, Carol reach Veteran (180d, 4 cycles, >=90 score)
  for (let i = 0; i < 4; i++) {
    await vault.connect(founder).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(alice).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(bob).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(carol).depositContribution({ value: DEFAULT_QUOTA });
    await time.increase(CYCLE_DURATION + 1);
    await vault.advanceCycle();
  }
  await vault.checkAndAdvanceMember(alice.address);
  await vault.checkAndAdvanceMember(bob.address);
  await vault.checkAndAdvanceMember(carol.address);

  return ctx;
}

describe("GroupVault — Penalties, Marketplace, Disputes, Guardians, Exit & Dissolution", function () {
  it("enforces bounded penalties, dispute locking, conflict-free resolution, and single appeal", async function () {
    const { vault, founder, alice, bob, carol } = await setupVeteranSquad();
    // Currently in Cycle 5; Carol misses contribution past due + 7-day grace
    await time.increase(CONTRIBUTION_WINDOW + GRACE_PERIOD + 2 * ONE_DAY);

    // Alice requests hardship before grace? Wait: grace passed for Cycle 5, let's test Alice on Cycle 6 later;
    // First assess penalty on Carol (daysPastGrace = 3 -> Tier 1 = 200 bps, score >=85 discount -> 100 bps = 1% of 10 AVAX = 0.1 AVAX)
    await vault.connect(founder).assessPenalty(carol.address, 5);
    const penalty = await vault.getPenalty(1);
    expect(penalty.penaltyBps).to.equal(100);
    expect(penalty.penaltyAmount).to.equal(ethers.parseEther("0.1"));

    // Cannot withdraw collateral while disputed/locked
    await vault.connect(carol).openDispute(0, carol.address, 1, "ipfs://QmHospitalReceipt");
    const carolLocked = await vault.getMember(carol.address);
    expect(carolLocked.lockedDisputeCollateral).to.equal(ethers.parseEther("0.1"));

    // Conflicted reviewer (carol = initiator/subject) rejected
    await expect(
      vault.connect(carol).resolveDispute(1, true, "Self-clear")
    ).to.be.revertedWithCustomError(vault, "ConflictedReviewer");

    // Bob (Veteran, unconflicted) rejects dispute -> penalty finalized (-12 score)
    const scoreBefore = carolLocked.reliabilityScore;
    await vault.connect(bob).resolveDispute(1, false, "Insufficient proof");
    const carolAfterReject = await vault.getMember(carol.address);
    expect(carolAfterReject.collateralBalance).to.equal(ethers.parseEther("4.9"));
    expect(carolAfterReject.reliabilityScore).to.equal(scoreBefore - 12n);

    // Carol appeals once to governance -> governance votes Yes -> overturns penalty & restores collateral + reliability!
    const appealTx = await vault.connect(carol).appealDispute(1, "ipfs://QmVerifiedDoc");
    const receipt = await appealTx.wait();
    const dispute = await vault.getDispute(1);
    const appealPropId = dispute.appealProposalId;
    expect(dispute.appealed).to.equal(true);

    // Eligible voters for appeal exclude reviewer (Bob) and subject (Carol), so Founder & Alice vote
    await vault.connect(founder).castVote(appealPropId, true);
    await vault.connect(alice).castVote(appealPropId, true);
    await vault.finalizeProposal(appealPropId);

    const carolRestored = await vault.getMember(carol.address);
    expect(carolRestored.collateralBalance).to.equal(ethers.parseEther("5"));
    expect(carolRestored.reliabilityScore).to.equal(scoreBefore);

    // Second appeal reverts
    await expect(
      vault.connect(carol).appealDispute(1, "ipfs://QmSecond")
    ).to.be.revertedWithCustomError(vault, "AppealNotAllowed");

    await assertSolvencyInvariant(vault);
  });

  it("supports Commitment Marketplace voluntary offers without automatic obligation transfers", async function () {
    const { vault, founder, alice, bob } = await setupVeteranSquad();
    // In Cycle 5, Alice owes 10 AVAX; Bob creates VoluntaryTransfer for 4 AVAX
    await vault
      .connect(bob)
      .createMarketplaceOffer(alice.address, 2, ethers.parseEther("4"), "No fee", "Friendly swap", 0);

    // Bob cannot force acceptance on Alice
    await expect(vault.connect(founder).acceptMarketplaceOffer(1)).to.be.revertedWithCustomError(
      vault,
      "OfferUnauthorizedCounterparty"
    );

    // Alice explicitly accepts
    await vault.connect(alice).acceptMarketplaceOffer(1);
    expect((await vault.getMember(alice.address)).outstandingObligation).to.equal(
      ethers.parseEther("6")
    );
    expect((await vault.getMember(bob.address)).outstandingObligation).to.equal(
      ethers.parseEther("14")
    );

    // TemporaryAdvance funded by Founder -> accepted by Alice -> repaid by Alice
    await vault
      .connect(founder)
      .createMarketplaceOffer(
        alice.address,
        0,
        ethers.parseEther("6"),
        "Advance",
        "Repay in 30d",
        (await time.latest()) + 30 * ONE_DAY,
        { value: ethers.parseEther("6") }
      );
    await vault.connect(alice).acceptMarketplaceOffer(2);
    expect((await vault.getMember(alice.address)).outstandingObligation).to.equal(0n);

    const founderBalBefore = await ethers.provider.getBalance(founder.address);
    await vault.connect(alice).repayMarketplaceAdvance(2, { value: ethers.parseEther("6") });
    const founderBalAfter = await ethers.provider.getBalance(founder.address);
    expect(founderBalAfter - founderBalBefore).to.equal(ethers.parseEther("6"));
    expect((await vault.getMarketplaceOffer(2)).fulfilled).to.equal(true);

    await assertSolvencyInvariant(vault);
  });

  it("enforces multi-guardian pause-only controls and ceremonial founder replacement", async function () {
    const { vault, founder, alice, bob, carol } = await setupVeteranSquad();

    // Appoint Alice (Veteran) as 2nd guardian via GuardianChange (2/3 supermajority)
    await vault
      .connect(founder)
      .createProposal(4, "Appoint Alice Guardian", 3 * ONE_DAY, alice.address, 0, true, 0, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, true);
    await vault.connect(carol).castVote(1, true);
    await vault.finalizeProposal(1);

    // Non-guardian Bob cannot pause
    await expect(vault.connect(bob).approveGuardianPause(true)).to.be.revertedWithCustomError(
      vault,
      "UnauthorizedGuardian"
    );

    // Single guardian approval (1/2) does NOT pause yet
    await vault.connect(founder).approveGuardianPause(true);
    expect(await vault.paused()).to.equal(false);

    // Second guardian approval (2/2) pauses vault
    await vault.connect(alice).approveGuardianPause(true);
    expect(await vault.paused()).to.equal(true);

    await expect(
      vault.connect(bob).depositContribution({ value: DEFAULT_QUOTA })
    ).to.be.revertedWithCustomError(vault, "EnforcedPause");

    // 2/2 guardians unpause
    await vault.connect(founder).approveGuardianPause(false);
    await vault.connect(alice).approveGuardianPause(false);
    expect(await vault.paused()).to.equal(false);

    // Replace Founder -> Alice via 2/3 FounderReplacement proposal
    await vault
      .connect(bob)
      .createProposal(5, "Replace Founder", 3 * ONE_DAY, alice.address, 0, false, 0, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);
    await vault.connect(founder).castVote(2, true);
    await vault.connect(alice).castVote(2, true);
    await vault.connect(bob).castVote(2, true);
    await vault.connect(carol).castVote(2, false);
    await vault.finalizeProposal(2);

    expect((await vault.getGroupConfig()).founder).to.equal(alice.address);
  });

  it("handles orderly member exit with illiquid capital and inactivity group dissolution", async function () {
    const { vault, founder, alice, bob, carol, recipient1 } = await setupVeteranSquad();

    // Pay Cycle 5 obligations so nobody has unpaid obligation blocking clean exit math
    for (const signer of [founder, alice, bob, carol]) {
      await vault.connect(signer).depositContribution({ value: DEFAULT_QUOTA });
    }
    // Pool has 200 AVAX (50 each). Invest 50 AVAX (25% <= 30% cap) into recipient1
    await vault.connect(founder).createProposal(
      1,
      "Invest 50",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "Liquid Stake",
        description: "AVAX validator",
        requestedCapital: ethers.parseEther("50"),
        recipient: recipient1.address,
        expectedDurationDays: 30,
        riskDisclosure: "Slashing",
        exitConditions: "30d",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, true);
    await vault.connect(carol).castVote(1, true);
    await vault.finalizeProposal(1);
    await time.increase(COOLING_OFF + 1);
    await vault.executeInvestment(1);

    // Carol exits while 50 AVAX is invested (150 available / 200 total = 75% liquid)
    // Carol contributed 50 AVAX => 37.5 AVAX liquid + 5 AVAX collateral + 12.5 AVAX illiquid reserved
    await vault.connect(carol).requestExit();
    const exitSettle = await vault.getExitSettlement(carol.address);
    expect(exitSettle.liquidEntitlement).to.equal(ethers.parseEther("37.5"));
    expect(exitSettle.collateralReturned).to.equal(ethers.parseEther("5"));
    expect(exitSettle.illiquidReservedShare).to.equal(ethers.parseEther("12.5"));

    await vault.connect(carol).claimExitSettlement();
    await assertSolvencyInvariant(vault);

    // Investment returns principal 50 AVAX => Carol claims her remaining 12.5 AVAX illiquid share
    await vault
      .connect(recipient1)
      .recordInvestmentReturn(1, ethers.parseEther("50"), { value: ethers.parseEther("50") });
    await vault.connect(carol).claimIlliquidExitShare(carol.address);
    expect((await vault.getExitSettlement(carol.address)).settled).to.equal(true);

    // Test inactivity dissolution
    await time.increase(INACTIVITY_THRESHOLD + 1);
    await vault.startReactivationWindow();
    await time.increase(REACTIVATION_WINDOW + 1);
    await vault.triggerInactivityDissolution();
    expect((await vault.getGroupConfig()).dissolved).to.equal(true);

    // Remaining active members claim pro-rata dissolution shares + collateral
    for (const signer of [founder, alice, bob]) {
      await vault.connect(signer).claimDissolutionShare();
    }
    await assertSolvencyInvariant(vault);
  });

  it("blocks penalty during hardship request and adjusts quota via QuotaAdjustment proposal", async function () {
    const { vault, founder, alice, bob, carol } = await setupVeteranSquad();

    // Alice requests hardship during Cycle 5 before grace expires
    await vault.connect(alice).requestHardship(5, "Temporary medical expense");
    await time.increase(CONTRIBUTION_WINDOW + GRACE_PERIOD + ONE_DAY);

    await expect(
      vault.connect(founder).assessPenalty(alice.address, 5)
    ).to.be.revertedWithCustomError(vault, "HardshipPendingOrApproved");

    // Governance approves QuotaAdjustment (reduce Alice's quota from 10 to 4 AVAX)
    await vault
      .connect(founder)
      .createProposal(3, "Approve Alice Hardship", 3 * ONE_DAY, alice.address, ethers.parseEther("4"), true, 5, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, true);
    await vault.connect(carol).castVote(1, false);
    await vault.finalizeProposal(1);

    const aliceMember = await vault.getMember(alice.address);
    expect(aliceMember.contributionQuota).to.equal(ethers.parseEther("4"));
    expect(aliceMember.outstandingObligation).to.equal(ethers.parseEther("4"));
    await assertSolvencyInvariant(vault);
  });
});
