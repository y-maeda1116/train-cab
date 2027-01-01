import { describe, expect, it } from 'vitest';
import { CHUNK_LENGTH, ROUTE_LENGTH, sceneryAt } from '../src/course';
import {
  activeCrossing,
  bellVolume,
  litLamp,
  quietCrossing,
  ROAD,
  stepCrossing,
  WARN_AHEAD,
  type Crossing,
} from '../src/crossing';
import { MAX_SPEED } from '../src/drive';

const INDEX = Array.from({ length: ROUTE_LENGTH }, (_, i) => i).find((i) => sceneryAt(i) === 'crossing') ?? -1;
const PLACE = INDEX * CHUNK_LENGTH + ROAD;
const DT = 1 / 60;

describe('踏切', () => {
  it('近づくと鳴り始め、通り過ぎると止まる', () => {
    expect(activeCrossing(PLACE - WARN_AHEAD - 1)).toBeNull();
    expect(activeCrossing(PLACE - WARN_AHEAD + 1)).toBe(INDEX);
    expect(activeCrossing(PLACE + 10)).toBe(INDEX);
    expect(activeCrossing(PLACE + 200)).toBeNull();
  });

  it('いちばん速く走っても、着く前に遮断機が下りきる', () => {
    let crossing: Crossing = quietCrossing;
    for (let d = PLACE - WARN_AHEAD - 20; d < PLACE - 60; d += MAX_SPEED * DT) {
      crossing = stepCrossing(crossing, d, DT).crossing;
    }
    expect(crossing.lowered).toBe(1);
  });

  it('離れると、次のために上がった状態へ戻る', () => {
    const near = stepCrossing(quietCrossing, PLACE, 1).crossing;
    expect(near.lowered).toBeGreaterThan(0);
    expect(stepCrossing(near, PLACE + 200, DT).crossing).toEqual(quietCrossing);
  });

  it('ランプは激しく点滅しない（入れ替わりは 1 秒に 2 回より少ない）', () => {
    let crossing: Crossing = quietCrossing;
    let changes = 0;
    for (let t = 0; t < 10; t += DT) {
      const next = stepCrossing(crossing, PLACE - 100, DT).crossing;
      if (litLamp(next) !== litLamp(crossing)) changes++;
      crossing = next;
    }
    expect(changes).toBeGreaterThan(5);
    expect(changes).toBeLessThan(20);
  });

  it('音は近いほど大きく、0〜1 に収まる', () => {
    expect(bellVolume(0)).toBe(1);
    expect(bellVolume(50)).toBeGreaterThan(bellVolume(150));
    expect(bellVolume(WARN_AHEAD)).toBe(0);
    expect(bellVolume(-500)).toBe(0);
  });
});
