import * as fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createResultView } from '../src/result-view';
import { loadBest, MAX_POINTS, MIN_POINTS, pointsFor, record, STOPS, total } from '../src/score';
import { PERFECT } from '../src/station';
import { STORAGE_PREFIX } from '../src/storage';

const offsets = fc.double({ min: -70, max: 15, noNaN: true });

beforeEach(() => localStorage.clear());

describe('pointsFor', () => {
  it('線のところで満点、「ぴったり」なら 70 点以上', () => {
    expect(pointsFor(0)).toBe(100);
    expect(pointsFor(-1)).toBe(100);
    expect(pointsFor(1.5)).toBe(90);
    expect(pointsFor(PERFECT)).toBe(70);
    expect(pointsFor(-PERFECT)).toBe(70);
  });

  it('どこに止まっても 10〜100 点の 10 点きざみで、近いほど低くならない', () => {
    fc.assert(
      fc.property(offsets, offsets, (a, b) => {
        const points = pointsFor(a);
        expect(points % 10).toBe(0);
        expect(points).toBeGreaterThanOrEqual(MIN_POINTS);
        expect(points).toBeLessThanOrEqual(MAX_POINTS);
        if (Math.abs(a) <= Math.abs(b)) expect(points).toBeGreaterThanOrEqual(pointsFor(b));
      }),
    );
  });
});

describe('record', () => {
  it('前より多いときだけ、記録になる', () => {
    expect(record(300)).toEqual({ best: 300, isNew: true });
    expect(record(300)).toEqual({ best: 300, isNew: false });
    expect(record(120)).toEqual({ best: 300, isNew: false });
    expect(record(310)).toEqual({ best: 310, isNew: true });
    expect(loadBest()).toBe(310);
  });

  it.each(['{broken', '-10', '99999', '12.5', '"300"', 'null'])('保存データが %s でも、0 から始まる', (value) => {
    localStorage.setItem(`${STORAGE_PREFIX}best-score`, value);
    expect(loadBest()).toBe(0);
  });
});

describe('さいごの画面', () => {
  it('駅ごとの点と合計を出し、もう一度あそべる', () => {
    const onAgain = vi.fn<() => void>();
    const view = createResultView(onAgain);
    expect(view.root.hidden).toBe(true);
    const points = Array.from({ length: STOPS }, (_, i) => 60 + i * 10);
    view.show(points);
    expect(view.root.hidden).toBe(false);
    expect(view.root.querySelectorAll('li')).toHaveLength(STOPS);
    expect(view.root.textContent).toContain(`${total(points)}てん`);
    expect(view.root.textContent).toContain('しんきろく');
    view.show([10]);
    expect(view.root.textContent).toContain(`いちばん ${total(points)}てん`);
    expect(view.root.textContent).toMatch(/^[\p{Script=Hiragana}\s\d]+$/u);
    view.root.querySelector('button')?.click();
    expect(onAgain).toHaveBeenCalledOnce();
  });
});
