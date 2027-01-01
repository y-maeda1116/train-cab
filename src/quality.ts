/**
 * 描くのが追いつかない端末で、画面の細かさを自動で下げる。
 * 下げても速くならないとき（省電力で 30 コマに抑えられているときなど）は、元に戻してやめる。
 */

const SCALES: readonly number[] = [1, 0.8, 0.65, 0.5];
/** 何コマごとに見直すか */
const WINDOW = 50;
/** 1 コマの平均がこれより長ければ「追いついていない」とみなす（ミリ秒） */
const SLOW_MS = 20;
/** 下げたあと、この割合より速くなっていなければ効果なしとみなす */
const WORTH = 0.92;

export interface Quality {
  readonly level: number;
  readonly frames: number;
  readonly total: number;
  /** 下げる前の 1 コマの平均。まだ下げていなければ null */
  readonly before: number | null;
  readonly locked: boolean;
}

export const initialQuality: Quality = { level: 0, frames: 0, total: 0, before: null, locked: false };

export const qualityScale = (q: Quality): number => SCALES[q.level] ?? 1;

export function stepQuality(q: Quality, frameMs: number): Quality {
  if (q.locked) return q;
  // タブを戻した直後などの飛び抜けて長いコマは数えない
  if (frameMs > 250) return q;
  const frames = q.frames + 1;
  const total = q.total + frameMs;
  if (frames < WINDOW) return { ...q, frames, total };

  const average = total / frames;
  const fresh = { ...q, frames: 0, total: 0 };
  if (q.before !== null && average > q.before * WORTH) {
    return { ...fresh, level: Math.max(0, q.level - 1), locked: true };
  }
  if (average <= SLOW_MS) return { ...fresh, before: null };
  if (q.level >= SCALES.length - 1) return { ...fresh, locked: true };
  return { ...fresh, level: q.level + 1, before: average };
}
