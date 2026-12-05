import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardPoint, fitBoard, homeOrbit, tilePan } from '../src/components/boardCamera.js';
import { TILE_CENTER_PERCENT } from '../src/components/boardCoordinates.js';

describe('tabletop camera', () => {
  it('fits all four corners, raised pieces and the plinth at phone and landscape sizes', () => {
    for (const [width, height] of [[292, 232], [375, 300], [865, 475], [1220, 740], [1060, 280]]) {
      for (const orbit of [homeOrbit(width), { yaw: 45, tilt: 15 }, { yaw: 135, tilt: 68 }]) {
        const { side, perspective, x: shiftX, y: shiftY } = fitBoard(width, height, orbit, true);
        let widest = 0, tallest = 0;
        for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.035, 0.08]) {
          const p = boardPoint(side * x, side * y, side * z, orbit);
          const lens = 1 / (1 - p.depth / perspective);
          widest = Math.max(widest, Math.abs((p.x + shiftX) * lens));
          tallest = Math.max(tallest, Math.abs((p.y + shiftY) * lens));
        }
        assert.ok(widest <= width / 2 - 6, 'horizontal clearance');
        assert.ok(tallest <= height / 2 - 6, 'vertical clearance');
        assert.ok(Math.max(widest * 2 / width, tallest * 2 / height) > 0.87, 'uses the available stage');
      }
    }
  });

  it('centers each visible playback tile at the actual orientation and magnification', () => {
    for (const orbit of [homeOrbit(320), homeOrbit(1200), { yaw: 74, tilt: 56 }, { yaw: 0, tilt: 0 }]) {
      const side = 626, zoom = 1.46;
      for (const tile of Object.values(TILE_CENTER_PERCENT)) {
        const pan = tilePan(tile, side, zoom, orbit);
        const x = (tile.x - 50) / 100 * (side - 24) * zoom;
        const y = (tile.y - 50) / 100 * (side - 24) * zoom;
        const p = boardPoint(x, y, 0, orbit);
        assert.ok(Math.abs(p.x + pan.x) < 1e-9 && Math.abs(p.y + pan.y) < 1e-9);
      }
    }
  });

  it('uses the shorter viewport edge for the flat chart', () => {
    assert.equal(fitBoard(360, 260, homeOrbit(360), false).side, 246);
    assert.equal(fitBoard(260, 360, homeOrbit(260), false).side, 246);
  });
});
