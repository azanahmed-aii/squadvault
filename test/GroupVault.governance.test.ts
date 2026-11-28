import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  assertSolvencyInvariant,
  COOLING_OFF,
  CYCLE_DURATION,
  DEFAULT_QUOTA,
  DEFAULT_REQUIRED_COLLATERAL,
  deployGroupVaultFixture,
  EMPTY_INVESTMENT,
  EMPTY_RULE_ACTION,
  ONE_DAY,
} from "./helpers/fixture";

async function setupFourActiveVoters() {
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
  }

  // Everyone contributes 25 AVAX -> total availableCapital = 100 AVAX
  const contrib = ethers.parseEther("25");
  await vault.connect(founder).depositContribution({ value: contrib });
  await vault.connect(alice).depositContribution({ value: contrib });
  await vault.connect(bob).depositContribution({ value: contrib });
  await vault.connect(carol).depositContribution({ value: contrib });

  // Advance 1 cycle so Alice, Bob, Carol advance to Active (tenure >= 14d, cycles >= 1, score >= 65)
  await time.increase(CYCLE_DURATION + 1);
  await vault.advanceCycle();
  for (const signer of [alice, bob, carol]) {
    await vault.checkAndAdvanceMember(signer.address);
  }

  return ctx;
}

describe("GroupVault — Governance Math, Two-Key Investments & Cooling-Off Vault", function () {
  it("enforces ceil(60%) quorum and rejects Routine ties", async function () {
    const { vault, founder, alice, bob } = await setupFourActiveVoters();
    // 4 eligible voters => ceil(60% of 4) = 3 quorum
    await vault
      .connect(founder)
      .createProposal(0, "Routine Tie Test", 3 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);

    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);

    // Double vote fails
    await expect(vault.connect(alice).castVote(1, true)).to.be.revertedWithCustomError(
      vault,
      "AlreadyVoted"
    );

    // Only 2 of 4 voted (<3 quorum) => defeated after deadline
    await time.increase(3 * ONE_DAY + 1);
    await vault.finalizeProposal(1);
    expect((await vault.getProposal(1)).status).to.equal(1); // Defeated

    // 4 votes: 2 yes, 2 no => tie fails even though quorum 4>=3 met
    await vault
      .connect(founder)
      .createProposal(0, "Routine Tie 2", 3 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, EMPTY_INVESTMENT);
    await vault.connect(founder).castVote(2, true);
    await vault.connect(alice).castVote(2, true);
    await vault.connect(bob).castVote(2, false);
    const [, , , carol] = await ethers.getSigners();
    await vault.connect(carol).castVote(2, false);
    await vault.finalizeProposal(2);
    expect((await vault.getProposal(2)).status).to.equal(1); // Defeated
  });

  it("enforces ceil(2/3) supermajority, 30% concentration cap, and 75% concentration exception", async function () {
    const { vault, founder, alice, bob, carol, recipient1, recipient2 } =
      await setupFourActiveVoters();

    const makeInv = (amountEth: string, recipient: string, exception = false) => ({
      projectName: "Avalanche Validator Pool",
      description: "Delegated staking",
      requestedCapital: ethers.parseEther(amountEth),
      recipient,
      expectedDurationDays: 90,
      riskDisclosure: "Validator uptime risk",
      exitConditions: "14-day unlock",
      conflictOfInterest: "None",
      isConcentrationException: exception,
    });

    // 1) 4 votes: 2 yes, 2 no => 2 < ceil(2*4/3)=3 => Defeated
    await vault
      .connect(founder)
      .createProposal(1, "Prop 1", 3 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, makeInv("20", recipient1.address));
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, false);
    await vault.connect(carol).castVote(1, false);
    await vault.finalizeProposal(1);
    expect((await vault.getProposal(1)).status).to.equal(1); // Defeated

    // 2) Unapproved recipient fails Key 2 reservation
    await vault
      .connect(founder)
      .createProposal(1, "Unapproved", 3 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, makeInv("20", recipient2.address));
    await vault.connect(founder).castVote(2, true);
    await vault.connect(alice).castVote(2, true);
    await vault.connect(bob).castVote(2, true);
    await vault.connect(carol).castVote(2, false);
    await expect(vault.finalizeProposal(2)).to.be.revertedWithCustomError(vault, "UnapprovedRecipient");

    // 3) 35 AVAX out of 100 AVAX > 30% limit => reverts without exception
    await vault
      .connect(founder)
      .createProposal(1, "Over 30%", 3 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, makeInv("35", recipient1.address));
    await vault.connect(founder).castVote(3, true);
    await vault.connect(alice).castVote(3, true);
    await vault.connect(bob).castVote(3, true);
    await vault.connect(carol).castVote(3, false);
    await expect(vault.finalizeProposal(3)).to.be.revertedWithCustomError(
      vault,
      "ConcentrationLimitExceeded"
    );

    // 4) 35 AVAX WITH isConcentrationException=true => 3/4 (75%) passes!
    await vault
      .connect(founder)
      .createProposal(1, "Exception 35%", 3 * ONE_DAY, ethers.ZeroAddress, 0, false, 0, EMPTY_RULE_ACTION, makeInv("35", recipient1.address, true));
    await vault.connect(founder).castVote(4, true);
    await vault.connect(alice).castVote(4, true);
    await vault.connect(bob).castVote(4, true);
    await vault.connect(carol).castVote(4, false);
    await vault.finalizeProposal(4);

    const p4 = await vault.getProposal(4);
    expect(p4.status).to.equal(2); // ApprovedCoolingOff
    expect((await vault.getTreasurySnapshot()).reservedCapital).to.equal(ethers.parseEther("35"));
  });

  it("enforces 24h Cooling-Off Vault, anti-spam challenge cap, conflict-free review, execution & PnL returns", async function () {
    const { vault, founder, alice, bob, carol, recipient1 } = await setupFourActiveVoters();

    // Advance tenure + 1 more cycle so Alice & Bob reach Established (90d, 2 cycles, >=80 score)
    await vault.connect(founder).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(alice).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(bob).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(carol).depositContribution({ value: DEFAULT_QUOTA });
    await time.increase(CYCLE_DURATION + 1);
    await vault.advanceCycle();
    await vault.checkAndAdvanceMember(alice.address);
    await vault.checkAndAdvanceMember(bob.address);
    await vault.checkAndAdvanceMember(carol.address);

    // Total pool is now 140 AVAX -> 30% max = 42 AVAX. Request 30 AVAX.
    await vault.connect(founder).createProposal(
      1,
      "Valid Investment",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "Avalanche Subnet Bond",
        description: "Fixed-yield note",
        requestedCapital: ethers.parseEther("30"),
        recipient: recipient1.address,
        expectedDurationDays: 30,
        riskDisclosure: "Counterparty risk",
        exitConditions: "Maturity settlement",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, true);
    await vault.connect(carol).castVote(1, true);
    await vault.finalizeProposal(1);

    // Cannot execute during 24h cooling-off
    await expect(vault.executeInvestment(1)).to.be.revertedWithCustomError(vault, "CoolingOffActive");

    // Alice challenges proposal 1
    await vault.connect(alice).challengeInvestment(1, "Verify recipient KYC", "ipfs://QmEvidence1");
    await expect(
      vault.connect(alice).challengeInvestment(1, "Spam", "ipfs://Qm2")
    ).to.be.revertedWithCustomError(vault, "ProposalNotActive");

    // Conflicted reviewer (founder=proposer, alice=challenger) cannot resolve
    await expect(
      vault.connect(founder).resolveChallenge(1, false, "Self-approve")
    ).to.be.revertedWithCustomError(vault, "ConflictedReviewer");
    await expect(
      vault.connect(alice).resolveChallenge(1, true, "Self-uphold")
    ).to.be.revertedWithCustomError(vault, "ConflictedReviewer");

    // Bob (Established, unconflicted) dismisses challenge
    await vault.connect(bob).resolveChallenge(1, false, "Verified legitimate recipient");

    // Carol challenges (2nd challenge); Bob dismisses; 3rd challenge hits maxChallengesPerProposal=2
    await vault.connect(carol).challengeInvestment(1, "Second check", "ipfs://QmEvidence2");
    await vault.connect(bob).resolveChallenge(1, false, "Confirmed");
    await expect(
      vault.connect(bob).challengeInvestment(1, "Third spam", "ipfs://Qm3")
    ).to.be.revertedWithCustomError(vault, "ChallengeLimitReached");

    // Advance past 24h cooling off and execute investment (Key 2)
    await time.increase(COOLING_OFF + 1);
    const balBefore = await ethers.provider.getBalance(recipient1.address);
    await vault.executeInvestment(1);
    const balAfter = await ethers.provider.getBalance(recipient1.address);
    expect(balAfter - balBefore).to.equal(ethers.parseEther("30"));

    const snap = await vault.getTreasurySnapshot();
    expect(snap.investedCapital).to.equal(ethers.parseEther("30"));
    expect(snap.reservedCapital).to.equal(0n);

    // Split-proposal concentration bypass check:
    // Total pool = 140 AVAX (max 30% = 42 AVAX). recipient1 already has 30 AVAX exposure!
    // Requesting another 20 AVAX to recipient1 (30 + 20 = 50 > 42) must revert!
    await vault.connect(founder).createProposal(
      1,
      "Split Bypass",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "Split Attempt",
        description: "Second tranche",
        requestedCapital: ethers.parseEther("20"),
        recipient: recipient1.address,
        expectedDurationDays: 30,
        riskDisclosure: "None",
        exitConditions: "30d",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );
    await vault.connect(founder).castVote(2, true);
    await vault.connect(alice).castVote(2, true);
    await vault.connect(bob).castVote(2, true);
    await vault.connect(carol).castVote(2, true);
    await expect(vault.finalizeProposal(2)).to.be.revertedWithCustomError(
      vault,
      "ConcentrationLimitExceeded"
    );

    // Record return: 30 AVAX principal + 4 AVAX profit = 34 AVAX; reliabilityScore unaffected!
    const scoreBeforeReturn = (await vault.getMember(alice.address)).reliabilityScore;
    await vault
      .connect(recipient1)
      .recordInvestmentReturn(1, ethers.parseEther("30"), { value: ethers.parseEther("34") });
    const aliceAfterReturn = await vault.getMember(alice.address);
    expect(aliceAfterReturn.realizedPnL).to.equal(ethers.parseEther("1")); // 25% of 4 AVAX profit
    expect(aliceAfterReturn.reliabilityScore).to.equal(scoreBeforeReturn);

    await assertSolvencyInvariant(vault);
  });

  it("cancels investment and releases reservedCapital when challenge is upheld, and applies RuleChange", async function () {
    const { vault, founder, alice, bob, carol, recipient1, recipient2 } =
      await setupFourActiveVoters();

    await vault.connect(founder).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(alice).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(bob).depositContribution({ value: DEFAULT_QUOTA });
    await vault.connect(carol).depositContribution({ value: DEFAULT_QUOTA });
    await time.increase(CYCLE_DURATION + 1);
    await vault.advanceCycle();
    await vault.checkAndAdvanceMember(alice.address);
    await vault.checkAndAdvanceMember(bob.address);
    await vault.checkAndAdvanceMember(carol.address);

    // RuleChange (param 13 = ApprovedRecipient) to approve recipient2
    await vault.connect(founder).createProposal(
      2,
      "Approve Recipient 2",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      { param: 13, uintValue: 0n, addrValue: recipient2.address, boolValue: true },
      EMPTY_INVESTMENT
    );
    await vault.connect(founder).castVote(1, true);
    await vault.connect(alice).castVote(1, true);
    await vault.connect(bob).castVote(1, true);
    await vault.connect(carol).castVote(1, false);
    await vault.finalizeProposal(1);
    expect(await vault.isApprovedRecipient(recipient2.address)).to.equal(true);

    // Investment proposal to recipient1 -> challenged & upheld -> reservedCapital released
    await vault.connect(founder).createProposal(
      1,
      "Challenged Proposal",
      3 * ONE_DAY,
      ethers.ZeroAddress,
      0,
      false,
      0,
      EMPTY_RULE_ACTION,
      {
        projectName: "Risky Farm",
        description: "Test",
        requestedCapital: ethers.parseEther("20"),
        recipient: recipient1.address,
        expectedDurationDays: 30,
        riskDisclosure: "High",
        exitConditions: "7d",
        conflictOfInterest: "None",
        isConcentrationException: false,
      }
    );
    await vault.connect(founder).castVote(2, true);
    await vault.connect(alice).castVote(2, true);
    await vault.connect(bob).castVote(2, true);
    await vault.connect(carol).castVote(2, true);
    await vault.finalizeProposal(2);

    const snapReserved = await vault.getTreasurySnapshot();
    expect(snapReserved.reservedCapital).to.equal(ethers.parseEther("20"));

    await vault.connect(alice).challengeInvestment(2, "Audit warning", "ipfs://QmWarn");
    await vault.connect(bob).resolveChallenge(2, true, "Confirmed audit risk");

    const prop2 = await vault.getProposal(2);
    expect(prop2.status).to.equal(6); // Cancelled
    const snapAfter = await vault.getTreasurySnapshot();
    expect(snapAfter.reservedCapital).to.equal(0n);
    expect(snapAfter.availableCapital).to.equal(ethers.parseEther("140"));
    await assertSolvencyInvariant(vault);
  });
});
