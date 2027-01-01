import { describe, expect, it } from 'vitest';
import {
  BEND_SAMPLES,
  BEND_STEP,
  CHUNK_LENGTH,
  curvature,
  placeAt,
  PORTAL,
  ROUTE_LENGTH,
  sceneryAt,
  VIEW_DISTANCE,
  variantAt,
  writeBendTable,
} from '../src/course';
import { SCENERY_KINDS } from '../src/world/pieces';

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
  const around = Array.from({ length: ROUTE_LENGTH }, (_, i) => sceneryAt(i));

  it('どの種類も出てきて、最後まで行くと最初に戻る', () => {
    expect(new Set(around)).toEqual(new Set(SCENERY_KINDS));
    expect(sceneryAt(ROUTE_LENGTH)).toBe(sceneryAt(0));
    expect(sceneryAt(-1)).toBe(sceneryAt(ROUTE_LENGTH - 1));
  });

  it('トンネルと鉄橋は、入口で始まり出口で終わる', () => {
    for (const [inside, enter, leave] of [
      ['tunnel', 'tunnelIn', 'tunnelOut'],
      ['bridge', 'bridgeIn', 'bridgeOut'],
    ] as const) {
      around.forEach((kind, i) => {
        if (kind === enter) expect([inside, leave]).toContain(sceneryAt(i + 1));
        if (kind === inside) {
          expect([inside, enter]).toContain(sceneryAt(i - 1));
          expect([inside, leave]).toContain(sceneryAt(i + 1));
        }
        if (kind === leave) expect([inside, enter]).toContain(sceneryAt(i - 1));
      });
    }
  });

  it('トンネルの口を通ったところで、場所が変わる', () => {
    const portal = around.indexOf('tunnelIn') * CHUNK_LENGTH + PORTAL;
    expect(placeAt(portal - 0.1)).toBe('open');
    expect(placeAt(portal)).toBe('tunnel');
    const exit = around.indexOf('tunnelOut') * CHUNK_LENGTH + PORTAL;
    expect(placeAt(exit - 0.1)).toBe('tunnel');
    expect(placeAt(exit)).toBe('open');
    expect(placeAt(around.indexOf('bridge') * CHUNK_LENGTH + 1)).toBe('bridge');
  });

  it('見た目の番号は範囲に収まり、同じ場所ならいつも同じ', () => {
    for (let i = -10; i < 200; i++) {
      const v = variantAt(i, 4);
      expect([0, 1, 2, 3]).toContain(v);
      expect(variantAt(i, 4)).toBe(v);
    }
  });
});
