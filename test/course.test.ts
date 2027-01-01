import { describe, expect, it } from 'vitest';
import {
  BEND_SAMPLES,
  BEND_STEP,
  curvature,
  sceneryAt,
  VIEW_DISTANCE,
  variantAt,
  writeBendTable,
} from '../src/course';

const table = (s: number): Float32Array => {
  const out = new Float32Array(BEND_SAMPLES * 4);
  writeBendTable(s, out);
  return out;
};

describe('線路の形', () => {
  it('走り始めはまっすぐ', () => {
    expect(curvature(0)).toBe(0);
    expect(curvature(150)).toBe(0);
  });

  it('曲がりの表が、見える距離より先まである', () => {
    expect(BEND_STEP * (BEND_SAMPLES - 1)).toBeGreaterThan(VIEW_DISTANCE);
  });

  it('電車の足もとでは、ずれも傾きも 0', () => {
    for (const s of [0, 700, 12345]) expect([...table(s).slice(0, 4)]).toEqual([0, 0, 0, 0]);
  });

  it('見える範囲の線路が、曲がりすぎない', () => {
    for (let s = 0; s < 20000; s += 50) {
      const t = table(s);
      for (let i = 0; i < BEND_SAMPLES; i++) {
        expect(Math.abs(t[i * 4 + 2] ?? 0)).toBeLessThan(0.9);
        expect(Math.abs(t[i * 4 + 3] ?? 0)).toBeLessThan(0.08);
      }
    }
  });

  it('少し進んだだけで、景色が飛ばない', () => {
    for (let s = 0; s < 5000; s += 37) {
      const [a, b] = [table(s), table(s + 0.4)];
      for (let i = 0; i < a.length; i++) expect(Math.abs((a[i] ?? 0) - (b[i] ?? 0))).toBeLessThan(0.6);
    }
  });
});

describe('景色の並び', () => {
  it('どの種類も出てきて、最後まで行くと最初に戻る', () => {
    const kinds = Array.from({ length: 55 }, (_, i) => sceneryAt(i));
    expect(new Set(kinds)).toEqual(new Set(['town', 'field', 'forest']));
    expect(sceneryAt(55)).toBe(sceneryAt(0));
    expect(sceneryAt(-1)).toBe(sceneryAt(54));
  });

  it('見た目の番号は範囲に収まり、同じ場所ならいつも同じ', () => {
    for (let i = -10; i < 200; i++) {
      const v = variantAt(i, 4);
      expect([0, 1, 2, 3]).toContain(v);
      expect(variantAt(i, 4)).toBe(v);
    }
  });
});
