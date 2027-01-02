/** 点数モードの数え方。画面に依存しない純粋な関数だけを置く。点は足すだけで、引かない */
import { STATION_COUNT } from './course';
import { load, save } from './storage';

/** 1 つの駅でもらえる、いちばん多い点と少ない点 */
export const MAX_POINTS = 100;
export const MIN_POINTS = 10;
/** 1 回のあそびで止まる駅の数 */
export const STOPS = STATION_COUNT;
const BEST_KEY = 'best-score';

/** 停止位置からのずれ（m）を、10 点きざみの点にする。1m までは満点で、着けば必ず 10 点以上になる */
export function pointsFor(offset: number): number {
  const beyond = Math.ceil(Math.max(0, Math.abs(offset) - 1));
  return Math.max(MIN_POINTS, MAX_POINTS - beyond * 10);
}

export const total = (points: readonly number[]): number => points.reduce((sum, value) => sum + value, 0);

const isScore = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_POINTS * STOPS;

/** いままでの、いちばん多い点。まだなければ 0 */
export const loadBest = (): number => load<number>(BEST_KEY, isScore, 0);

/** 1 回分の点を記録と比べ、多ければ覚える */
export function record(score: number): { readonly best: number; readonly isNew: boolean } {
  const before = loadBest();
  if (score <= before) return { best: before, isNew: false };
  // 保存できなくても、この回のあそびには影響しない
  if (!save(BEST_KEY, score)) console.warn('点の記録を保存できませんでした');
  return { best: score, isNew: true };
}
