# Idle Game MVP + Balance Companion

Zero story, zero theming. Buildings, upgrades, a clickable resource generator — and a local
companion app for designing content and running an automated playtester bot.

## Why three packages

The game and the bot must run the **exact same simulation code**, or the bot's balance numbers
stop meaning anything about the real game. So:

- [`engine/`](engine) — plain TypeScript, zero UI. Pure functions: cost curves, income,
  purchases, time advancement, payback, and the bot's decision algorithm. This is the part that
  has to be exactly right.
- [`game/`](game) — thin Vite + vanilla TS web client. Renders state, lets a human click things.
- [`balance-app/`](balance-app) — local Vite + React app. Edits content JSON (buildings/upgrades)
  and runs the engine headless, driven by the bot instead of a human.

The bot isn't a separate reimplementation of the rules — it's just another "player" calling the
same `buyBuilding` / `buyUpgrade` / `tick` a human's click would trigger.

## Content model

Buildings and upgrades are typed JSON, not code. `effect`, `unlockCondition`, and `costCurve` are
string-tagged unions resolved through small registries (`engine/src/effects.ts`,
`engine/src/costCurves.ts`) — adding a new effect type means one new case in `applyEffect()`, not
changes to the game client, balance app, or bot.

```json
{ "id": "farm", "baseCost": 15, "baseOutput": 0.1, "costCurve": "pooled-exponential" }
```

```json
{
  "id": "better_soil",
  "cost": 500,
  "unlockCondition": { "type": "buildingCount", "buildingId": "farm", "count": 25 },
  "effect": { "type": "globalIncomeMultiplier", "value": 0.1 }
}
```

Cost is **pooled**: `computeBuildingCost` grows off total buildings owned across the whole empire
(`growthRate ^ totalPooledOwned`), not a per-building counter — buying a mine makes the next farm
more expensive too.

## The bot

`engine/src/bot.ts` implements greedy-toward-global-best-payback with unbounded saving: at each
simulated second, it computes `payback = cost / Δincome` for every affordable-or-not option
(buildings + unlocked upgrades), picks the single lowest, and only buys once *that* option is
affordable — it does not settle for a cheaper, worse-payback option while waiting. Left alone
(`preferenceStrength = 0`) this always converges on one dominant building line, which is by
design: see the preference system below.

### Preference weighting (for build-diversity / achievement testing)

Each building gets a sampled weight `pref_i` (lognormal, centered on 1.0); the bot evaluates
`effective_payback_i = payback_i / pref_i` instead of raw payback. `preferenceStrength = 0`
reproduces pure optimal play; higher strength pulls the bot into building lines a purely optimal
player would skip. Two modes in the Playtester panel:

- **Randomized batch** — N runs, each with a freshly sampled preference vector. Used to tally
  which achievements are earned across "reasonably varied" play (`tallyAchievementsAcrossBatch`).
- **Manual preference** — a hand-set vector, single run, to test one specific playstyle.

## Running it

```bash
npm install
npm run build:engine
npm run dev:game       # http://localhost:5173
npm run dev:balance    # http://localhost:5174
npm run test:engine
```

`game/` and `balance-app/` both import `@idle/engine` as an npm workspace package — rebuild the
engine (`npm run build:engine`) after changing anything under `engine/src`.

## Out of scope for this MVP

Ascension/prestige, building-specific upgrade effects (`buildingMultiplier`, `flatIncomeAdd`),
art/theming/sound, save/load or persistence. The achievement set in
`engine/src/achievements.ts` is a placeholder for exercising the tally UI, not a designed set.
