import type { ContentDefinition, Effect, GameState } from "./types.js";

/**
 * Sum of purchased effects, keyed by type. Extensibility point: a new effect
 * type gets a new accumulator field here and one case in the switch below —
 * callers (engine.ts, game/, balance-app/) never need to change.
 */
export interface EffectAccumulator {
  globalIncomeMultiplierBonus: number;
}

function emptyAccumulator(): EffectAccumulator {
  return { globalIncomeMultiplierBonus: 0 };
}

function applyEffect(acc: EffectAccumulator, effect: Effect): void {
  switch (effect.type) {
    case "globalIncomeMultiplier":
      acc.globalIncomeMultiplierBonus += effect.value;
      return;
    default: {
      const _exhaustive: never = effect.type;
      throw new Error(`Unknown effect type: ${_exhaustive}`);
    }
  }
}

export function accumulateEffects(state: GameState, content: ContentDefinition): EffectAccumulator {
  const acc = emptyAccumulator();
  for (const upgradeId of state.upgradesPurchased) {
    const upgrade = content.upgrades.find((u) => u.id === upgradeId);
    if (upgrade) applyEffect(acc, upgrade.effect);
  }
  return acc;
}

/** Effect bonuses stack additively, e.g. two +10% upgrades give 1.20x, not 1.21x. */
export function incomeMultiplier(acc: EffectAccumulator): number {
  return 1 + acc.globalIncomeMultiplierBonus;
}
