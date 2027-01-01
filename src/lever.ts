/**
 * レバーの動き。位置は 0（いちばん下=とまる）〜 1（いちばん上=いちばん速い）。
 *
 * - つまみ以外の所を触ったら、そこまでレバーが動く
 * - 止まっているときは、つまみを触っただけで走り出す
 * - 走っているときに、つまみをぽんと押すと止まる（指を置いたままなら何も起きない）
 */

/** つまみを触って走り出すときの位置 */
export const GO_POSITION = 0.7;
/** これより下は「とまる」に吸い付ける。下まで引ききれなくても止まれる */
const STOP_ZONE = 0.12;
/** 走るときのいちばん遅い位置。動いているか分からないほど遅くしない */
const MIN_RUN = 0.2;
/** つまみの大きさ（位置の幅。片側） */
const KNOB_REACH = 0.16;
/** これより動いたら「ひっぱった」とみなす */
const DRAG_START = 0.04;
/** これより短く離したら「ぽんと押した」とみなす（ミリ秒） */
const TAP_MS = 400;

export interface Grip {
  readonly startPos: number;
  readonly startTime: number;
  readonly dragging: boolean;
  /** 離したときに止めるか（走っているときに、つまみを触り始めた） */
  readonly stopOnTap: boolean;
}

export interface LeverResult {
  readonly value: number;
  readonly grip: Grip;
}

/** 指の位置を、使うレバーの値にする */
export function snapLever(pos: number): number {
  if (!(pos > STOP_ZONE)) return 0;
  return Math.min(1, Math.max(MIN_RUN, pos));
}

export function pressLever(value: number, pos: number, time: number): LeverResult {
  const onKnob = Math.abs(pos - value) <= KNOB_REACH;
  const grip = { startPos: pos, startTime: time, dragging: !onKnob, stopOnTap: onKnob && value > 0 };
  if (!onKnob) return { value: snapLever(pos), grip };
  return { value: value === 0 ? GO_POSITION : value, grip };
}

export function dragLever(value: number, grip: Grip, pos: number): LeverResult {
  if (!grip.dragging && Math.abs(pos - grip.startPos) < DRAG_START) return { value, grip };
  return { value: snapLever(pos), grip: { ...grip, dragging: true } };
}

export function releaseLever(value: number, grip: Grip, time: number): number {
  const tapped = !grip.dragging && time - grip.startTime <= TAP_MS;
  return tapped && grip.stopOnTap ? 0 : value;
}
