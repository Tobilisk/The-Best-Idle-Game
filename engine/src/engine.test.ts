import { describe, expect, it } from "vitest";
import { buyBuilding, buyUpgrade, computeBuildingCost, computeTotalIncome, getUnlockedUpgrades, payback, tick } from "./engine.js";
import { runSimulation } from "./bot.js";
import { createInitialState } from "./types.js";
import { sampleContent } from "./sampleContent.js";

describe("computeBuildingCost", () => {
  it("matches baseCost with zero owned", () => {
    const state = createInitialState();
    expect(computeBuildingCost(state, sampleContent, "farm")).toBe(15);
  });

  it("is pooled: buying an unrelated building raises this building's cost too", () => {
    const state = { ...createInitialState(), cash: 1000 };
    const costBefore = computeBuildingCost(state, sampleContent, "farm");
    const afterMine = buyBuilding(state, sampleContent, "mine");
    expect(afterMine.ok).toBe(true);
    const costAfter = computeBuildingCost(afterMine.state, sampleContent, "farm");
    expect(costAfter).toBeGreaterThan(costBefore);
  });
});

describe("buyBuilding / buyUpgrade purity", () => {
  it("does not mutate the input state", () => {
    const state = createInitialState();
    const frozen = JSON.parse(JSON.stringify(state));
    buyBuilding(state, sampleContent, "farm");
    expect(state).toEqual(frozen);
  });

  it("rejects a purchase the player can't afford", () => {
    const state = createInitialState();
    const result = buyBuilding(state, sampleContent, "bank");
    expect(result.ok).toBe(false);
    expect(result.state).toBe(state);
  });
});

describe("computeTotalIncome", () => {
  it("is zero with no buildings", () => {
    expect(computeTotalIncome(createInitialState(), sampleContent)).toBe(0);
  });

  it("applies purchased globalIncomeMultiplier effects additively", () => {
    let state = createInitialState();
    state = { ...state, buildingsOwned: { farm: 25 }, cash: 10_000 };
    const baseIncome = computeTotalIncome(state, sampleContent);
    const withUpgrade = buyUpgrade(state, sampleContent, "better_soil");
    expect(withUpgrade.ok).toBe(true);
    expect(computeTotalIncome(withUpgrade.state, sampleContent)).toBeCloseTo(baseIncome * 1.1, 6);
  });
});

describe("getUnlockedUpgrades", () => {
  it("hides upgrades until their unlock condition is met", () => {
    const state = createInitialState();
    expect(getUnlockedUpgrades(state, sampleContent)).toHaveLength(0);
  });

  it("reveals an upgrade once its condition is met, and hides it again once purchased", () => {
    const state = { ...createInitialState(), buildingsOwned: { farm: 25 }, cash: 10_000 };
    const unlocked = getUnlockedUpgrades(state, sampleContent);
    expect(unlocked.map((u) => u.id)).toContain("better_soil");

    const afterBuy = buyUpgrade(state, sampleContent, "better_soil");
    expect(getUnlockedUpgrades(afterBuy.state, sampleContent).map((u) => u.id)).not.toContain("better_soil");
  });
});

describe("tick", () => {
  it("adds income*seconds plus click income", () => {
    const state = { ...createInitialState(), buildingsOwned: { farm: 10 } }; // 1.0 $/sec
    const next = tick(state, sampleContent, 10, 5); // 5 clicks * $1 clickValue
    expect(next.cash).toBeCloseTo(10 * 1.0 + 5 * 1, 6);
    expect(next.elapsedSeconds).toBe(10);
  });
});

describe("payback", () => {
  it("is finite and positive for an income-producing building", () => {
    const state = createInitialState();
    const p = payback(state, sampleContent, { kind: "building", id: "farm" });
    expect(p).toBeGreaterThan(0);
    expect(Number.isFinite(p)).toBe(true);
  });
});

describe("runSimulation (bot integration)", () => {
  it("never spends into negative cash and accumulates buildings over time", () => {
    const result = runSimulation(sampleContent, { clicksPerSecond: 1, durationSeconds: 3600, seed: 42 });
    for (const sample of result.samples) {
      expect(sample.cash).toBeGreaterThanOrEqual(0);
    }
    const totalOwned = Object.values(result.finalState.buildingsOwned).reduce((sum, n) => sum + n, 0);
    expect(totalOwned).toBeGreaterThan(0);
  });

  it("without bootstrap income (no clicks, nothing owned) the bot buys nothing", () => {
    // Deliberately checks the degenerate case: cash stays at 0 forever, so
    // nothing is ever affordable regardless of preference weights.
    const result = runSimulation(sampleContent, {
      clicksPerSecond: 0,
      durationSeconds: 600,
      preferenceVector: { farm: 0.01, mine: 100, factory: 0.01, bank: 0.01 },
    });
    expect(result.finalState.cash).toBe(0);
    expect(Object.keys(result.finalState.buildingsOwned)).toHaveLength(0);
  });

  it("a strong preference bias steers the bot toward that building over the payback-optimal pick", () => {
    // farm(150) < mine(125)? no: mine has the better raw payback at t=0
    // (cost/output = 100/0.8=125 vs farm 15/0.1=150), so an unbiased bot
    // buys mine first. A strong bias toward factory should override that.
    const biased = runSimulation(sampleContent, {
      clicksPerSecond: 5,
      durationSeconds: 1800,
      preferenceVector: { farm: 0.01, mine: 0.01, factory: 100, bank: 0.01 },
      seed: 7,
    });
    expect(biased.finalState.buildingsOwned.factory ?? 0).toBeGreaterThan(0);
  });
});
