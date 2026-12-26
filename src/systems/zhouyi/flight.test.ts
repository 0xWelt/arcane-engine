import { expect, it } from 'vite-plus/test';
import { flight, projectCoin, settledAt, support } from './flight.ts';

const sides = ['back', 'character'] as const;

it('carries each physical face from the previous throw into the next without a seam', () => {
  for (const from of sides) {
    for (const to of sides) {
      for (let lane = 0; lane < 3; lane++) {
        for (let round = 0; round < 6; round++) {
          const last = projectCoin(flight(lane, round - 1, 'character', from, settledAt));
          const start = projectCoin(flight(lane, round, from, to, 0));
          const end = projectCoin(flight(lane, round, from, to, settledAt));
          expect(start.face).toBe(from);
          expect(start.roll).toBeCloseTo(last.roll);
          expect(start.y).toBeCloseTo(last.y);
          expect(end.face).toBe(to);
          expect(end.altitude).toBeCloseTo(0);
          expect(end.thickness).toBeGreaterThan(4);
          expect(end).toEqual(projectCoin(flight(lane, round, from, to, 1040)));
        }
      }
    }
  }
});

it('projects a solid edge at grazing angles, keeps separate lanes and never crosses the felt', () => {
  let clearance = Infinity;
  let mostForeshortened = 1;
  let smallestGap = Infinity;
  for (const to of sides) {
    for (let round = 0; round < 6; round++) {
      for (let ms = 0; ms <= settledAt; ms += 5) {
        let right = -Infinity;
        for (let lane = 0; lane < 3; lane++) {
          const pose = flight(lane, round, 'character', to, ms);
          clearance = Math.min(clearance, pose.z - support(pose.pitch));
          const { scale, thickness, x } = projectCoin(pose);
          mostForeshortened = Math.min(mostForeshortened, scale);
          if (scale < 0.02) expect(thickness).toBeGreaterThan(7);
          const center = lane * 1.14 + x / 80;
          smallestGap = Math.min(smallestGap, center - 0.5 - right);
          right = center + 0.5;
        }
      }
    }
  }
  expect(mostForeshortened).toBeLessThan(0.01);
  expect(clearance).toBeGreaterThanOrEqual(0);
  expect(smallestGap).toBeGreaterThan(0.1);
});

it('launches in sequence, accelerates downwards and dissipates energy on contact', () => {
  function height(ms: number, lane = 0) {
    const pose = flight(lane, 0, 'character', 'back', ms);
    return pose.z - support(pose.pitch);
  }
  expect(height(40)).toBeGreaterThan(0);
  expect(height(40, 1)).toBe(0);
  expect(height(40, 2)).toBe(0);
  const z = (ms: number) => flight(0, 0, 'character', 'back', ms).z;
  expect(z(200) - 2 * z(250) + z(300)).toBeCloseTo(-44 * 0.05 ** 2);
  expect(height(525)).toBeCloseTo(0);
  expect(height(612)).toBeGreaterThan(height(737));
  expect(height(737)).toBeGreaterThan(0);
  expect(height(800)).toBeCloseTo(0);
});
