import type { ContentDefinition } from "./types.js";

/** Small hand-built content set used for manual sanity-checks and as a default in both apps. */
export const sampleContent: ContentDefinition = {
  clickValue: 1,
  buildings: [
    { id: "farm", name: "Farm", baseCost: 15, baseOutput: 0.1, costCurve: "pooled-exponential" },
    { id: "mine", name: "Mine", baseCost: 100, baseOutput: 0.8, costCurve: "pooled-exponential" },
    { id: "factory", name: "Factory", baseCost: 1100, baseOutput: 7, costCurve: "pooled-exponential" },
    { id: "bank", name: "Bank", baseCost: 12000, baseOutput: 60, costCurve: "pooled-exponential" },
  ],
  upgrades: [
    {
      id: "better_soil",
      name: "Better Soil",
      cost: 500,
      unlockCondition: { type: "buildingCount", buildingId: "farm", count: 25 },
      effect: { type: "globalIncomeMultiplier", value: 0.1 },
    },
    {
      id: "deeper_shafts",
      name: "Deeper Shafts",
      cost: 5000,
      unlockCondition: { type: "buildingCount", buildingId: "mine", count: 25 },
      effect: { type: "globalIncomeMultiplier", value: 0.1 },
    },
    {
      id: "assembly_lines",
      name: "Assembly Lines",
      cost: 50000,
      unlockCondition: { type: "buildingCount", buildingId: "factory", count: 25 },
      effect: { type: "globalIncomeMultiplier", value: 0.15 },
    },
  ],
};
