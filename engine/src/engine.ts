import { evaluateCostCurve } from "./costCurves.js";
import { accumulateEffects, incomeMultiplier } from "./effects.js";
import type { ContentDefinition, GameState, PurchaseTarget, UpgradeDef } from "./types.js";

function totalPooledOwned(state: GameState): number {
  return Object.values(state.buildingsOwned).reduce((sum, n) => sum + n, 0);
}

function findBuilding(content: ContentDefinition, buildingId: string) {
  const building = content.buildings.find((b) => b.id === buildingId);
  if (!building) throw new Error(`Unknown building: ${buildingId}`);
  return building;
}

function findUpgrade(content: ContentDefinition, upgradeId: string) {
  const upgrade = content.upgrades.find((u) => u.id === upgradeId);
  if (!upgrade) throw new Error(`Unknown upgrade: ${upgradeId}`);
  return upgrade;
}

/** Cost to buy the next unit of `buildingId`, given the whole empire's pooled size. */
export function computeBuildingCost(state: GameState, content: ContentDefinition, buildingId: string): number {
  const building = findBuilding(content, buildingId);
  return evaluateCostCurve(building.costCurve, building.baseCost, totalPooledOwned(state), building.growthRate);
}

/** $/sec from all owned buildings, after purchased-upgrade multipliers. */
export function computeTotalIncome(state: GameState, content: ContentDefinition): number {
  const baseIncome = content.buildings.reduce((sum, building) => {
    const owned = state.buildingsOwned[building.id] ?? 0;
    return sum + owned * building.baseOutput;
  }, 0);
  return baseIncome * incomeMultiplier(accumulateEffects(state, content));
}

function isUnlockConditionMet(state: GameState, condition: UpgradeDef["unlockCondition"]): boolean {
  switch (condition.type) {
    case "buildingCount":
      return (state.buildingsOwned[condition.buildingId] ?? 0) >= condition.count;
    default: {
      const _exhaustive: never = condition.type;
      throw new Error(`Unknown unlock condition type: ${_exhaustive}`);
    }
  }
}

/** Upgrades whose unlock condition is met but that haven't been purchased yet. */
export function getUnlockedUpgrades(state: GameState, content: ContentDefinition): UpgradeDef[] {
  return content.upgrades.filter(
    (u) => !state.upgradesPurchased.includes(u.id) && isUnlockConditionMet(state, u.unlockCondition)
  );
}

export interface PurchaseResult {
  state: GameState;
  ok: boolean;
  reason?: string;
}

/** Pure: returns a new state, never mutates the input. */
export function buyBuilding(state: GameState, content: ContentDefinition, buildingId: string): PurchaseResult {
  const cost = computeBuildingCost(state, content, buildingId);
  if (state.cash < cost) {
    return { state, ok: false, reason: "insufficient cash" };
  }
  return {
    ok: true,
    state: {
      ...state,
      cash: state.cash - cost,
      buildingsOwned: {
        ...state.buildingsOwned,
        [buildingId]: (state.buildingsOwned[buildingId] ?? 0) + 1,
      },
    },
  };
}

/** Pure: returns a new state, never mutates the input. */
export function buyUpgrade(state: GameState, content: ContentDefinition, upgradeId: string): PurchaseResult {
  const upgrade = findUpgrade(content, upgradeId);
  if (state.upgradesPurchased.includes(upgradeId)) {
    return { state, ok: false, reason: "already purchased" };
  }
  if (!isUnlockConditionMet(state, upgrade.unlockCondition)) {
    return { state, ok: false, reason: "locked" };
  }
  if (state.cash < upgrade.cost) {
    return { state, ok: false, reason: "insufficient cash" };
  }
  return {
    ok: true,
    state: {
      ...state,
      cash: state.cash - upgrade.cost,
      upgradesPurchased: [...state.upgradesPurchased, upgradeId],
    },
  };
}

/**
 * Advance the simulation by `seconds`. Income accrues continuously;
 * `clicks` (if provided) adds flat click income for the interval on top.
 * Pure: returns a new state.
 */
export function tick(state: GameState, content: ContentDefinition, seconds: number, clicks = 0): GameState {
  const income = computeTotalIncome(state, content);
  return {
    ...state,
    cash: state.cash + income * seconds + clicks * content.clickValue,
    elapsedSeconds: state.elapsedSeconds + seconds,
  };
}

/**
 * cost ÷ Δincome for a hypothetical purchase, i.e. seconds of income needed
 * to "earn back" the purchase. Lower is better. Ignores affordability — this
 * is a lookahead metric, not a purchase attempt — so it works for options
 * the player/bot can't afford yet.
 */
export function payback(state: GameState, content: ContentDefinition, target: PurchaseTarget): number {
  const currentIncome = computeTotalIncome(state, content);

  if (target.kind === "building") {
    const cost = computeBuildingCost(state, content, target.id);
    const building = findBuilding(content, target.id);
    const hypotheticalState: GameState = {
      ...state,
      buildingsOwned: {
        ...state.buildingsOwned,
        [target.id]: (state.buildingsOwned[target.id] ?? 0) + 1,
      },
    };
    void building;
    const deltaIncome = computeTotalIncome(hypotheticalState, content) - currentIncome;
    return deltaIncome > 0 ? cost / deltaIncome : Infinity;
  }

  const upgrade = findUpgrade(content, target.id);
  const hypotheticalState: GameState = {
    ...state,
    upgradesPurchased: [...state.upgradesPurchased, target.id],
  };
  const deltaIncome = computeTotalIncome(hypotheticalState, content) - currentIncome;
  return deltaIncome > 0 ? upgrade.cost / deltaIncome : Infinity;
}
