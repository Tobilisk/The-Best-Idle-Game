import { buyBuilding, buyUpgrade, computeBuildingCost, computeTotalIncome, getUnlockedUpgrades, payback, tick } from "./engine.js";
import { gaussianRandom, mulberry32, type Rng } from "./rng.js";
import type { ContentDefinition, GameState, PurchaseTarget } from "./types.js";

/**
 * Weight per building id. 1.0 = no bias. >1 makes a building look more
 * attractive than its raw economics justify; <1 makes it look worse.
 * Upgrades are always neutral (1.0) — the diversity question this models is
 * "which building lines does the bot invest in", not upgrade timing.
 */
export type PreferenceVector = Record<string, number>;

export function neutralPreferenceVector(content: ContentDefinition): PreferenceVector {
  const vector: PreferenceVector = {};
  for (const building of content.buildings) vector[building.id] = 1;
  return vector;
}

/**
 * Sample a preference vector centered on 1.0. `strength` 0 reproduces the
 * neutral vector (pure optimal play); higher strength pulls individual
 * buildings further from 1.0 in either direction. Lognormal so weights stay
 * positive and the distribution is symmetric in log-space around 1.0.
 */
export function samplePreferenceVector(content: ContentDefinition, strength: number, rng: Rng): PreferenceVector {
  const vector: PreferenceVector = {};
  for (const building of content.buildings) {
    vector[building.id] = strength <= 0 ? 1 : Math.exp(strength * gaussianRandom(rng));
  }
  return vector;
}

function preferenceFor(vector: PreferenceVector, target: PurchaseTarget): number {
  if (target.kind !== "building") return 1;
  return vector[target.id] ?? 1;
}

function costOf(state: GameState, content: ContentDefinition, target: PurchaseTarget): number {
  if (target.kind === "building") return computeBuildingCost(state, content, target.id);
  const upgrade = content.upgrades.find((u) => u.id === target.id);
  if (!upgrade) throw new Error(`Unknown upgrade: ${target.id}`);
  return upgrade.cost;
}

function purchase(state: GameState, content: ContentDefinition, target: PurchaseTarget): GameState {
  const result = target.kind === "building" ? buyBuilding(state, content, target.id) : buyUpgrade(state, content, target.id);
  if (!result.ok) throw new Error(`Bot attempted an invalid purchase: ${target.kind}:${target.id} (${result.reason})`);
  return result.state;
}

export interface PurchaseLogEntry {
  time: number;
  kind: PurchaseTarget["kind"];
  id: string;
  cost: number;
  paybackAtPurchase: number;
}

/**
 * One decision pass: repeatedly buy the single globally-best (lowest
 * effective-payback) option as long as it's affordable, then stop — even if
 * cheaper, worse options are affordable. This is the "unbounded saving"
 * behavior: the bot holds cash for its real target instead of settling.
 */
export function botDecisionStep(
  state: GameState,
  content: ContentDefinition,
  preferenceVector: PreferenceVector,
  time: number
): { state: GameState; purchases: PurchaseLogEntry[] } {
  const purchases: PurchaseLogEntry[] = [];
  const maxIterations = 10_000;

  for (let i = 0; i < maxIterations; i++) {
    const options: PurchaseTarget[] = [
      ...content.buildings.map((b): PurchaseTarget => ({ kind: "building", id: b.id })),
      ...getUnlockedUpgrades(state, content).map((u): PurchaseTarget => ({ kind: "upgrade", id: u.id })),
    ];
    if (options.length === 0) break;

    let best: { target: PurchaseTarget; effectivePayback: number; basePayback: number } | null = null;
    for (const target of options) {
      const basePayback = payback(state, content, target);
      if (!Number.isFinite(basePayback)) continue;
      const effectivePayback = basePayback / preferenceFor(preferenceVector, target);
      if (!best || effectivePayback < best.effectivePayback) {
        best = { target, effectivePayback, basePayback };
      }
    }
    if (!best) break;

    const cost = costOf(state, content, best.target);
    if (state.cash < cost) break; // best option isn't affordable yet — save for it, don't settle

    state = purchase(state, content, best.target);
    purchases.push({ time, kind: best.target.kind, id: best.target.id, cost, paybackAtPurchase: best.basePayback });
  }

  return { state, purchases };
}

export interface SimulationConfig {
  clicksPerSecond: number;
  durationSeconds: number;
  /** How often to record a {time, cash, income} sample. Default 60s. */
  sampleIntervalSeconds?: number;
  /** Manual mode: fixes the preference vector for the whole run. Overrides preferenceStrength. */
  preferenceVector?: PreferenceVector;
  /** Randomized mode: spread of sampled preference weights. 0 = pure optimal play. */
  preferenceStrength?: number;
  /** Seeds the preference sampling (and nothing else) for reproducibility. */
  seed?: number;
}

export interface SimulationSample {
  time: number;
  cash: number;
  income: number;
}

export interface SimulationResult {
  samples: SimulationSample[];
  purchases: PurchaseLogEntry[];
  finalState: GameState;
  preferenceVector: PreferenceVector;
}

export function runSimulation(content: ContentDefinition, config: SimulationConfig): SimulationResult {
  const sampleInterval = config.sampleIntervalSeconds ?? 60;
  const rng = mulberry32(config.seed ?? Date.now());
  const preferenceVector =
    config.preferenceVector ?? samplePreferenceVector(content, config.preferenceStrength ?? 0, rng);

  let state: GameState = { cash: 0, buildingsOwned: {}, upgradesPurchased: [], elapsedSeconds: 0 };
  const samples: SimulationSample[] = [];
  const purchases: PurchaseLogEntry[] = [];

  for (let t = 0; t <= config.durationSeconds; t += 1) {
    const decision = botDecisionStep(state, content, preferenceVector, t);
    state = decision.state;
    purchases.push(...decision.purchases);

    if (t % sampleInterval === 0) {
      samples.push({ time: t, cash: state.cash, income: computeTotalIncome(state, content) });
    }

    if (t < config.durationSeconds) {
      state = tick(state, content, 1, config.clicksPerSecond);
    }
  }

  return { samples, purchases, finalState: state, preferenceVector };
}

export interface BatchRunResult {
  runIndex: number;
  seed: number;
  result: SimulationResult;
}

/** Randomized batch mode: N runs, each with a freshly sampled preference vector. */
export function runBatch(content: ContentDefinition, config: SimulationConfig, numRuns: number): BatchRunResult[] {
  const baseSeed = config.seed ?? Date.now();
  const results: BatchRunResult[] = [];
  for (let i = 0; i < numRuns; i++) {
    const seed = baseSeed + i * 104729; // distinct seed per run, deterministic given baseSeed
    results.push({
      runIndex: i,
      seed,
      result: runSimulation(content, { ...config, preferenceVector: undefined, seed }),
    });
  }
  return results;
}
