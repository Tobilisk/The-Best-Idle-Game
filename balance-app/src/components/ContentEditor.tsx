import { useMemo } from "react";
import type { BuildingDef, ContentDefinition, UpgradeDef } from "@idle/engine";

interface Props {
  content: ContentDefinition;
  onChange: (content: ContentDefinition) => void;
}

function newBuilding(index: number): BuildingDef {
  return {
    id: `building_${index}`,
    name: "New Building",
    baseCost: 10,
    baseOutput: 0.1,
    costCurve: "pooled-exponential",
  };
}

function newUpgrade(index: number, firstBuildingId: string): UpgradeDef {
  return {
    id: `upgrade_${index}`,
    name: "New Upgrade",
    cost: 100,
    unlockCondition: { type: "buildingCount", buildingId: firstBuildingId, count: 10 },
    effect: { type: "globalIncomeMultiplier", value: 0.1 },
  };
}

export default function ContentEditor({ content, onChange }: Props) {
  const warnings = useMemo(() => validate(content), [content]);

  function updateBuilding(index: number, patch: Partial<BuildingDef>) {
    const buildings = content.buildings.slice();
    buildings[index] = { ...buildings[index], ...patch };
    onChange({ ...content, buildings });
  }

  function deleteBuilding(index: number) {
    onChange({ ...content, buildings: content.buildings.filter((_, i) => i !== index) });
  }

  function addBuilding() {
    onChange({ ...content, buildings: [...content.buildings, newBuilding(content.buildings.length + 1)] });
  }

  function updateUpgrade(index: number, patch: Partial<UpgradeDef>) {
    const upgrades = content.upgrades.slice();
    upgrades[index] = { ...upgrades[index], ...patch };
    onChange({ ...content, upgrades });
  }

  function updateUnlockCondition(index: number, patch: Partial<UpgradeDef["unlockCondition"]>) {
    const upgrade = content.upgrades[index];
    updateUpgrade(index, { unlockCondition: { ...upgrade.unlockCondition, ...patch } });
  }

  function updateEffectValue(index: number, value: number) {
    const upgrade = content.upgrades[index];
    updateUpgrade(index, { effect: { ...upgrade.effect, value } });
  }

  function deleteUpgrade(index: number) {
    onChange({ ...content, upgrades: content.upgrades.filter((_, i) => i !== index) });
  }

  function addUpgrade() {
    const firstBuildingId = content.buildings[0]?.id ?? "";
    onChange({ ...content, upgrades: [...content.upgrades, newUpgrade(content.upgrades.length + 1, firstBuildingId)] });
  }

  return (
    <div>
      {warnings.length > 0 && (
        <div className="warning-banner">
          <strong>{warnings.length} validation warning{warnings.length > 1 ? "s" : ""}</strong>
          <ul>
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <fieldset>
        <legend>Global</legend>
        <label>
          Click value ($ per click)&nbsp;
          <input
            type="number"
            step="0.1"
            value={content.clickValue}
            onChange={(e) => onChange({ ...content, clickValue: Number(e.target.value) })}
          />
        </label>
      </fieldset>

      <fieldset>
        <legend>Buildings</legend>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Base cost</th>
              <th>Base output ($/s)</th>
              <th>Growth rate</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {content.buildings.map((b, i) => (
              <tr key={i}>
                <td>
                  <input type="text" value={b.id} onChange={(e) => updateBuilding(i, { id: e.target.value })} />
                </td>
                <td>
                  <input type="text" value={b.name} onChange={(e) => updateBuilding(i, { name: e.target.value })} />
                </td>
                <td>
                  <input
                    type="number"
                    value={b.baseCost}
                    onChange={(e) => updateBuilding(i, { baseCost: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.01"
                    value={b.baseOutput}
                    onChange={(e) => updateBuilding(i, { baseOutput: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.01"
                    value={b.growthRate ?? 1.07}
                    onChange={(e) => updateBuilding(i, { growthRate: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <button className="icon-btn" onClick={() => deleteBuilding(i)} title="Delete">
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={addBuilding}>+ Add building</button>
      </fieldset>

      <fieldset>
        <legend>Upgrades</legend>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Cost</th>
              <th>Unlocks at</th>
              <th>Effect: +% global income</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {content.upgrades.map((u, i) => (
              <tr key={i}>
                <td>
                  <input type="text" value={u.id} onChange={(e) => updateUpgrade(i, { id: e.target.value })} />
                </td>
                <td>
                  <input type="text" value={u.name} onChange={(e) => updateUpgrade(i, { name: e.target.value })} />
                </td>
                <td>
                  <input
                    type="number"
                    value={u.cost}
                    onChange={(e) => updateUpgrade(i, { cost: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <select
                    value={u.unlockCondition.buildingId}
                    onChange={(e) => updateUnlockCondition(i, { buildingId: e.target.value })}
                  >
                    {content.buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id}
                      </option>
                    ))}
                  </select>
                  &nbsp;×
                  <input
                    type="number"
                    value={u.unlockCondition.count}
                    onChange={(e) => updateUnlockCondition(i, { count: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.01"
                    value={u.effect.value}
                    onChange={(e) => updateEffectValue(i, Number(e.target.value))}
                  />
                </td>
                <td>
                  <button className="icon-btn" onClick={() => deleteUpgrade(i)} title="Delete">
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={addUpgrade} disabled={content.buildings.length === 0}>
          + Add upgrade
        </button>
      </fieldset>
    </div>
  );
}

function validate(content: ContentDefinition): string[] {
  const warnings: string[] = [];
  const buildingIds = new Set(content.buildings.map((b) => b.id));

  const seenBuildingIds = new Set<string>();
  for (const b of content.buildings) {
    if (seenBuildingIds.has(b.id)) warnings.push(`Duplicate building id "${b.id}".`);
    seenBuildingIds.add(b.id);
  }

  const seenUpgradeIds = new Set<string>();
  for (const u of content.upgrades) {
    if (seenUpgradeIds.has(u.id)) warnings.push(`Duplicate upgrade id "${u.id}".`);
    seenUpgradeIds.add(u.id);

    if (!buildingIds.has(u.unlockCondition.buildingId)) {
      warnings.push(`Upgrade "${u.id}" unlock condition references unknown building "${u.unlockCondition.buildingId}".`);
    }
  }

  if (content.buildings.length === 0) {
    warnings.push("No buildings defined — the game and bot both need at least one.");
  }

  return warnings;
}
