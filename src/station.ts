/** えきにとまるモードの進み方。画面に依存しない純粋な関数だけを置く */
import { stationAt } from './course';
import { MAX_SPEED, stoppingDistance } from './drive';

/** 停止位置からのずれがこの範囲なら「ぴったり」（m） */
export const PERFECT = 4;
/** 停止位置のこれより手前に止まったら、まだ着いていないとみなす（m） */
const ZONE_BEFORE = 70;
/** この距離から、電車がひとりでにゆっくりになる（m） */
export const ASSIST_AHEAD = 185;
/** 停止位置に着くときの速さ（m/s）。ここから自分で止めても、ぴったりに間に合う */
const ARRIVE_SPEED = 4.5;
const ASSIST_BRAKE = 1.5;
/** 停止位置をこれだけ過ぎたら、ひとりでに止まる（m） */
const AUTO_STOP = 4;

/** 合図を見てからレバーを下げるまでの時間の見込み（秒）。0.2〜1.6 秒なら「ぴったり」に収まる */
const REACTION = 0.6;

/** run=走っている、arrive=着いた、board=ドアが開いている、bell=発車のベル、close=ドアが閉まる */
export type Phase = 'run' | 'arrive' | 'board' | 'bell' | 'close';

const TIMELINE: Record<Exclude<Phase, 'run'>, { readonly seconds: number; readonly next: Phase }> = {
  arrive: { seconds: 1.8, next: 'board' },
  board: { seconds: 5, next: 'bell' },
  bell: { seconds: 3.4, next: 'close' },
  close: { seconds: 1.4, next: 'run' },
};

export interface Service {
  /** 次に止まる（または、いま止まっている）駅の番号 */
  readonly station: number;
  readonly phase: Phase;
  /** その段階に入ってからの時間（秒） */
  readonly time: number;
  /** いまの駅に、ぴったり止まれたか */
  readonly perfect: boolean;
}

export const firstService: Service = { station: 0, phase: 'run', time: 0, perfect: false };

/** 次の停止位置までの距離（m）。過ぎたら負 */
export const distanceToMark = (service: Service, distance: number): number =>
  stationAt(service.station).mark - distance;

/** 使えるレバーの上限（0〜1）。駅に近づくほど下がり、着いたら 0 になる */
export function leverLimit(service: Service, distance: number): number {
  if (service.phase !== 'run') return 0;
  const ahead = distanceToMark(service, distance);
  if (ahead > ASSIST_AHEAD) return 1;
  if (ahead < -AUTO_STOP) return 0;
  return Math.min(1, Math.sqrt(ARRIVE_SPEED ** 2 + 2 * ASSIST_BRAKE * Math.max(0, ahead)) / MAX_SPEED);
}

/** 「レバーを下げよう」の合図を出すか。合図を見て下げれば、ぴったりに止まれるころに出す */
export function shouldBrake(service: Service, distance: number, speed: number): boolean {
  if (service.phase !== 'run') return false;
  const ahead = distanceToMark(service, distance);
  return ahead < ASSIST_AHEAD && ahead <= stoppingDistance(speed) + speed * REACTION;
}

export interface ServiceStep {
  readonly service: Service;
  /** このコマで新しく入った段階。変わらなければ null */
  readonly entered: Phase | null;
}

export function stepService(service: Service, distance: number, speed: number, dt: number): ServiceStep {
  if (service.phase === 'run') {
    const ahead = distanceToMark(service, distance);
    if (speed > 0 || ahead > ZONE_BEFORE) return { service, entered: null };
    return {
      service: { ...service, phase: 'arrive', time: 0, perfect: Math.abs(ahead) <= PERFECT },
      entered: 'arrive',
    };
  }
  const time = service.time + dt;
  const { seconds, next } = TIMELINE[service.phase];
  if (time < seconds) return { service: { ...service, time }, entered: null };
  const station = next === 'run' ? service.station + 1 : service.station;
  return { service: { ...service, station, phase: next, time: 0 }, entered: next };
}
