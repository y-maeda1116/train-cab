/**
 * 線路の形と、まわりの景色の並び。距離 s（m）だけで決まるので、どこまでも続けられる。
 */

/** 景色の部品 1 つ分の長さ（m） */
export const CHUNK_LENGTH = 48;
/** 見える距離（m）。この先は霞んで見えない */
export const VIEW_DISTANCE = 540;

/** 曲がりの表の点の数と間隔。BEND_STEP * (BEND_SAMPLES - 1) が見える距離より長いこと */
export const BEND_SAMPLES = 40;
export const BEND_STEP = 16;

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** 左右の曲がり具合（1/半径）。正なら右へ曲がる。はじめの直線のあと、ゆるいカーブが続く */
export function curvature(s: number): number {
  const wave = (Math.sin(s / 190) + 0.6 * Math.sin(s / 83 + 1)) / 1.6;
  return (wave / 620) * smoothstep(150, 400, s);
}

/** 上下の曲がり具合。正なら上り始める */
export function rise(s: number): number {
  return (Math.sin(s / 230 + 2) / 9000) * smoothstep(150, 400, s);
}

/**
 * 電車の位置 s から前へ BEND_STEP ごとに、線路が左右・上下へどれだけずれるかを書き込む。
 * 1 点につき [横のずれ, 縦のずれ, 横の傾き, 縦の傾き]。描くときにこの表で景色を曲げる。
 */
export function writeBendTable(s: number, out: Float32Array): void {
  const h = BEND_STEP;
  let x = 0;
  let y = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < BEND_SAMPLES; i++) {
    out.set([x, y, dx, dy], i * 4);
    const from = s + i * h;
    const k0 = curvature(from);
    const km = curvature(from + h / 2);
    const k1 = curvature(from + h);
    const g0 = rise(from);
    const gm = rise(from + h / 2);
    const g1 = rise(from + h);
    x += h * dx + ((h * h) / 6) * (k0 + 2 * km);
    y += h * dy + ((h * h) / 6) * (g0 + 2 * gm);
    dx += (h / 6) * (k0 + 4 * km + k1);
    dy += (h / 6) * (g0 + 4 * gm + g1);
  }
}

export type SceneryKind =
  | 'town'
  | 'field'
  | 'forest'
  | 'sea'
  | 'crossing'
  | 'bridgeIn'
  | 'bridge'
  | 'bridgeOut'
  | 'tunnelIn'
  | 'tunnel'
  | 'tunnelOut';

/** 景色の順番（部品の数）。最後まで行ったら最初に戻る */
const ROUTE: readonly (readonly [SceneryKind, number])[] = [
  ['town', 6],
  ['crossing', 1],
  ['town', 3],
  ['field', 6],
  ['bridgeIn', 1],
  ['bridge', 4],
  ['bridgeOut', 1],
  ['forest', 4],
  ['tunnelIn', 1],
  ['tunnel', 5],
  ['tunnelOut', 1],
  ['sea', 13],
  ['tunnelIn', 1],
  ['tunnel', 2],
  ['tunnelOut', 1],
  ['forest', 3],
  ['field', 5],
  ['crossing', 1],
  ['field', 4],
  ['town', 6],
];
/** ひと回りの部品の数 */
export const ROUTE_LENGTH = ROUTE.reduce((sum, [, count]) => sum + count, 0);

/** index 番目の部品の景色。index は負でもよい */
export function sceneryAt(index: number): SceneryKind {
  let rest = ((index % ROUTE_LENGTH) + ROUTE_LENGTH) % ROUTE_LENGTH;
  for (const [kind, count] of ROUTE) {
    if (rest < count) return kind;
    rest -= count;
  }
  return 'town';
}

/** トンネルの口の位置（入口・出口の部品の、手前の端から。m） */
export const PORTAL = CHUNK_LENGTH / 2;

/** 走っている場所。音と、運転台の明るさを変えるために使う */
export type Place = 'open' | 'bridge' | 'tunnel';

export function placeAt(distance: number): Place {
  const index = Math.floor(distance / CHUNK_LENGTH);
  const local = distance - index * CHUNK_LENGTH;
  switch (sceneryAt(index)) {
    case 'bridgeIn':
    case 'bridge':
    case 'bridgeOut':
      return 'bridge';
    case 'tunnel':
      return 'tunnel';
    case 'tunnelIn':
      return local >= PORTAL ? 'tunnel' : 'open';
    case 'tunnelOut':
      return local < PORTAL ? 'tunnel' : 'open';
    default:
      return 'open';
  }
}

/** 同じ景色でも見た目を変えるための番号（0 〜 count-1）。同じ index ならいつも同じ */
export function variantAt(index: number, count: number): number {
  const h = Math.imul(index ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  return (h >>> 8) % count;
}
