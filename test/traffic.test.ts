import { describe, expect, it } from 'vitest';
import { VIEW_DISTANCE } from '../src/course';
import { initialTraffic, passingVolume, stepTraffic, TRAIN_LENGTH } from '../src/traffic';

describe('すれ違う電車', () => {
  it('止まっていても、遠くから来て通り過ぎ、また次が来る', () => {
    let traffic = initialTraffic;
    const seen: number[] = [];
    let trains = 0;
    for (let t = 0; t < 120; t += 1 / 30) {
      const next = stepTraffic(traffic, 0, 1 / 30, () => 0.5);
      if (next.train && !traffic.train) {
        trains++;
        seen.push(next.train.ahead);
      }
      // 近くで急に消えない
      if (!next.train && traffic.train) expect(traffic.train.ahead).toBeLessThan(-TRAIN_LENGTH);
      traffic = next;
    }
    expect(trains).toBeGreaterThanOrEqual(2);
    expect(new Set(seen)).toEqual(new Set([VIEW_DISTANCE]));
  });

  it('となりにいる間がいちばん大きく、離れると聞こえない', () => {
    expect(passingVolume(null)).toBe(0);
    expect(passingVolume({ ahead: 100, variant: 0 })).toBe(0);
    expect(passingVolume({ ahead: -20, variant: 0 })).toBe(1);
    expect(passingVolume({ ahead: -TRAIN_LENGTH - 60, variant: 0 })).toBe(0);
  });
});
