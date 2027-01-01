import { describe, expect, it } from 'vitest';
import { initialQuality, qualityScale, stepQuality, type Quality } from '../src/quality';

const feed = (q: Quality, frameMs: number, count: number): Quality => {
  for (let i = 0; i < count; i++) q = stepQuality(q, frameMs);
  return q;
};

describe('画面の細かさの自動調整', () => {
  it('追いついていれば下げない', () => {
    expect(qualityScale(feed(initialQuality, 16.7, 1000))).toBe(1);
  });

  it('追いつかなければ下げ、速くなったらそこで落ち着く', () => {
    const lowered = feed(initialQuality, 30, 50);
    expect(qualityScale(lowered)).toBeLessThan(1);
    expect(feed(lowered, 16.7, 1000).level).toBe(lowered.level);
  });

  it('下げても速くならなければ、元に戻して、もう変えない', () => {
    const q = feed(initialQuality, 33.3, 1000);
    expect(qualityScale(q)).toBe(1);
    expect(q.locked).toBe(true);
  });

  it('飛び抜けて長いコマは数えない', () => {
    expect(feed(initialQuality, 5000, 200)).toEqual(initialQuality);
  });
});
