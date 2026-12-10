import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceMarchClock,
  computeBiomePoliticalBase,
  resolveFloatingTextY,
  resolveSeamlessBorderColor,
} from './renderer';
import { BUILDING_SPRITE_GRIDS, MAP_PROP_SPRITE_GRIDS } from './pixelSprites';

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

test('all 5 buildings across Lv.1-Lv.3 have rectangular 2.5D grids with NW/SE shading and escalating scale', () => {
  const entries = Object.entries(BUILDING_SPRITE_GRIDS) as Array<
    [keyof typeof BUILDING_SPRITE_GRIDS, readonly (readonly string[])[]]
  >;
  assert.equal(entries.length, 5);

  for (const [kind, levels] of entries) {
    assert.equal(levels.length, 3, `${kind} must have 3 levels`);
    let prevArea = 0;
    for (let i = 0; i < levels.length; i++) {
      const grid = levels[i];
      const w = grid[0].length;
      const h = grid.length;
      for (let r = 0; r < h; r++) {
        assert.equal(
          grid[r].length,
          w,
          `${kind} Lv.${i + 1} row ${r} width (${grid[r].length}) must equal ${w}`
        );
      }
      const joined = grid.join('');
      assert.ok(joined.includes('o'), `${kind} Lv.${i + 1} must use warm castle outline 'o'`);
      assert.ok(
        joined.includes('I') || joined.includes('L') || joined.includes('B'),
        `${kind} Lv.${i + 1} must have NW sunlit surface`
      );
      assert.ok(
        joined.includes('C') || joined.includes('D') || joined.includes('b'),
        `${kind} Lv.${i + 1} must have SE shaded return surface`
      );
      if (kind === 'port') {
        assert.ok(
          joined.includes('Q') && joined.includes('T'),
          `port Lv.${i + 1} must have coastal surf foam base`
        );
      } else {
        assert.ok(
          joined.includes('f'),
          `${kind} Lv.${i + 1} must have grounded hillside earth skirt 'f'`
        );
      }
      const area = w * h;
      assert.ok(
        area > prevArea,
        `${kind} Lv.${i + 1} (${w}x${h}) should scale up over previous tier`
      );
      prevArea = area;
    }
  }
});

test('all 19 map prop sprites have strictly rectangular 2.5D grids with NW sunlit and SE shaded palettes', () => {
  const entries = Object.entries(MAP_PROP_SPRITE_GRIDS) as Array<
    [keyof typeof MAP_PROP_SPRITE_GRIDS, readonly string[]]
  >;
  assert.equal(entries.length, 19);

  for (const [name, grid] of entries) {
    assert.ok(grid.length >= 10, `${name} must have meaningful vertical height`);
    const w = grid[0].length;
    assert.ok(w >= 9, `${name} must have meaningful horizontal width`);
    for (let r = 0; r < grid.length; r++) {
      assert.equal(
        grid[r].length,
        w,
        `${name} row ${r} width (${grid[r].length}) must equal ${w}`
      );
    }

    const joined = grid.join('');
    // Mountains must have sunlit snow/granite ridge + shaded SE cliff + mossy foothills
    if (name.startsWith('mountain')) {
      assert.ok(joined.includes('W') && joined.includes('T'), `${name} must have sunlit snow peak`);
      assert.ok(joined.includes('S') && joined.includes('C') && joined.includes('D'), `${name} must have cool SE cliff shade`);
      assert.ok(joined.includes('f') || joined.includes('m'), `${name} must have grounded foothill base`);
    }
    // Trees must have sunlit crown highlight, mid foliage, shaded SE side, and bark trunk
    if (['pine', 'pineCluster', 'oak', 'cypress', 'palm'].includes(name)) {
      assert.ok(joined.includes('H') && joined.includes('L'), `${name} must have NW sunlit foliage`);
      assert.ok(joined.includes('D') && joined.includes('U'), `${name} must have SE shaded foliage`);
      assert.ok(joined.includes('B') || joined.includes('b'), `${name} must have 2.5D trunk`);
    }
    // Farms must have raised timber perimeter + sunlit and shaded furrows
    if (name.startsWith('farm')) {
      assert.ok(joined.includes('o') && joined.includes('B') && joined.includes('b'), `${name} must have raised timber border`);
      assert.ok(joined.includes('H') && (joined.includes('G') || joined.includes('D')), `${name} must have sunlit & shaded crop furrows`);
    }
    // Ocean props must include coastal surf/wake foam tokens
    if (name === 'seaRock' || name === 'merchantDhow') {
      assert.ok(joined.includes('Q') && joined.includes('T'), `${name} must have translucent water foam/wake`);
    }
  }
});

test('resolveSeamlessBorderColor eliminates harsh black outlines and keeps neutral territories continuous', () => {
  const grass: [number, number, number] = [148, 178, 96];

  // Neutral-to-owned edge must never turn black or dark gray; stays bright & continuous
  const neutralFacingRed = resolveSeamlessBorderColor(grass, -1, 'neutral_to_owned', 1, 2, 0);
  assert.ok(neutralFacingRed[0] >= 135 && neutralFacingRed[1] >= 165, 'neutral side stays natural');

  // Neutral-to-neutral internal seam is a whisper-soft highlight on dashPhase 0 and untouched otherwise
  const neutralSeamOff = resolveSeamlessBorderColor(grass, -1, 'internal', 1, 1, 3);
  assert.deepEqual(neutralSeamOff, grass);
  const neutralSeamOn = resolveSeamlessBorderColor(grass, -1, 'internal', 1, 1, 0);
  assert.ok(
    Math.abs(neutralSeamOn[0] - grass[0]) <= 12 && neutralSeamOn[0] > 120,
    'neutral internal seam must be whisper-soft, never dark'
  );

  // Owned-to-neutral border uses painterly faction tint (no black rgb(22,18,18) cut) and fades across dist 1 -> 2 -> 3
  const ownedDist1 = resolveSeamlessBorderColor(grass, 0, 'owned_to_neutral', 1, 3, 0);
  const ownedDist2 = resolveSeamlessBorderColor(grass, 0, 'owned_to_neutral', 2, 3, 0);
  const ownedDist3 = resolveSeamlessBorderColor(grass, 0, 'owned_to_neutral', 3, 3, 0);
  assert.ok(ownedDist1[0] + ownedDist1[1] + ownedDist1[2] > 220, 'owned-to-neutral border must never be black');
  assert.ok(ownedDist1[0] > grass[0], 'red kingdom edge carries warm red faction tint');
  assert.ok(
    Math.abs(ownedDist1[0] - grass[0]) > Math.abs(ownedDist3[0] - grass[0]),
    'faction ribbon fades softly from dist 1 to dist 3'
  );
  assert.ok(ownedDist2[0] > ownedDist3[0], 'dist 2 ribbon is stronger than dist 3 outer fade');

  // Rival-to-rival border stays warm sepia-tinted (never near-black)
  const rivalEdge = resolveSeamlessBorderColor(grass, 1, 'rival', 1, 3, 0);
  assert.ok(rivalEdge[0] + rivalEdge[1] + rivalEdge[2] > 180, 'rival war front must never be harsh black');
});
