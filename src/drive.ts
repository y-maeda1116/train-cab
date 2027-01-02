/**
 * 電車の速さの計算。画面に依存しない純粋な関数だけを置く。
 * 本物の加速よりずっと速く反応させる（触ったらすぐ動いたと分かるようにするため）。
 */

/** いちばん速いときの速さ（m/s）。時速 86km くらい */
export const MAX_SPEED = 24;

const MAX_ACCEL = 3.5;
const MAX_BRAKE = 6;

/** lever（0=とまる 〜 1=いちばん速い）に合わせて、dt 秒後の速さを返す */
export function stepSpeed(speed: number, lever: number, dt: number): number {
  const target = Math.min(1, Math.max(0, lever)) * MAX_SPEED;
  const diff = target - speed;
  if (diff === 0) return target;
  // 目標に近づくほどゆるめて、かくんと止まらないようにする
  const rate =
    diff > 0 ? Math.min(MAX_ACCEL, 0.8 + diff * 0.9) : Math.max(-MAX_BRAKE, diff * 1.1 - 0.8);
  const next = speed + rate * dt;
  return diff > 0 ? Math.min(target, next) : Math.max(target, next);
}

/** いまの速さからレバーを「とまる」にしたとき、止まるまでに進む距離（m） */
export function stoppingDistance(speed: number): number {
  const dt = 0.05;
  let distance = 0;
  while (speed > 0) {
    const next = stepSpeed(speed, 0, dt);
    distance += ((speed + next) / 2) * dt;
    speed = next;
  }
  return distance;
}
