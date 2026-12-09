import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceMarchClock,
  computeBiomePoliticalBase,
  resolveFloatingTextY,
} from './renderer';

test('advanceMarchClock integrates troopSpeedScale monotonically without phase jumps on oscillation', () => {
  let marchTime = 0;
  const dt = 0.016;
  for (let i = 0; i < 200; i++) {
    const oscillatingScale = i % 2 === 0 ? 1.36 : 0.9;
    const next = advanceMarchClock(marchTime, dt, oscillatingScale);
    const delta = next - marchTime;
    assert.ok(delta > 0, `March clock must advance strictly monotonically, delta=${delta}`);
    assert.ok(
      delta <= dt * 1.6 + 1e-9,
      `March clock delta must stay bounded by dt * scale, got ${delta}`
    );
    marchTime = next;
  }
});

test('computeBiomePoliticalBase preserves biome differentiation under same faction ownership', () => {
  const forestRed = computeBiomePoliticalBase('forest', 0, 'continent');
  const fertileRed = computeBiomePoliticalBase('fertile', 0, 'continent');
  const mountainRed = computeBiomePoliticalBase('mountain', 0, 'continent');

  // Fertile must be warmer/brighter than dense forest even when both belong to Red
  assert.ok(fertileRed[0] > forestRed[0] + 15);
  assert.ok(fertileRed[1] > forestRed[1] + 15);
  // Mountain must retain cooler stone blue-grey value compared to fertile plains
  assert.ok(mountainRed[2] > fertileRed[2] + 15);

  // Middle East preset shifts plains warmer than standard continent
  const plainContinent = computeBiomePoliticalBase('plain', -1, 'continent');
  const plainMiddleEast = computeBiomePoliticalBase('plain', -1, 'middle_east');
  assert.ok(plainMiddleEast[0] > plainContinent[0] + 25);
});

test('resolveFloatingTextY staggers nearby simultaneous texts vertically to avoid overlap', () => {
  const active = [
    { active: true, x: 300, y: 200 },
    { active: true, x: 310, y: 184 },
    { active: false, x: 300, y: 168 },
  ];
  const resolved = resolveFloatingTextY(305, 200, active);
  assert.equal(resolved, 168);

  // Distant floating texts should not push unrelated locations
  const farResolved = resolveFloatingTextY(700, 200, active);
  assert.equal(farResolved, 200);
});
