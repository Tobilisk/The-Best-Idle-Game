// Content is data, not code: buildings/upgrades are typed JSON, and `effect`/
// `unlockCondition`/`costCurve` are string-tagged unions so new behavior is
// added by extending a registry (see costCurves.ts, effects.ts), not by
// touching callers.

export type CostCurveId = "pooled-exponential";

export interface BuildingDef {
  id: string;
  name: string;
  baseCost: number;
  baseOutput: number;
  costCurve: CostCurveId;
  /** Growth rate applied per pooled building owned. Defaults to 1.07 if omitted. */
  growthRate?: number;
}

export interface GlobalIncomeMultiplierEffect {
  type: "globalIncomeMultiplier";
  value: number;
}

// Extensibility point: add new effect shapes here (e.g. buildingMultiplier,
// flatIncomeAdd) and one case to applyEffects() in effects.ts. No other file
// needs to change.
export type Effect = GlobalIncomeMultiplierEffect;

export interface BuildingCountUnlockCondition {
  type: "buildingCount";
  buildingId: string;
  count: number;
}

export type UnlockCondition = BuildingCountUnlockCondition;

export interface UpgradeDef {
  id: string;
  name: string;
  cost: number;
  unlockCondition: UnlockCondition;
  effect: Effect;
}

export interface ContentDefinition {
  buildings: BuildingDef[];
  upgrades: UpgradeDef[];
  /** Flat $ added per click. */
  clickValue: number;
}

export interface GameState {
  cash: number;
  buildingsOwned: Record<string, number>;
  upgradesPurchased: string[];
  elapsedSeconds: number;
}

export function createInitialState(): GameState {
  return { cash: 0, buildingsOwned: {}, upgradesPurchased: [], elapsedSeconds: 0 };
}

export type PurchaseTarget =
  | { kind: "building"; id: string }
  | { kind: "upgrade"; id: string };
