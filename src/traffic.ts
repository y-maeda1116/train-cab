/** となりの線路を、向こうから走ってくる電車。画面に依存しない純粋な関数だけを置く */
import { VIEW_DISTANCE } from './course';

/** 向こうの電車の速さ（m/s）。こちらが止まっていても通り過ぎる */
const SPEED = 18;
/** 向こうの電車の長さ（m） */
export const TRAIN_LENGTH = 79;
/** 色ちがいの数 */
export const TRAIN_VARIANTS = 3;

export interface Oncoming {
  /** 先頭までの距離（m）。通り過ぎたら負 */
  readonly ahead: number;
  readonly variant: number;
}

export interface Traffic {
  /** 次の電車が見えるまでの時間（秒） */
  readonly wait: number;
  readonly train: Oncoming | null;
  readonly count: number;
}

export const initialTraffic: Traffic = { wait: 5, train: null, count: 0 };

/** random は 0 以上 1 未満 */
export function stepTraffic(traffic: Traffic, ownSpeed: number, dt: number, random: () => number): Traffic {
  const { train, count } = traffic;
  if (!train) {
    const wait = traffic.wait - dt;
    if (wait > 0) return { ...traffic, wait };
    return { wait: 0, train: { ahead: VIEW_DISTANCE, variant: count % TRAIN_VARIANTS }, count: count + 1 };
  }
  const ahead = train.ahead - (SPEED + ownSpeed) * dt;
  if (ahead < -TRAIN_LENGTH - 60) return { wait: 9 + random() * 14, train: null, count };
  return { ...traffic, train: { ...train, ahead } };
}

/** すれ違う音の大きさ（0〜1）。となりに車両がある間は 1 */
export function passingVolume(train: Oncoming | null): number {
  if (!train) return 0;
  const tail = train.ahead + TRAIN_LENGTH;
  const gap = Math.max(0, train.ahead, -tail);
  return Math.max(0, 1 - gap / 60) ** 2;
}
