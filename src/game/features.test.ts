import assert from 'node:assert/strict';
import test from 'node:test';
import { appendBattleLog, buildBattleLogEntries, formatBattleTime } from './battleLog';
import { BUILDINGS, ECONOMY } from './constants';
import {
  buildHudSnapshot,
  buildStructure,
  canBuildStructure,
  canDispatchTo,
  clearSupplyRoute,
  computeBattleIntensity,
  computePlayerVision,
  createInitialMatch,
  dispatchTroops,
  getBuildingLevel,
  getNextBuildingCost,
  getTerritoryRates,
  previewAttackOutcome,
  recordTimelapseSnapshot,
  setSupplyRoute,
  stepSimulation,
} from './simulation';
import type { MapPreset, SimEvent } from './types';

test('Auto-Supply validates adjacency & ownership, prevents ping-pong loops, and toggles cleanly', () => {
  const sim = createInitialMatch(24681, 'normal');
  const home = sim.territories.find((t) => t.owner === 0)!;
  const neighborId = home.neighbors[0];
  const neighbor = sim.territories[neighborId];

  // Cannot link to enemy/neutral neighbor
  neighbor.owner = 1;
  const failRes = setSupplyRoute(sim, home.id, neighbor.id, 0);
  assert.equal(failRes.ok, false);
  assert.equal(failRes.reason, 'target_not_friendly');

  // Make neighbor friendly and establish supply line
  neighbor.owner = 0;
  const events: SimEvent[] = [];
  const okRes = setSupplyRoute(sim, home.id, neighbor.id, 0, events);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.action, 'set');
  assert.equal(home.supplyTargetId, neighbor.id);
  assert.equal(events.some((e) => e.type === 'supply_set' && e.targetId === neighbor.id), true);

  // Reversing the link clears the opposite direction so troops never ping-pong forever
  const reverseRes = setSupplyRoute(sim, neighbor.id, home.id, 0);
  assert.equal(reverseRes.ok, true);
  assert.equal(neighbor.supplyTargetId, home.id);
  assert.equal(home.supplyTargetId, null);

  // Calling setSupplyRoute again on the same pair cancels it
  const toggleOff = setSupplyRoute(sim, neighbor.id, home.id, 0);
  assert.equal(toggleOff.ok, true);
  assert.equal(toggleOff.action, 'cleared');
  assert.equal(neighbor.supplyTargetId, null);

  // Explicit clearSupplyRoute works
  setSupplyRoute(sim, home.id, neighbor.id, 0);
  const clearEvents: SimEvent[] = [];
  assert.equal(clearSupplyRoute(sim, home.id, 0, clearEvents), true);
  assert.equal(home.supplyTargetId, null);
  assert.equal(clearEvents.some((e) => e.type === 'supply_clear'), true);
});

test('Auto-Supply periodically dispatches troops and auto-clears if target falls', () => {
  const sim = createInitialMatch(24681, 'normal');
  const home = sim.territories.find((t) => t.owner === 0)!;
  const target = sim.territories[home.neighbors[0]];
  target.owner = 0;
  home.military = 40;
  target.military = 10;

  setSupplyRoute(sim, home.id, target.id, 0);
  const initialTroops = sim.troops.length;

  // Advance simulation ~1.5s (first caravan fires quickly after ~0.7s)
  for (let i = 0; i < 30; i++) {
    stepSimulation(sim, 0.05, false, 1.0);
  }

  const supplyCaravanSent =
    sim.troops.length > initialTroops ||
    sim.territories[target.id].military > 12;
  assert.equal(supplyCaravanSent, true, 'Auto-supply should dispatch reinforcements automatically');

  // If destination falls to enemy, the supply route must automatically sever on next tick
  target.owner = 2;
  stepSimulation(sim, ECONOMY.AUTO_SUPPLY_INTERVAL, false, 1.0);
  assert.equal(home.supplyTargetId, null);
});

test('Timelapse records immutable initial and capture snapshots cleanly', () => {
  const sim = createInitialMatch(13579, 'normal');
  assert.equal(sim.timelapse.length, 1);
  assert.equal(sim.timelapse[0].owners.length, sim.territories.length);

  const firstOwnerCopy = [...sim.timelapse[0].owners];
  // Calling without ownership change does not duplicate frame
  recordTimelapseSnapshot(sim, false);
  assert.equal(sim.timelapse.length, 1);

  // Changing an owner appends a new immutable snapshot
  const victim = sim.territories.find((t) => t.owner !== 0)!;
  victim.owner = 0;
  sim.stats.elapsedSeconds = 12;
  recordTimelapseSnapshot(sim, false);

  assert.equal(sim.timelapse.length, 2);
  assert.deepEqual(sim.timelapse[0].owners, firstOwnerCopy, 'Previous snapshot must remain immutable');
  assert.equal(sim.timelapse[1].owners[victim.id], 0);
});

test('computeBattleIntensity scales from calm (0) to skirmish (1) to intense (2)', () => {
  const sim = createInitialMatch(24681, 'normal');
  assert.equal(computeBattleIntensity(sim), 0);

  // Active Blitz immediately elevates music intensity to 2
  sim.powers.blitzTimer = 5;
  assert.equal(computeBattleIntensity(sim), 2);
  sim.powers.blitzTimer = 0;

  // Multiple active marching squads elevate intensity to 1
  const home = sim.territories.find((t) => t.owner === 0)!;
  const enemy = sim.territories[home.neighbors[0]];
  enemy.owner = 1;
  home.military = 60;
  enemy.military = 60;
  dispatchTroops(sim, home.id, enemy.id, 0.25, 0);
  dispatchTroops(sim, home.id, enemy.id, 0.25, 0);
  assert.equal(computeBattleIntensity(sim), 1);

  // Incoming enemy attack toward player castle escalates to 2
  dispatchTroops(sim, enemy.id, home.id, 0.5, 1);
  assert.equal(computeBattleIntensity(sim), 2);
});

test('Battle Log formats key Persian events and enforces newest-first cap', () => {
  assert.equal(formatBattleTime(0), '00:00');
  assert.equal(formatBattleTime(125), '02:05');

  const idRef = { current: 1 };
  const events: SimEvent[] = [
    {
      type: 'capture',
      x: 100,
      y: 100,
      owner: 0,
      previousOwner: 1,
      capturedByPlayer: true,
      territoryName: 'دژ عقاب',
    },
    {
      type: 'capture',
      x: 120,
      y: 120,
      owner: 2,
      previousOwner: 0,
      capturedByPlayer: false,
      territoryName: 'قلعه مرزی',
    },
    {
      type: 'build',
      x: 100,
      y: 100,
      owner: 0,
      building: 'mine',
      territoryName: 'دژ عقاب',
    },
    {
      type: 'supply_set',
      x: 100,
      y: 100,
      owner: 0,
      territoryName: 'دژ عقاب',
      targetName: 'قلعه مرزی',
    },
  ];

  const entries = buildBattleLogEntries(events, 65, idRef);
  assert.equal(entries.length, 4);
  assert.equal(entries[0].timeText, '01:05');
  assert.ok(entries[0].text.includes('دژ عقاب'));
  assert.equal(entries[0].tone, 'capture_player');
  assert.equal(entries[1].tone, 'alert');
  assert.ok(entries[1].text.includes('سقوط کرد'));
  assert.equal(entries[2].tone, 'build');
  assert.equal(entries[3].tone, 'supply');

  // appendBattleLog puts newest first and respects maxEntries
  const log = appendBattleLog([], entries, 3);
  assert.equal(log.length, 3);
  assert.equal(log[0].tone, 'supply');
});

test('All 4 Map Presets generate 16 connected territories, 6 capitals, coastal ports, and Archipelago bridges', () => {
  const presets: MapPreset[] = ['continent', 'archipelago', 'strait', 'middle_east'];

  for (const preset of presets) {
    const sim = createInitialMatch(24681, 'normal', preset);
    assert.equal(sim.preset, preset);
    assert.equal(sim.territories.length, 16, `${preset} must generate 16 territories`);

    // Verify all 6 factions (0..5) start with a capital
    for (let f = 0; f < 6; f++) {
      const cap = sim.territories.find((t) => t.owner === f);
      assert.ok(cap, `${preset} missing capital for faction ${f}`);
    }

    // Verify graph connectivity across all 16 territories via BFS
    const visited = new Set<number>([0]);
    const queue = [0];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const n of sim.territories[curr].neighbors) {
        if (!visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }
    assert.equal(visited.size, 16, `${preset} territory graph must be fully connected`);

    // Verify coastal territories exist with valid coastPoint coordinates
    const coastal = sim.territories.filter((t) => t.isCoastal);
    assert.ok(coastal.length >= 6, `${preset} should have at least 6 coastal territories`);
    for (const c of coastal) {
      assert.ok(c.coastPoint !== null, `${preset} coastal territory ${c.id} missing coastPoint`);
    }

    // Archipelago must have strategic wooden sea bridges connecting separate islands
    if (preset === 'archipelago') {
      const totalBridgeLinks = sim.territories.reduce(
        (acc, t) => acc + t.bridgeNeighbors.length,
        0
      );
      assert.ok(totalBridgeLinks >= 6, 'Archipelago must connect islands with wooden bridges');
    }
  }
});

test('Port requires coastal castle, boosts manpower growth & capacity across Lv.1 -> Lv.3, and naval raids are disabled', () => {
  const sim = createInitialMatch(24681, 'normal', 'archipelago');
  const coastalOrigin = sim.territories.find((t) => t.isCoastal)!;
  coastalOrigin.owner = 0;
  coastalOrigin.military = 200;

  // Find a non-adjacent coastal target across the sea
  const navalTarget = sim.territories.find(
    (t) =>
      t.id !== coastalOrigin.id &&
      t.isCoastal &&
      !coastalOrigin.neighbors.includes(t.id)
  )!;
  assert.ok(navalTarget, 'Expected a non-adjacent coastal target on archipelago map');
  navalTarget.owner = 2;
  navalTarget.military = 10;

  // Inland castle (simulate by setting isCoastal = false) cannot build Port
  const inlandTest = sim.territories.find((t) => t.id !== coastalOrigin.id && t.id !== navalTarget.id)!;
  inlandTest.owner = 0;
  inlandTest.military = 80;
  inlandTest.isCoastal = false;
  assert.equal(canBuildStructure(inlandTest, 'port'), false);

  // Coastal castle CAN build Port and upgrades boost manpower growth & max capacity monotonically
  const r0 = getTerritoryRates(coastalOrigin);
  assert.equal(canBuildStructure(coastalOrigin, 'port'), true);
  const buildEvents: SimEvent[] = [];
  assert.equal(buildStructure(sim, coastalOrigin.id, 'port', 0, buildEvents), true);
  assert.equal(coastalOrigin.hasPort, true);
  assert.equal(buildEvents.some((e) => e.type === 'build' && e.building === 'port'), true);
  const r1 = getTerritoryRates(coastalOrigin);
  assert.ok(r1.manpowerRate > r0.manpowerRate && r1.maxManpower > r0.maxManpower);

  assert.equal(buildStructure(sim, coastalOrigin.id, 'port', 0, buildEvents), true);
  const r2 = getTerritoryRates(coastalOrigin);
  assert.ok(r2.manpowerRate > r1.manpowerRate && r2.maxManpower > r1.maxManpower);

  assert.equal(buildStructure(sim, coastalOrigin.id, 'port', 0, buildEvents), true);
  const r3 = getTerritoryRates(coastalOrigin);
  assert.ok(r3.manpowerRate > r2.manpowerRate && r3.maxManpower > r2.maxManpower);

  // Cross-sea Naval Raids are disabled even with a Port
  const check = canDispatchTo(sim, coastalOrigin.id, navalTarget.id);
  assert.equal(check.allowed, false);
  assert.equal(check.reason, 'not_neighbor');
  const res = dispatchTroops(sim, coastalOrigin.id, navalTarget.id, 0.75, 0);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'not_neighbor');
});

test('Upgraded cartographic map generates rivers, surf, ocean life on water, and rich landmarks across all presets', () => {
  const presets: MapPreset[] = ['continent', 'archipelago', 'strait', 'middle_east'];

  for (const preset of presets) {
    const sim = createInitialMatch(55123, 'normal', preset);
    const { map } = sim;

    // Coastal surf anchors should outline the shoreline cleanly
    assert.ok(map.coastSurf.length >= 25, `${preset} should generate animated coastSurf points`);

    // Ocean features (reefs, sea stacks, dhows, sea life) must sit strictly on open water
    assert.ok(map.oceanFeatures.length >= 6, `${preset} should populate oceanFeatures`);
    for (const feat of map.oceanFeatures) {
      const gx = Math.floor(feat.x / map.step);
      const gy = Math.floor(feat.y / map.step);
      assert.equal(
        map.cells[gy * map.cols + gx],
        -1,
        `${preset} ocean feature ${feat.kind} must spawn strictly on open ocean`
      );
    }

    // Rivers on continent/strait/middle_east should carve valid land cells with sparkles
    let riverCells = 0;
    for (let i = 0; i < map.riverMask.length; i++) {
      if (map.riverMask[i] > 0) {
        assert.ok(map.cells[i] >= 0, `${preset} river cell must stay on land`);
        riverCells++;
      }
    }
    if (preset !== 'archipelago') {
      assert.ok(riverCells >= 20, `${preset} should carve procedural river channels`);
      assert.ok(map.riverSparkles.length >= 3, `${preset} should generate river sparkle points`);
    }

    // Rich landmarks (windmills, ruins, villages, cypress, palms, oases) should appear and stay off rivers
    const kinds = new Set(map.props.map((p) => p.kind));
    assert.ok(kinds.size >= 4, `${preset} should scatter diverse biome landmarks`);
    if (preset === 'middle_east') {
      assert.ok(kinds.has('palm'), 'middle_east preset should feature palm trees');
    } else {
      assert.ok(
        kinds.has('windmill') || kinds.has('ruin') || kinds.has('village'),
        `${preset} should include signature hero landmarks`
      );
    }
    for (const prop of map.props) {
      const gx = Math.floor(prop.x / map.step);
      const gy = Math.floor(prop.y / map.step);
      assert.equal(map.riverMask[gy * map.cols + gx], 0, 'Landmarks must not overlap river channels');
    }
  }
});

test('All 5 buildings upgrade cleanly across Lv.1 -> Lv.2 -> Lv.3 with scaling stats, Battle Log entries, and conquest reset', () => {
  const sim = createInitialMatch(24681, 'normal', 'archipelago');
  const home = sim.territories.find((t) => t.isCoastal)!;
  home.owner = 0;
  home.military = 1000;

  const neighbor = sim.territories[home.neighbors[0]];
  neighbor.owner = 1;
  neighbor.military = 100;
  neighbor.biome = 'plain';

  // 1. Mine Lv.0 -> Lv.1 -> Lv.2 -> Lv.3 increases maxManpower & manpowerRate monotonically
  const r0 = getTerritoryRates(home);
  assert.equal(getBuildingLevel(home, 'mine'), 0);
  assert.equal(getNextBuildingCost(home, 'mine'), BUILDINGS.mine.levelCosts[0]);

  const events: SimEvent[] = [];
  assert.equal(buildStructure(sim, home.id, 'mine', 0, events), true);
  const r1 = getTerritoryRates(home);
  assert.equal(getBuildingLevel(home, 'mine'), 1);
  assert.ok(r1.maxManpower > r0.maxManpower && r1.manpowerRate > r0.manpowerRate);

  assert.equal(buildStructure(sim, home.id, 'mine', 0, events), true);
  const r2 = getTerritoryRates(home);
  assert.equal(getBuildingLevel(home, 'mine'), 2);
  assert.ok(r2.maxManpower > r1.maxManpower && r2.manpowerRate > r1.manpowerRate);

  assert.equal(buildStructure(sim, home.id, 'mine', 0, events), true);
  const r3 = getTerritoryRates(home);
  assert.equal(getBuildingLevel(home, 'mine'), 3);
  assert.equal(r3.maxManpower, ECONOMY.MINE_MAX_MANPOWER_LEVELS[3]);
  assert.ok(r3.manpowerRate > r2.manpowerRate);

  // Max level cap prevents Lv.4
  assert.equal(getNextBuildingCost(home, 'mine'), null);
  assert.equal(canBuildStructure(home, 'mine'), false);
  assert.equal(buildStructure(sim, home.id, 'mine', 0, events), false);

  // Battle Log formats Lv.2 & Lv.3 tier names
  const log = buildBattleLogEntries(events, 45, { current: 1 });
  assert.equal(log.length, 3);
  assert.ok(log[1].text.includes('سطح ۲'));
  assert.ok(log[2].text.includes('حداکثر سطح ۳'));

  // 2. Barracks Lv.1 -> Lv.3 increases net military conversion rate monotonically
  const b0 = getTerritoryRates(home).netMilitaryPerSec;
  buildStructure(sim, home.id, 'barracks', 0);
  const b1 = getTerritoryRates(home).netMilitaryPerSec;
  buildStructure(sim, home.id, 'barracks', 0);
  const b2 = getTerritoryRates(home).netMilitaryPerSec;
  buildStructure(sim, home.id, 'barracks', 0);
  const b3 = getTerritoryRates(home).netMilitaryPerSec;
  assert.ok(b0 < b1 && b1 < b2 && b2 < b3);

  // 3. Forge Lv.1 -> Lv.3 increases attackMultiplier monotonically
  const p0 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!;
  buildStructure(sim, home.id, 'forge', 0);
  const p1 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!;
  buildStructure(sim, home.id, 'forge', 0);
  const p2 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!;
  buildStructure(sim, home.id, 'forge', 0);
  const p3 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!;
  assert.ok(
    p0.effectiveAttack / p0.sendAmount < p1.effectiveAttack / p1.sendAmount &&
      p1.effectiveAttack / p1.sendAmount < p2.effectiveAttack / p2.sendAmount &&
      p2.effectiveAttack / p2.sendAmount < p3.effectiveAttack / p3.sendAmount
  );

  // 4. Tower Lv.1 -> Lv.3 increases defense bonus percentage monotonically
  neighbor.military = 300;
  buildStructure(sim, neighbor.id, 'tower', 1);
  const d1 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!.defenseBonusPct;
  buildStructure(sim, neighbor.id, 'tower', 1);
  const d2 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!.defenseBonusPct;
  buildStructure(sim, neighbor.id, 'tower', 1);
  const d3 = previewAttackOutcome(sim, home.id, neighbor.id, 0.5)!.defenseBonusPct;
  assert.ok(d1 < d2 && d2 < d3 && d3 >= 60);

  // 5. Port Lv.1 -> Lv.3 boosts manpower growth rate and max capacity monotonically
  const mpRate0 = getTerritoryRates(home).manpowerRate;
  const mpMax0 = getTerritoryRates(home).maxManpower;
  buildStructure(sim, home.id, 'port', 0);
  const mpRate1 = getTerritoryRates(home).manpowerRate;
  const mpMax1 = getTerritoryRates(home).maxManpower;
  buildStructure(sim, home.id, 'port', 0);
  const mpRate2 = getTerritoryRates(home).manpowerRate;
  const mpMax2 = getTerritoryRates(home).maxManpower;
  buildStructure(sim, home.id, 'port', 0);
  const mpRate3 = getTerritoryRates(home).manpowerRate;
  const mpMax3 = getTerritoryRates(home).maxManpower;
  assert.ok(mpRate0 < mpRate1 && mpRate1 < mpRate2 && mpRate2 < mpRate3);
  assert.ok(mpMax0 < mpMax1 && mpMax1 < mpMax2 && mpMax2 < mpMax3);

  // 6. Enemy conquest resets ALL buildingLevels back to 0
  sim.troops = [];
  home.military = 1;
  neighbor.military = 400;
  dispatchTroops(sim, neighbor.id, home.id, 0.75, 1);
  for (let i = 0; i < 200; i++) {
    stepSimulation(sim, 0.05, false, 1.0);
    if (sim.territories[home.id].owner === 1) break;
  }
  assert.equal(sim.territories[home.id].owner, 1);
  assert.equal(getBuildingLevel(home, 'barracks'), 0);
  assert.equal(getBuildingLevel(home, 'mine'), 0);
  assert.equal(getBuildingLevel(home, 'forge'), 0);
  assert.equal(getBuildingLevel(home, 'port'), 0);
  assert.equal(home.hasBarracks, false);
  assert.equal(home.hasMine, false);
  assert.equal(home.hasForge, false);
  assert.equal(home.hasPort, false);
});

test('Ambient ship sea lanes have explicit waypoints and stay strictly in deep dark-blue water', () => {
  const presets: MapPreset[] = ['continent', 'archipelago', 'strait', 'middle_east'];
  for (const preset of presets) {
    const sim = createInitialMatch(24681, 'normal', preset);
    const { map } = sim;
    const ships = map.oceanFeatures.filter((f) => f.kind === 'ship_ambient');
    assert.ok(ships.length >= 1, `${preset} must generate at least one ambient ship`);
    for (const ship of ships) {
      assert.ok(
        Array.isArray(ship.route) && ship.route.length >= 2,
        `${preset} ship must have an explicit multi-point shipping route`
      );
      const route = ship.route!;
      for (let i = 0; i < route.length - 1; i++) {
        const a = route[i];
        const b = route[i + 1];
        const samples = 12;
        for (let s = 0; s <= samples; s++) {
          const u = s / samples;
          const x = a.x + (b.x - a.x) * u;
          const y = a.y + (b.y - a.y) * u;
          const gx = Math.floor(x / map.step);
          const gy = Math.floor(y / map.step);
          assert.ok(gx >= 0 && gx < map.cols && gy >= 0 && gy < map.rows, 'Route sample inside map bounds');
          const idx = gy * map.cols + gx;
          assert.equal(map.cells[idx], -1, `${preset} ship route crossed land at (${x.toFixed(1)}, ${y.toFixed(1)})`);
          assert.ok(
            map.elevation[idx] <= 72,
            `${preset} ship route entered shallow coastal water (elev=${map.elevation[idx]})`
          );
        }
      }
    }
  }
});

test('Mid-Road Skirmish engages opposing land troops proportionally by army size and resumes survivors', () => {
  const sim = createInitialMatch(99123, 'normal', 'continent');
  const home = sim.territories.find((t) => t.owner === 0)!;
  const enemyId = home.neighbors.find((nId) => !home.bridgeNeighbors.includes(nId)) ?? home.neighbors[0];
  const enemy = sim.territories[enemyId];
  enemy.owner = 1;
  home.military = 100;
  enemy.military = 60;
  sim.troops = [];
  sim.skirmishes = [];
  sim.aiTimer = -999;

  // Dispatch opposing armies: 50 Red vs 30 Blue
  dispatchTroops(sim, home.id, enemy.id, 0.5, 0);
  dispatchTroops(sim, enemy.id, home.id, 0.5, 1);
  assert.equal(sim.troops.length, 2);

  let skirmishStarted = false;
  let sawCasualty = false;
  let skirmishEnded = false;
  let skirmishDuration = 0;

  for (let i = 0; i < 200; i++) {
    const events = stepSimulation(sim, 0.05, false, 1.0);
    if (events.some((e) => e.type === 'skirmish_start')) skirmishStarted = true;
    if (events.some((e) => e.type === 'skirmish_casualty')) sawCasualty = true;
    if (sim.skirmishes.length > 0) {
      skirmishDuration += 0.05;
      assert.equal(computeBattleIntensity(sim), 2, 'Active player skirmish must keep battle intensity at 2');
    }
    if (events.some((e) => e.type === 'skirmish_end')) {
      skirmishEnded = true;
      break;
    }
  }

  assert.equal(skirmishStarted, true, 'Opposing armies must enter a mid-road skirmish');
  assert.equal(sawCasualty, true, 'Mid-road skirmish must emit gradual casualty events');
  assert.equal(skirmishEnded, true, 'Mid-road skirmish must resolve cleanly');
  assert.ok(skirmishDuration >= 2.0 && skirmishDuration <= 6.0, `Expected proportional 2-6s duration for 50v30, got ${skirmishDuration.toFixed(2)}s`);
  assert.equal(sim.troops.length, 1, 'Victorious survivors must resume marching toward target');
  assert.equal(sim.troops[0].owner, 0, 'Larger Red force should win the skirmish');
  assert.ok(sim.troops[0].count >= 15 && sim.troops[0].count <= 25, `Expected ~20 survivors, got ${sim.troops[0].count}`);
});

test('Mid-Road Skirmish absorbs reinforcements and protects last-army player from premature defeat', () => {
  const sim = createInitialMatch(54321, 'normal', 'continent');
  const home = sim.territories.find((t) => t.owner === 0)!;
  const enemy = sim.territories[home.neighbors[0]];
  // Make player own only home, then clear ownership after dispatch to test in-flight skirmish survival
  for (const t of sim.territories) {
    if (t.owner === 0 && t.id !== home.id) t.owner = 2;
  }
  enemy.owner = 1;
  home.military = 80;
  enemy.military = 100;
  sim.troops = [];
  sim.skirmishes = [];
  sim.aiTimer = -999;

  dispatchTroops(sim, home.id, enemy.id, 0.25, 0); // 20 Red
  dispatchTroops(sim, enemy.id, home.id, 0.5, 1);  // 50 Blue

  for (let i = 0; i < 60 && sim.skirmishes.length === 0; i++) {
    stepSimulation(sim, 0.05, false, 1.0);
  }
  assert.equal(sim.skirmishes.length, 1);

  // Send 40 Red reinforcements mid-battle while skirmish is active
  home.military = 80;
  dispatchTroops(sim, home.id, enemy.id, 0.5, 0);
  // Even if player loses home castle temporarily, active skirmish prevents premature defeat
  home.owner = 2;
  assert.equal(sim.outcome, 'none');

  for (let i = 0; i < 120 && sim.troops.length > 0; i++) {
    stepSimulation(sim, 0.05, false, 1.0);
  }
  assert.equal(sim.skirmishes.length, 1);
  const redSide =
    sim.skirmishes[0].sideA.owner === 0 ? sim.skirmishes[0].sideA : sim.skirmishes[0].sideB;
  assert.ok(redSide.initialCount >= 55, `Expected reinforcement merge into initialCount >= 55, got ${redSide.initialCount}`);
});

test('Partial Fog of War reveals owned + hop-1 neighbors, expands to hop-2 with Tower Lv.1-2, and grants global vision at Tower Lv.3', () => {
  const sim = createInitialMatch(24681, 'normal', 'continent', 'classic');
  const home = sim.territories.find((t) => t.owner === 0)!;

  // Ensure player only owns `home` initially
  for (const t of sim.territories) {
    if (t.owner === 0 && t.id !== home.id) t.owner = 2;
  }

  // Compute BFS distance from `home`
  const dist = new Map<number, number>([[home.id, 0]]);
  const queue = [home.id];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(cur)!;
    for (const nId of sim.territories[cur].neighbors) {
      if (!dist.has(nId)) {
        dist.set(nId, d + 1);
        queue.push(nId);
      }
    }
  }

  // Base vision: hop 0 and hop 1 visible, hop >= 2 shrouded
  const baseVision = computePlayerVision(sim);
  for (const t of sim.territories) {
    const d = dist.get(t.id) ?? 99;
    assert.equal(baseVision.has(t.id), d <= 1, `Base vision mismatch at territory ${t.id} (dist=${d})`);
  }

  const farEnemy = sim.territories.find((t) => (dist.get(t.id) ?? 0) >= 3 && t.owner !== 0)!;
  const hop2Enemy = sim.territories.find((t) => dist.get(t.id) === 2)!;
  const hop3Enemy = sim.territories.find((t) => (dist.get(t.id) ?? 0) === 3);
  const hop4Enemy = sim.territories.find((t) => (dist.get(t.id) ?? 0) >= 4);
  farEnemy.military = 99;
  farEnemy.hasForge = true;
  farEnemy.buildingLevels.forge = 2;

  // HUD snapshot must mask shrouded territory & enemy faction totalMilitary
  const shroudedHud = buildHudSnapshot(sim, 'playing', 0.5, farEnemy.id);
  assert.equal(shroudedHud.globalVision, false);
  assert.equal(shroudedHud.selectedTerritory?.isScouted, false);
  assert.equal(shroudedHud.selectedTerritory?.military, 0);
  assert.equal(shroudedHud.selectedTerritory?.hasForge, false);
  assert.equal(shroudedHud.selectedTerritory?.buildingLevels.forge, 0);
  for (const fp of shroudedHud.factionPowers) {
    if (fp.id === 0) {
      assert.notEqual(fp.totalMilitary, null);
    } else {
      assert.equal(fp.totalMilitary, null, 'Enemy totalMilitary must be masked in classic Fog of War');
    }
  }

  // Direct neighbor must be scouted
  const neighborHud = buildHudSnapshot(sim, 'playing', 0.5, home.neighbors[0]);
  assert.equal(neighborHud.selectedTerritory?.isScouted, true);

  // Build Tower Lv.1 on `home` -> hop 2 becomes visible, hop 3 stays shrouded
  home.military = 200;
  assert.equal(buildStructure(sim, home.id, 'tower', 0), true);
  const t1Vision = computePlayerVision(sim);
  assert.equal(t1Vision.has(hop2Enemy.id), true, 'Tower Lv.1 must reveal hop-2 territories');
  assert.equal(t1Vision.has(farEnemy.id), false, 'Tower Lv.1 must not reveal hop-3+ territories');

  // Upgrade Tower to Lv.2 -> expands vision to hop 3 while hop 4+ stays shrouded
  assert.equal(buildStructure(sim, home.id, 'tower', 0), true);
  const t2Vision = computePlayerVision(sim);
  assert.equal(t2Vision.has(hop2Enemy.id), true);
  if (hop3Enemy) {
    assert.equal(t2Vision.has(hop3Enemy.id), true, 'Tower Lv.2 must reveal hop-3 territories');
  }
  if (hop4Enemy) {
    assert.equal(t2Vision.has(hop4Enemy.id), false, 'Tower Lv.2 must not reveal hop-4+ territories');
  }

  // Upgrade Tower to Lv.3 -> global map vision & enemy totalMilitary revealed
  assert.equal(buildStructure(sim, home.id, 'tower', 0), true);
  const t3Vision = computePlayerVision(sim);
  assert.equal(t3Vision.size, sim.territories.length, 'Tower Lv.3 must grant global vision');
  const globalHud = buildHudSnapshot(sim, 'playing', 0.5, farEnemy.id);
  assert.equal(globalHud.globalVision, true);
  assert.equal(globalHud.selectedTerritory?.isScouted, true);
  assert.equal(globalHud.selectedTerritory?.military, 99);
  assert.equal(globalHud.selectedTerritory?.buildingLevels.forge, 2);
  for (const fp of globalHud.factionPowers) {
    assert.notEqual(fp.totalMilitary, null, 'Global vision should reveal faction totalMilitary');
  }

  // BattleLog must ignore hidden enemy builds and hidden AI captures under Fog of War
  const hiddenEvents: SimEvent[] = [
    {
      type: 'build',
      x: farEnemy.x,
      y: farEnemy.y,
      owner: 1,
      territoryId: farEnemy.id,
      territoryName: farEnemy.name,
      building: 'forge',
      buildingLevel: 1,
    },
    {
      type: 'capture',
      x: farEnemy.x,
      y: farEnemy.y,
      owner: 1,
      previousOwner: 2,
      territoryId: farEnemy.id,
      territoryName: farEnemy.name,
      capturedByPlayer: false,
    },
  ];
  const ref = { current: 1 };
  const hiddenLogs = buildBattleLogEntries(hiddenEvents, 10, ref, t1Vision);
  assert.equal(hiddenLogs.length, 0, 'Enemy build & AI capture outside Fog of War vision must not appear in BattleLog');
  const visibleLogs = buildBattleLogEntries(hiddenEvents, 10, ref, t3Vision);
  assert.equal(visibleLogs.length, 2, 'Enemy build & capture inside vision should appear in BattleLog');
});

test('King of the Hill spawns non-buildable Sacred Citadel, grants +20% empire growth, disables Fog of War, and runs 90s cumulative timer with decay', () => {
  const presets: MapPreset[] = ['continent', 'archipelago', 'strait', 'middle_east'];
  for (const preset of presets) {
    const koth = createInitialMatch(24681, 'normal', preset, 'king_of_the_hill');
    assert.notEqual(koth.sacredCitadelId, null, `Preset ${preset} must have a Sacred Citadel`);
    const sacred = koth.territories[koth.sacredCitadelId!];
    assert.equal(sacred.isSacredCitadel, true);
    assert.equal(sacred.owner, -1, 'Sacred Citadel must start neutral');
    assert.equal(sacred.military, ECONOMY.SACRED_CITADEL_INITIAL_MILITARY);
    assert.equal(computePlayerVision(koth).size, koth.territories.length, 'KOTH must have full map vision (no Fog of War)');
  }

  const sim = createInitialMatch(24681, 'normal', 'continent', 'king_of_the_hill');
  const sacred = sim.territories[sim.sacredCitadelId!]!;
  const home = sim.territories.find((t) => t.owner === 0)!;
  sim.aiTimer = -999;

  // Sacred Citadel cannot host buildings even when captured by player
  sacred.owner = 0;
  sacred.military = 100;
  assert.equal(canBuildStructure(sacred, 'barracks'), false);
  assert.equal(canBuildStructure(sacred, 'tower'), false);
  assert.equal(buildStructure(sim, sacred.id, 'barracks', 0), false);

  // Empire growth bonus (+20%) applies to player territories while holding Sacred Citadel
  const baselineSim = createInitialMatch(24681, 'normal', 'continent', 'king_of_the_hill');
  const baselineHome = baselineSim.territories.find((t) => t.owner === 0)!;
  const baselineSacred = baselineSim.territories[baselineSim.sacredCitadelId!]!;
  baselineSacred.owner = -1; // Nobody holds Sacred Citadel
  baselineSim.aiTimer = -999;

  const mpBeforeBonus = home.manpower;
  const mpBeforeBase = baselineHome.manpower;
  for (let i = 0; i < 20; i++) {
    stepSimulation(sim, 0.05, false, 1.0);
    stepSimulation(baselineSim, 0.05, false, 1.0);
  }
  const hudWithSacred = buildHudSnapshot(sim, 'playing', 0.5, home.id);
  const hudWithoutSacred = buildHudSnapshot(baselineSim, 'playing', 0.5, baselineHome.id);
  assert.ok(
    hudWithSacred.selectedTerritory!.manpowerRate > hudWithoutSacred.selectedTerritory!.manpowerRate * 1.15,
    'Holding Sacred Citadel must boost empire manpower growth rate by +20%'
  );
  assert.ok(
    home.manpower + home.military > baselineHome.manpower + baselineHome.military ||
      mpBeforeBonus === mpBeforeBase,
    'Holding Sacred Citadel should accelerate total empire troop generation'
  );

  // Timer accumulates for holder (~1s already accumulated above), decays gently when lost, and never goes < 0
  const heldAfter1s = sim.kingHoldTimes[0];
  assert.ok(heldAfter1s >= 0.9 && heldAfter1s <= 1.1, `Expected ~1.0s hold, got ${heldAfter1s}`);

  // Lose Sacred Citadel to Faction 1 and step 1.0s -> Faction 0 decays by 0.7s, Faction 1 gains 1.0s
  assert.equal(ECONOMY.KOTH_DECAY_PER_SEC, 0.7);
  sacred.owner = 1;
  for (let i = 0; i < 20; i++) {
    stepSimulation(sim, 0.05, false, 1.0);
  }
  assert.ok(
    Math.abs(sim.kingHoldTimes[0] - (heldAfter1s - ECONOMY.KOTH_DECAY_PER_SEC)) < 0.05,
    `Expected gradual decay of 0.7s/s, got ${sim.kingHoldTimes[0]}`
  );
  assert.ok(
    Math.abs(sim.kingHoldTimes[1] - 1.0) < 0.05,
    `Expected rival Faction 1 hold ~1.0s, got ${sim.kingHoldTimes[1]}`
  );

  // Reaching 90s triggers victory for player (and defeat if rival reaches 90s)
  sacred.owner = 0;
  sim.kingHoldTimes[0] = ECONOMY.KOTH_TARGET_SECONDS - 0.1;
  stepSimulation(sim, 0.05, false, 1.0);
  assert.equal(sim.outcome, 'none');
  const winEvents = stepSimulation(sim, 0.05, false, 1.0);
  assert.equal(sim.outcome, 'victory');
  assert.equal(sim.kothWinnerId, 0);
  assert.equal(winEvents.some((e) => e.type === 'victory'), true);

  // Test rival 90s -> defeat
  const loseSim = createInitialMatch(24681, 'normal', 'continent', 'king_of_the_hill');
  loseSim.territories[loseSim.sacredCitadelId!]!.owner = 2;
  loseSim.kingHoldTimes[2] = ECONOMY.KOTH_TARGET_SECONDS - 0.04;
  loseSim.aiTimer = -999;
  const loseEvents = stepSimulation(loseSim, 0.05, false, 1.0);
  assert.equal(loseSim.outcome, 'defeat');
  assert.equal(loseSim.kothWinnerId, 2);
  assert.equal(loseEvents.some((e) => e.type === 'defeat'), true);
});




