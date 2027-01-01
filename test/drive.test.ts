import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAX_SPEED, stepSpeed, stoppingDistance } from '../src/drive';

const run = (speed: number, lever: number, seconds: number): number => {
  for (let t = 0; t < seconds; t += 1 / 60) speed = stepSpeed(speed, lever, 1 / 60);
  return speed;
};

describe('stepSpeed', () => {
  it('レバーを上げると、すぐ走り出す', () => {
    expect(run(0, 1, 0.5)).toBeGreaterThan(1);
  });

  it('レバーの位置に合った速さで落ち着く', () => {
    expect(run(0, 0.5, 15)).toBe(MAX_SPEED * 0.5);
    expect(run(MAX_SPEED, 0.5, 15)).toBe(MAX_SPEED * 0.5);
  });

  it('レバーを下げると、いちばん速いときからでも 7 秒以内に、ぴたりと止まる', () => {
    expect(run(MAX_SPEED, 0, 7)).toBe(0);
  });

  it('止まるまでの距離は、速いほど長い', () => {
    expect(stoppingDistance(0)).toBe(0);
    expect(stoppingDistance(5)).toBeGreaterThan(1);
    expect(stoppingDistance(MAX_SPEED)).toBeGreaterThan(stoppingDistance(10));
    expect(stoppingDistance(MAX_SPEED)).toBeLessThan(80);
  });

  it('どんな値でも、速さは 0 〜 MAX_SPEED に収まり、目標を行き過ぎない', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: MAX_SPEED, noNaN: true }),
        fc.double({ min: -1, max: 2, noNaN: true }),
        fc.double({ min: 0, max: 0.05, noNaN: true }),
        (speed, lever, dt) => {
          const target = Math.min(1, Math.max(0, lever)) * MAX_SPEED;
          const next = stepSpeed(speed, lever, dt);
          expect(next).toBeGreaterThanOrEqual(Math.min(speed, target));
          expect(next).toBeLessThanOrEqual(Math.max(speed, target));
        },
      ),
    );
  });
});
