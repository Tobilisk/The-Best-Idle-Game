import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  defaultAchievements,
  evaluateAchievements,
  neutralPreferenceVector,
  runBatch,
  runSimulation,
  tallyAchievementsAcrossBatch,
  type BatchRunResult,
  type ContentDefinition,
  type PreferenceVector,
  type SimulationResult,
} from "@idle/engine";

interface Props {
  content: ContentDefinition;
}

type Mode = "manual" | "batch";

const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const CHART_FLOOR = 0.01; // log-scale axis can't plot zero/negative

export default function Playtester({ content }: Props) {
  const [mode, setMode] = useState<Mode>("manual");
  const [clicksPerSecond, setClicksPerSecond] = useState(1);
  const [durationHours, setDurationHours] = useState(72);
  const [sampleIntervalSeconds, setSampleIntervalSeconds] = useState(60);
  const [manualPreference, setManualPreference] = useState<PreferenceVector>(() => neutralPreferenceVector(content));
  const [preferenceStrength, setPreferenceStrength] = useState(0.5);
  const [numRuns, setNumRuns] = useState(20);
  const [seed, setSeed] = useState(1);

  const [running, setRunning] = useState(false);
  const [singleResult, setSingleResult] = useState<SimulationResult | null>(null);
  const [batchResults, setBatchResults] = useState<BatchRunResult[] | null>(null);
  const [viewedRunIndex, setViewedRunIndex] = useState(0);

  function run() {
    setRunning(true);
    // Defer so the "Running..." state actually paints before the sync loop runs.
    setTimeout(() => {
      const durationSeconds = Math.round(durationHours * 3600);
      const baseConfig = { clicksPerSecond, durationSeconds, sampleIntervalSeconds, seed };
      if (mode === "manual") {
        setSingleResult(runSimulation(content, { ...baseConfig, preferenceVector: manualPreference }));
        setBatchResults(null);
      } else {
        const results = runBatch(content, { ...baseConfig, preferenceStrength }, numRuns);
        setBatchResults(results);
        setViewedRunIndex(0);
        setSingleResult(null);
      }
      setRunning(false);
    }, 0);
  }

  const displayedResult: SimulationResult | null =
    mode === "manual" ? singleResult : batchResults?.[viewedRunIndex]?.result ?? null;

  const chartData = useMemo(() => {
    if (!displayedResult) return [];
    return displayedResult.samples.map((s) => ({
      hours: Number((s.time / 3600).toFixed(3)),
      cash: Math.max(s.cash, CHART_FLOOR),
      income: Math.max(s.income, CHART_FLOOR),
    }));
  }, [displayedResult]);

  const achievementRows = useMemo(() => {
    if (mode === "manual" && singleResult) {
      const earned = evaluateAchievements(content, singleResult);
      return defaultAchievements.map((a) => ({ id: a.id, name: a.name, label: earned[a.id] ? "Earned" : "—" }));
    }
    if (mode === "batch" && batchResults) {
      const tally = tallyAchievementsAcrossBatch(content, batchResults.map((r) => r.result));
      return tally.map((t) => ({
        id: t.id,
        name: t.name,
        label: `${t.earnedCount}/${t.totalRuns} (${(t.earnedFraction * 100).toFixed(0)}%)`,
      }));
    }
    return [];
  }, [mode, singleResult, batchResults, content]);

  const purchaseLog = displayedResult?.purchases ?? [];
  const visiblePurchases = purchaseLog.slice(-300);

  return (
    <div>
      <div className="mode-toggle">
        <button className={mode === "manual" ? "active" : ""} onClick={() => setMode("manual")}>
          Manual preference (single run)
        </button>
        <button className={mode === "batch" ? "active" : ""} onClick={() => setMode("batch")}>
          Randomized batch
        </button>
      </div>

      <fieldset>
        <legend>Run configuration</legend>
        <div className="config-grid">
          <label>
            Click speed (clicks/sec)
            <input type="number" step="0.5" value={clicksPerSecond} onChange={(e) => setClicksPerSecond(Number(e.target.value))} />
          </label>
          <label>
            Simulated duration (hours)
            <input type="number" value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} />
          </label>
          <label>
            Sample interval (seconds)
            <input
              type="number"
              value={sampleIntervalSeconds}
              onChange={(e) => setSampleIntervalSeconds(Number(e.target.value))}
            />
          </label>
          <label>
            Seed
            <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
          </label>
          {mode === "batch" && (
            <label>
              Number of runs
              <input type="number" value={numRuns} onChange={(e) => setNumRuns(Number(e.target.value))} />
            </label>
          )}
        </div>

        {mode === "manual" ? (
          <>
            <div className="subtitle">Preference weight per building (1.0 = neutral / payback-optimal).</div>
            <div className="pref-grid">
              {content.buildings.map((b) => (
                <label key={b.id}>
                  {b.name}
                  <input
                    type="number"
                    step="0.1"
                    min="0.01"
                    value={manualPreference[b.id] ?? 1}
                    onChange={(e) => setManualPreference({ ...manualPreference, [b.id]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
          </>
        ) : (
          <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", maxWidth: 300 }}>
            Preference strength (0 = pure optimal play, higher = more build diversity)
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={preferenceStrength}
              onChange={(e) => setPreferenceStrength(Number(e.target.value))}
            />
            <span>{preferenceStrength.toFixed(2)}</span>
          </label>
        )}
      </fieldset>

      <button className="run-button" onClick={run} disabled={running || content.buildings.length === 0}>
        {running ? "Running…" : mode === "manual" ? "Run simulation" : `Run ${numRuns} simulations`}
      </button>

      {displayedResult && (
        <>
          {mode === "batch" && batchResults && (
            <div className="config-grid" style={{ maxWidth: 300, marginBottom: "1rem" }}>
              <label>
                Viewing run #
                <select value={viewedRunIndex} onChange={(e) => setViewedRunIndex(Number(e.target.value))}>
                  {batchResults.map((r) => (
                    <option key={r.runIndex} value={r.runIndex}>
                      #{r.runIndex} (seed {r.seed})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="stat-row">
            <div>
              Final cash
              <b>${fmt.format(displayedResult.finalState.cash)}</b>
            </div>
            <div>
              Final $/sec
              <b>{fmt.format(displayedResult.samples[displayedResult.samples.length - 1]?.income ?? 0)}</b>
            </div>
            <div>
              Purchases made
              <b>{purchaseLog.length}</b>
            </div>
          </div>

          <fieldset>
            <legend>$ and $/sec over simulated time (log scale)</legend>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="hours" label={{ value: "simulated hours", position: "insideBottom", offset: -5 }} />
                <YAxis scale="log" domain={[CHART_FLOOR, "auto"]} allowDataOverflow width={80} />
                <Tooltip formatter={(v: number) => fmt.format(v)} labelFormatter={(h) => `t = ${h}h`} />
                <Legend />
                <Line type="monotone" dataKey="cash" name="$" stroke="#2a6df4" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="income" name="$/sec" stroke="#f4972a" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </fieldset>

          <fieldset>
            <legend>Achievement tally</legend>
            <table>
              <thead>
                <tr>
                  <th>Achievement</th>
                  <th>{mode === "manual" ? "Result" : "Earned across batch"}</th>
                </tr>
              </thead>
              <tbody>
                {achievementRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td className={row.label.startsWith("Earned") ? "earned" : ""}>{row.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </fieldset>

          <fieldset>
            <legend>
              Purchase log {purchaseLog.length > 300 ? `(last 300 of ${purchaseLog.length})` : `(${purchaseLog.length})`}
            </legend>
            <div className="scroll-table">
              <table>
                <thead>
                  <tr>
                    <th>t (s)</th>
                    <th>Kind</th>
                    <th>ID</th>
                    <th>Cost</th>
                    <th>Payback (s)</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePurchases.map((p, i) => (
                    <tr key={i}>
                      <td>{p.time}</td>
                      <td>{p.kind}</td>
                      <td>{p.id}</td>
                      <td>${fmt.format(p.cost)}</td>
                      <td>{Number.isFinite(p.paybackAtPurchase) ? fmt.format(p.paybackAtPurchase) : "∞"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </fieldset>
        </>
      )}
    </div>
  );
}
