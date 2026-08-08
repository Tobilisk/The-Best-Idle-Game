import {
  buyBuilding,
  buyUpgrade,
  computeBuildingCost,
  computeTotalIncome,
  createInitialState,
  getUnlockedUpgrades,
  sampleContent,
  tick,
  type GameState,
} from "@idle/engine";

const content = sampleContent;
let state: GameState = createInitialState();

const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const app = document.getElementById("app")!;
app.innerHTML = `
  <div id="stats">
    <div>$<span id="cash">0</span></div>
    <div class="sub"><span id="income">0</span> $/sec</div>
  </div>
  <button id="click-target">Click for $${content.clickValue}</button>
  <section>
    <h2>Buildings</h2>
    <div id="buildings"></div>
  </section>
  <section>
    <h2>Upgrades</h2>
    <div id="upgrades"></div>
  </section>
`;

const cashEl = document.getElementById("cash")!;
const incomeEl = document.getElementById("income")!;
const buildingsEl = document.getElementById("buildings")!;
const upgradesEl = document.getElementById("upgrades")!;

document.getElementById("click-target")!.addEventListener("click", () => {
  state = tick(state, content, 0, 1); // 0 elapsed seconds, 1 click's worth of flat income
  render();
});

function render(): void {
  cashEl.textContent = fmt.format(state.cash);
  incomeEl.textContent = fmt.format(computeTotalIncome(state, content));

  buildingsEl.innerHTML = "";
  for (const building of content.buildings) {
    const owned = state.buildingsOwned[building.id] ?? 0;
    const cost = computeBuildingCost(state, content, building.id);
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <div>
        <div class="name">${building.name}</div>
        <div class="meta">owned ${owned} &middot; +${fmt.format(building.baseOutput)}/sec each</div>
      </div>
      <button ${state.cash < cost ? "disabled" : ""}>Buy — $${fmt.format(cost)}</button>
    `;
    row.querySelector("button")!.addEventListener("click", () => {
      const result = buyBuilding(state, content, building.id);
      if (result.ok) {
        state = result.state;
        render();
      }
    });
    buildingsEl.appendChild(row);
  }

  upgradesEl.innerHTML = "";
  for (const upgrade of getUnlockedUpgrades(state, content)) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <div>
        <div class="name">${upgrade.name}</div>
        <div class="meta">+${(upgrade.effect.value * 100).toFixed(0)}% global income</div>
      </div>
      <button ${state.cash < upgrade.cost ? "disabled" : ""}>Buy — $${fmt.format(upgrade.cost)}</button>
    `;
    row.querySelector("button")!.addEventListener("click", () => {
      const result = buyUpgrade(state, content, upgrade.id);
      if (result.ok) {
        state = result.state;
        render();
      }
    });
    upgradesEl.appendChild(row);
  }
}

const TICK_SECONDS = 0.1;
setInterval(() => {
  state = tick(state, content, TICK_SECONDS);
  render();
}, TICK_SECONDS * 1000);

render();
