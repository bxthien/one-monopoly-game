import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BUILDINGS,
  FEVER_STREAK,
  GRID_CELLS,
  GRID_SIZE,
  calculateBuildPopulation,
  canDemolishPlot,
  canPlaceTier,
  canReplacePlot,
  cellBonusSummary,
  cityRankIndex,
  dependentNeighbors,
  emptyCity,
  floorPopulationGain,
  isGoldenFloor,
  isWaterfrontPlot,
  land,
  missingRequirements,
  neighborsOf,
  pendulumPose,
  plotCoordLabel,
  totalPopulation,
  validPlotsForTier,
  type BuildingTier,
  type CityCell,
} from '../src/games/harbor-stack/campaign.js';

function cell(tier: BuildingTier): CityCell {
  const spec = BUILDINGS[tier];
  return {
    tier,
    floors: spec.target,
    population: calculateBuildPopulation(tier, spec.target, 0, true),
    bestStreak: 0,
  };
}

describe('Harbor Stack 6x6 city builder rules', () => {
  it('computes orthogonal 4-way neighbors on the 6x6 grid without wrapping', () => {
    assert.equal(GRID_SIZE, 6);
    assert.equal(GRID_CELLS, 36);
    assert.deepEqual(neighborsOf(0).sort((a, b) => a - b), [1, 6]);
    assert.deepEqual(neighborsOf(5).sort((a, b) => a - b), [4, 11]);
    assert.deepEqual(neighborsOf(35).sort((a, b) => a - b), [29, 34]);
    assert.deepEqual(neighborsOf(14).sort((a, b) => a - b), [8, 13, 15, 20]);
    assert.equal(plotCoordLabel(0), 'A1');
    assert.equal(plotCoordLabel(14), 'C3');
    assert.equal(plotCoordLabel(35), 'F6');
  });

  it('enforces progressive adjacency requirements across all 4 building tiers', () => {
    const { grid } = emptyCity();

    // Empty board: only Tier 0 can be placed anywhere
    assert.equal(validPlotsForTier(grid, 0).length, 36);
    assert.equal(validPlotsForTier(grid, 1).length, 0);
    assert.equal(validPlotsForTier(grid, 2).length, 0);
    assert.equal(validPlotsForTier(grid, 3).length, 0);

    // Place Tier 0 at C3 (index 14) -> orthogonal neighbors (8, 13, 15, 20) allow Tier 1; diagonals (7, 9, 19, 21) do NOT
    grid[14] = cell(0);
    assert.deepEqual(validPlotsForTier(grid, 1).sort((a, b) => a - b), [8, 13, 15, 20]);
    assert.equal(canPlaceTier(grid, 7, 1), false);
    assert.deepEqual(missingRequirements(grid, 7, 1), [0]);

    // Place Tier 1 at D3 (index 15) -> C2 (8) is only adjacent to Tier 0, while D2 (9) is only adjacent to Tier 1
    grid[15] = cell(1);
    assert.equal(canPlaceTier(grid, 8, 2), false);
    assert.deepEqual(missingRequirements(grid, 8, 2), [1]);

    // Place Tier 0 at D2 (index 9) -> now E3 (16)? No, C2 (8) touches Tier 0 (9, 14) only.
    // Instead, check B3 (13) or place Tier 1 at C2 (8): then B2 (7) touches neither; place Tier 0 at D2 (9) and Tier 1 at C2 (8):
    // Let's build a classic cluster around C3 (14):
    // C3 (14) = empty target for Tier 3!
    // Neighbors of C3 (14): C2 (8) = Tier 0, D3 (15) = Tier 1, C4 (20) = Tier 2, B3 (13) = empty
    const cluster = emptyCity().grid;
    cluster[8] = cell(0);  // C2 = Blue
    cluster[15] = cell(1); // D3 = Red (needs Blue -> let's put Blue at D2=9 to support it)
    cluster[9] = cell(0);  // D2 = Blue
    // Now D3 (15) touches D2 (9, Blue).
    // C3 (14) touches C2 (8, Blue) and D3 (15, Red) -> valid for Tier 2 (Green)!
    assert.equal(canPlaceTier(cluster, 14, 2), true);
    assert.equal(canPlaceTier(cluster, 14, 3), false);
    assert.deepEqual(missingRequirements(cluster, 14, 3), [2]);

    // Put Tier 2 (Green) at C4 (20), supported by B4 (19, Blue) & D4 (21, Red)
    cluster[19] = cell(0);
    cluster[21] = cell(1);
    cluster[20] = cell(2);

    // Now C3 (14) touches Blue (8), Red (15), and Green (20) -> valid for Tier 3 (Gold)!
    assert.equal(canPlaceTier(cluster, 14, 3), true);
    assert.deepEqual(missingRequirements(cluster, 14, 3), []);
  });

  it('prevents demolishing or replacing a building that uniquely supports a higher-tier neighbor', () => {
    const { grid } = emptyCity();
    // Place Blue at A1 (0) and Red at B1 (1)
    grid[0] = cell(0);
    grid[1] = cell(1);

    // A1 (0) uniquely supports B1 (1) -> cannot demolish A1
    assert.deepEqual(dependentNeighbors(grid, 0, null), [1]);
    assert.equal(canDemolishPlot(grid, 0), false);
    assert.equal(canDemolishPlot(grid, 1), true);

    // Add a second Blue at B2 (7) adjacent to B1 (1) -> now A1 is redundant and CAN be demolished
    grid[7] = cell(0);
    assert.deepEqual(dependentNeighbors(grid, 0, null), []);
    assert.equal(canDemolishPlot(grid, 0), true);
    // A1 itself still has no orthogonal Blue neighbor (B2 is diagonal), so upgrading A1 to Red requires Blue at A2 (6)
    assert.equal(canReplacePlot(grid, 0, 1), false);
    grid[6] = cell(0);
    assert.equal(canReplacePlot(grid, 0, 1), true);
  });

  it('scales population dramatically with tier, accuracy, and roof completion', () => {
    const blue = calculateBuildPopulation(0, 8, 4, true);
    const red = calculateBuildPopulation(1, 11, 4, true);
    const green = calculateBuildPopulation(2, 14, 4, true);
    const gold = calculateBuildPopulation(3, 18, 4, true);

    assert.ok(blue < red && red < green && green < gold);
    assert.equal(calculateBuildPopulation(0, 0, 0, false), 0);
    assert.ok(
      calculateBuildPopulation(3, 18, 10, true) > calculateBuildPopulation(3, 18, 0, true),
      'perfect landings boost population',
    );
    assert.ok(
      calculateBuildPopulation(3, 18, 0, true) > calculateBuildPopulation(3, 18, 0, false),
      'completing the roof grants a completion bonus',
    );

    const { grid } = emptyCity();
    // Place on interior plots (C3=14, D3=15) so waterfront bonus doesn't alter base comparison
    grid[14] = { tier: 0, floors: 8, population: blue, bestStreak: 4 };
    grid[15] = { tier: 3, floors: 18, population: gold, bestStreak: 4 };
    assert.equal(totalPopulation(grid), blue + gold);
    assert.ok(cityRankIndex(0) < cityRankIndex(30000));
  });

  it('applies Waterfront (+15%), Grand District (+25%), Fever x2, Golden crates, and pendulum kinematics', () => {
    const { grid } = emptyCity();
    // A1 (0) is waterfront; C3 (14) is interior
    assert.equal(isWaterfrontPlot(0), true);
    assert.equal(isWaterfrontPlot(14), false);

    grid[0] = { tier: 0, floors: 8, population: 200, bestStreak: 0 };
    const edgeBonus = cellBonusSummary(grid, 0);
    assert.equal(edgeBonus.waterfront, true);
    assert.equal(edgeBonus.effectivePopulation, 230); // +15%

    // Surround Gold Tower at C3 (14) on all 4 sides: C2(8)=Blue, D3(15)=Red, C4(20)=Green, B3(13)=Blue
    const district = emptyCity().grid;
    district[8] = cell(0);
    district[13] = cell(0);
    district[15] = cell(1);
    district[20] = cell(2);
    district[14] = { tier: 3, floors: 18, population: 2000, bestStreak: 5 };
    const goldBonus = cellBonusSummary(district, 14);
    assert.equal(goldBonus.district, true);
    assert.equal(goldBonus.effectivePopulation, 2500); // +25%

    // Golden 5th floor & Fever x2
    assert.equal(isGoldenFloor(4), true);
    assert.equal(isGoldenFloor(3), false);
    const normalGain = floorPopulationGain(0, false, 0, false);
    const feverGain = floorPopulationGain(0, true, FEVER_STREAK, false);
    const goldFeverGain = floorPopulationGain(0, true, FEVER_STREAK, true);
    assert.ok(feverGain > normalGain * 2);
    assert.equal(goldFeverGain, feverGain * 2);

    // Pendulum swing moves symmetrically and responds to high-altitude wind
    const left = pendulumPose(0.5, 0, 2, 0);
    const windShifted = pendulumPose(0.5, 0, 10, 1.5);
    assert.notEqual(left.x, 0);
    assert.ok(windShifted.x > left.x);
  });

  it('evaluates container landing overlap and perfect snap cleanly', () => {
    const perfect = land(0.1, 2.5, { x: 0, width: 2.5 });
    assert.ok(perfect);
    assert.equal(perfect.x, 0);
    assert.equal(perfect.perfect, true);

    const offCenter = land(0.6, 2.5, { x: 0, width: 2.5 });
    assert.ok(offCenter);
    assert.equal(offCenter.x, 0.6);
    assert.equal(offCenter.perfect, false);

    const missed = land(1.5, 2.5, { x: 0, width: 2.5 });
    assert.equal(missed, null);
  });
});
