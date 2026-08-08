import type { CostCurveId } from "./types.js";

const DEFAULT_GROWTH_RATE = 1.07;

/**
 * A cost curve maps (baseCost, totalPooledOwned, growthRate) -> next unit cost.
 * "Pooled" curves key off total buildings owned across the whole empire, not
 * just the count of the one building being priced.
 */
type CostCurveFn = (baseCost: number, totalPooledOwned: number, growthRate: number) => number;

const costCurves: Record<CostCurveId, CostCurveFn> = {
  "pooled-exponential": (baseCost, totalPooledOwned, growthRate) =>
    baseCost * Math.pow(growthRate, totalPooledOwned),
};

export function evaluateCostCurve(
  curveId: CostCurveId,
  baseCost: number,
  totalPooledOwned: number,
  growthRate: number = DEFAULT_GROWTH_RATE
): number {
  const fn = costCurves[curveId];
  if (!fn) {
    throw new Error(`Unknown cost curve: ${curveId}`);
  }
  return fn(baseCost, totalPooledOwned, growthRate);
}
