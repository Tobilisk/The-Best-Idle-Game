import type { ContentDefinition } from "./types.js";
import type { SimulationResult } from "./bot.js";

// Typed-data extensibility point, same pattern as Effect/UnlockCondition:
// add a condition shape here and one case in isConditionMet(), nothing else changes.
export type AchievementCondition =
  | { type: "buildingCount"; buildingId: string; count: number }
  | { type: "ownOneOfEachBuilding" }
  | { type: "upgradeCount"; count: number }
  | { type: "cashReached"; amount: number }
  | { type: "incomeReached"; amount: number };

export interface AchievementDef {
  id: string;
  name: string;
  condition: AchievementCondition;
}

/** Placeholder set for exercising the tally UI — replace with real design once content is real. */
export const defaultAchievements: AchievementDef[] = [
  { id: "first_farm", name: "First Farm", condition: { type: "buildingCount", buildingId: "farm", count: 1 } },
  { id: "farm_25", name: "Farming Village", condition: { type: "buildingCount", buildingId: "farm", count: 25 } },
  { id: "one_of_each", name: "Diversify", condition: { type: "ownOneOfEachBuilding" } },
  { id: "first_upgrade", name: "First Upgrade", condition: { type: "upgradeCount", count: 1 } },
  { id: "all_upgrades", name: "Fully Upgraded", condition: { type: "upgradeCount", count: 3 } },
  { id: "cash_10k", name: "Ten Grand", condition: { type: "cashReached", amount: 10_000 } },
  { id: "income_100", name: "Passive Hundred", condition: { type: "incomeReached", amount: 100 } },
];

function isConditionMet(content: ContentDefinition, result: SimulationResult, condition: AchievementCondition): boolean {
  const { finalState, samples } = result;
  switch (condition.type) {
    case "buildingCount":
      return (finalState.buildingsOwned[condition.buildingId] ?? 0) >= condition.count;
    case "ownOneOfEachBuilding":
      return content.buildings.every((b) => (finalState.buildingsOwned[b.id] ?? 0) >= 1);
    case "upgradeCount":
      return finalState.upgradesPurchased.length >= condition.count;
    case "cashReached":
      // Cash dips when spent, so check the sampled high-water mark, not just the final value.
      return samples.some((s) => s.cash >= condition.amount);
    case "incomeReached":
      return samples.some((s) => s.income >= condition.amount);
    default: {
      const _exhaustive: never = condition;
      throw new Error(`Unknown achievement condition: ${JSON.stringify(_exhaustive)}`);
    }
  }
}

export interface AchievementTallyEntry {
  id: string;
  name: string;
  earnedCount: number;
  totalRuns: number;
  earnedFraction: number;
}

export function evaluateAchievements(
  content: ContentDefinition,
  result: SimulationResult,
  achievements: AchievementDef[] = defaultAchievements
): Record<string, boolean> {
  const earned: Record<string, boolean> = {};
  for (const achievement of achievements) {
    earned[achievement.id] = isConditionMet(content, result, achievement.condition);
  }
  return earned;
}

/** Across a batch of runs: how many runs earned each achievement, regardless of preference settings. */
export function tallyAchievementsAcrossBatch(
  content: ContentDefinition,
  results: SimulationResult[],
  achievements: AchievementDef[] = defaultAchievements
): AchievementTallyEntry[] {
  return achievements.map((achievement) => {
    const earnedCount = results.filter((r) => isConditionMet(content, r, achievement.condition)).length;
    return {
      id: achievement.id,
      name: achievement.name,
      earnedCount,
      totalRuns: results.length,
      earnedFraction: results.length === 0 ? 0 : earnedCount / results.length,
    };
  });
}
