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

/** 駅 1 つに使う部品の数 */
export const STATION_PARTS = 2;

interface Leg {
  readonly kind: SceneryKind;
  readonly count: number;
  /** 駅なら、その名前。まわりの景色は kind のまま、ホームを重ねて置く */
  readonly station?: string;
}

const leg = (kind: SceneryKind, count: number): Leg => ({ kind, count });
const station = (kind: SceneryKind, name: string): Leg => ({ kind, count: STATION_PARTS, station: name });

/** 景色の順番。最後まで行ったら最初に戻る。駅のすぐ先に踏切を置かない（止まっている間、鳴り続けるため） */
const ROUTE: readonly Leg[] = [
  leg('town', 6),
  leg('crossing', 1),
  leg('town', 3),
  station('town', 'まちのえき'),
  leg('field', 6),
  leg('bridgeIn', 1),
  leg('bridge', 4),
  leg('bridgeOut', 1),
  leg('forest', 3),
  station('forest', 'もりのえき'),
  leg('forest', 2),
  leg('tunnelIn', 1),
  leg('tunnel', 5),
  leg('tunnelOut', 1),
  leg('sea', 5),
  station('sea', 'うみのえき'),
  leg('sea', 7),
  leg('tunnelIn', 1),
  leg('tunnel', 2),
  leg('tunnelOut', 1),
  leg('forest', 3),
  leg('field', 4),
  station('field', 'たんぼのえき'),
  leg('field', 5),
  leg('crossing', 1),
  leg('field', 3),
  leg('town', 3),
  station('town', 'はなのえき'),
  leg('town', 4),
];

interface Spot {
  readonly kind: SceneryKind;
  /** 駅の何番目の部品か。駅でなければ null */
  readonly platform: number | null;
}

const SPOTS: readonly Spot[] = ROUTE.flatMap(({ kind, count, station: name }) =>
  Array.from({ length: count }, (_, i) => ({ kind, platform: name === undefined ? null : i })),
);
/** ひと回りの部品の数 */
export const ROUTE_LENGTH = SPOTS.length;

/** index 番目の部品。index は負でもよい */
function spotAt(index: number): Spot {
  return SPOTS[((index % ROUTE_LENGTH) + ROUTE_LENGTH) % ROUTE_LENGTH] ?? { kind: 'town', platform: null };
}

export const sceneryAt = (index: number): SceneryKind => spotAt(index).kind;

/** その部品に重ねるホームの番号（0 〜 STATION_PARTS-1）。駅でなければ null */
export const platformAt = (index: number): number | null => spotAt(index).platform;

/** 駅の手前の端から、ぴったりの停止位置まで（m） */
export const STOP_MARK = 84;

interface Station {
  readonly name: string;
  /** 停止位置（ひと回りの中の距離。m） */
  readonly mark: number;
}

const STATIONS: readonly Station[] = ROUTE.flatMap(({ station: name }, i) => {
  if (name === undefined) return [];
  const before = ROUTE.slice(0, i).reduce((sum, { count }) => sum + count, 0);
  return [{ name, mark: before * CHUNK_LENGTH + STOP_MARK }];
});
/** ひと回りにある駅の数 */
export const STATION_COUNT = STATIONS.length;

/** number 番目の駅（0 から。ひと回りしても、番号は増え続ける） */
export function stationAt(number: number): Station {
  const lap = Math.floor(number / STATION_COUNT);
  const found = STATIONS[number - lap * STATION_COUNT] ?? { name: '', mark: 0 };
  return { name: found.name, mark: found.mark + lap * ROUTE_LENGTH * CHUNK_LENGTH };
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
