import test from 'node:test';
import assert from 'node:assert/strict';
import { OrthographicCamera, Raycaster, Vector2 } from 'three';
import {
  aimChart,
  chartCellAtNDC,
  chartCellMatrix,
  HOME_BEARING,
  HOME_ELEVATION,
  screenNeighbor,
} from '../src/games/battleship/components/ocean/chartProjection.js';

function chart(width: number, height: number, size: number, angle: number, elevation: number) {
  const span = size + 4,
    aspect = width / height;
  const camera = new OrthographicCamera(
    (-span * aspect) / 2,
    (span * aspect) / 2,
    span / 2,
    -span / 2,
    0.05,
    200,
  );
  aimChart(camera, angle, elevation);
  camera.updateProjectionMatrix();
  const [colX, colY, rowX, rowY, x0, y0] = chartCellMatrix(camera, size, width, height, 1);
  const ray = new Raycaster();
  function at(col: number, row: number) {
    const ndc = new Vector2(
      ((x0 + col * colX + row * rowX) * 2) / width - 1,
      1 - ((y0 + col * colY + row * rowY) * 2) / height,
    );
    return chartCellAtNDC(camera, ray, ndc, size);
  }
  return { at, colX, colY, rowX, rowY };
}

test('plan view has square CSS-pixel cells at all four bearings, including fractional mobile sizes', () => {
  for (const [w, h] of [
    [742, 626],
    [307.73, 295.89],
    [1274.5, 503.2],
  ]) {
    for (let turn = 0; turn < 4; turn++) {
      const { colX, colY, rowX, rowY } = chart(w, h, 10, (turn * Math.PI) / 2, Math.PI / 2);
      assert.ok(Math.abs(Math.hypot(colX, colY) - Math.hypot(rowX, rowY)) < 1e-9);
      assert.ok(Math.abs(colX * rowX + colY * rowY) < 1e-9);
      if (turn === 0) {
        assert.ok(Math.abs(colY) < 1e-10 && Math.abs(rowX) < 1e-10);
        assert.ok(colX > 0 && rowY > 0, 'A1 appears at the top left');
      }
    }
  }
});

test('both sides of every drawn boundary map to their adjacent cells after rotation and resize', () => {
  const epsilon = 0.0001;
  for (const size of [8, 10, 15])
    for (const [width, height] of [
      [317.29, 305.14],
      [820, 585],
    ]) {
      for (const [angle, elevation] of [
        [HOME_BEARING, HOME_ELEVATION],
        [1.57, 0.52],
        [-2.41, 1.1],
        [0, Math.PI / 2],
      ]) {
        const { at } = chart(width, height, size, angle, elevation);
        for (let boundary = 0; boundary <= size; boundary++)
          for (let lane = 0; lane < size; lane++) {
            assert.deepEqual(
              at(boundary - epsilon, lane + 0.5),
              boundary === 0 ? null : { row: lane, col: boundary - 1 },
            );
            assert.deepEqual(
              at(boundary + epsilon, lane + 0.5),
              boundary === size ? null : { row: lane, col: boundary },
            );
            assert.deepEqual(
              at(lane + 0.5, boundary - epsilon),
              boundary === 0 ? null : { row: boundary - 1, col: lane },
            );
            assert.deepEqual(
              at(lane + 0.5, boundary + epsilon),
              boundary === size ? null : { row: boundary, col: lane },
            );
          }
      }
    }
});

test('keyboard arrows follow the projected chart after a quarter turn', () => {
  assert.deepEqual(screenNeighbor({ row: 3, col: 4 }, 1, 0, Math.PI / 2, 10), { row: 2, col: 4 });
  assert.deepEqual(screenNeighbor({ row: 0, col: 4 }, 1, 0, Math.PI / 2, 10), { row: 0, col: 4 });
  assert.deepEqual(screenNeighbor({ row: 3, col: 4 }, 0, -1, Math.PI, 10), { row: 4, col: 4 });
});
