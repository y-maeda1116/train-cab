/** 踏切の動き。電車が近づくと鳴り始め、遮断機が下りる。画面に依存しない純粋な関数だけを置く */
import { CHUNK_LENGTH, sceneryAt } from './course';

/** 踏切の道の位置（部品の手前の端から。m） */
export const ROAD = CHUNK_LENGTH / 2;
/** 電車がこの距離まで近づいたら鳴り始める（m） */
export const WARN_AHEAD = 250;
/** 通り過ぎてから、聞こえなくなるまでの距離（m） */
const FADE_BEHIND = 90;
/** 遮断機が下りきるまでの時間（秒） */
const LOWER_SECONDS = 3.5;
/** 「カン」の間隔（秒）。ランプはこの 2 倍の時間ごとに入れ替わり、激しく点滅させない */
const STRIKE_SECONDS = 0.45;

export interface Crossing {
  /** 鳴っている踏切の部品の番号。鳴っていなければ null */
  readonly index: number | null;
  /** 遮断機の下り具合。0=上がっている 〜 1=下りている */
  readonly lowered: number;
  /** 鳴り始めてからの時間（秒） */
  readonly time: number;
}

export const quietCrossing: Crossing = { index: null, lowered: 0, time: 0 };

/** いま鳴らす踏切の番号。近くになければ null */
export function activeCrossing(distance: number): number | null {
  const first = Math.floor((distance - FADE_BEHIND - ROAD) / CHUNK_LENGTH);
  const last = Math.ceil((distance + WARN_AHEAD - ROAD) / CHUNK_LENGTH);
  for (let index = first; index <= last; index++) {
    if (sceneryAt(index) !== 'crossing') continue;
    const ahead = index * CHUNK_LENGTH + ROAD - distance;
    if (ahead <= WARN_AHEAD && ahead >= -FADE_BEHIND) return index;
  }
  return null;
}

export interface CrossingStep {
  readonly crossing: Crossing;
  /** このコマで「カン」と鳴らすか */
  readonly strike: boolean;
}

export function stepCrossing(crossing: Crossing, distance: number, dt: number): CrossingStep {
  const index = activeCrossing(distance);
  if (index === null) return { crossing: quietCrossing, strike: false };
  const from = index === crossing.index ? crossing : { ...quietCrossing, index, time: -1e-9 };
  const time = from.time + dt;
  const strike = Math.floor(time / STRIKE_SECONDS) > Math.floor(from.time / STRIKE_SECONDS);
  return {
    crossing: { index, time, lowered: Math.min(1, from.lowered + dt / LOWER_SECONDS) },
    strike,
  };
}

/** 光っているランプ（0 か 1） */
export const litLamp = (crossing: Crossing): 0 | 1 =>
  Math.floor(Math.max(0, crossing.time) / (STRIKE_SECONDS * 2)) % 2 === 0 ? 0 : 1;

/** 踏切の音の大きさ（0〜1）。近いほど大きい。ahead は踏切までの距離（通り過ぎたら負） */
export function bellVolume(ahead: number): number {
  const reach = ahead >= 0 ? WARN_AHEAD : FADE_BEHIND;
  return Math.max(0, 1 - Math.abs(ahead) / reach) ** 1.6;
}
