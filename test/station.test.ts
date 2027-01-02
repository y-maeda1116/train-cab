import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { stationAt, STATION_COUNT } from '../src/course';
import { activeCrossing } from '../src/crossing';
import { MAX_SPEED, stepSpeed } from '../src/drive';
import {
  ASSIST_AHEAD,
  distanceToMark,
  firstService,
  leverLimit,
  shouldBrake,
  stepService,
  type Phase,
  type Service,
} from '../src/station';

const DT = 1 / 60;

interface Run {
  service: Service;
  distance: number;
  speed: number;
  entered: Phase[];
}

/** lever の決め方に従って、着くまで（または seconds 秒まで）走らせる */
function drive(
  from: { service: Service; distance: number },
  lever: (ahead: number, speed: number) => number,
  seconds = 90,
  until: Phase = 'arrive',
): Run {
  let { service, distance } = from;
  let speed = 0;
  const entered: Phase[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const wanted = lever(distanceToMark(service, distance), speed);
    const before = speed;
    speed = stepSpeed(speed, Math.min(wanted, leverLimit(service, distance)), DT);
    distance += ((before + speed) / 2) * DT;
    const step = stepService(service, distance, speed, DT);
    service = step.service;
    if (step.entered) entered.push(step.entered);
    if (step.entered === until) break;
  }
  return { service, distance, speed, entered };
}

const start = { service: firstService, distance: 0 };

describe('えきにとまる', () => {
  it('レバーを下げ忘れても、ホームに止まって「とうちゃく」になる', () => {
    const run = drive(start, () => 1);
    expect(run.entered).toEqual(['arrive']);
    expect(run.speed).toBe(0);
    expect(run.service.perfect).toBe(false);
    const over = -distanceToMark(run.service, run.distance);
    expect(over).toBeGreaterThan(4);
    // ホームの端（停止位置の 12m 先）を越えない
    expect(over).toBeLessThan(11);
  });

  it('黄色い線のところでレバーを下げると「ぴったり」になる', () => {
    expect(drive(start, (ahead) => (ahead > 2 ? 1 : 0)).service.perfect).toBe(true);
    // 少し早くても、少し遅くても取れる
    expect(drive(start, (ahead) => (ahead > 5 ? 1 : 0)).service.perfect).toBe(true);
    expect(drive(start, (ahead) => (ahead > 0 ? 1 : 0)).service.perfect).toBe(true);
  });

  it.each([0.2, 0.8, 1.6])('矢印の合図から %s 秒でレバーを下げれば「ぴったり」になる', (reaction) => {
    let seen = 0;
    const { mark } = stationAt(0);
    const run = drive(start, (ahead, speed) => {
      if (seen > 0 || shouldBrake(firstService, mark - ahead, speed)) seen += DT;
      return seen > reaction ? 0 : 1;
    });
    expect(run.service.perfect).toBe(true);
  });

  it('手前で止まっても、ホームに入っていれば「とうちゃく」になる', () => {
    const run = drive(start, (ahead) => (ahead > 50 ? 1 : 0));
    expect(run.entered).toEqual(['arrive']);
    expect(run.service.perfect).toBe(false);
  });

  it('駅より前で止まっても、また走れば着く', () => {
    const early = drive(start, (ahead) => (ahead > 250 ? 1 : 0), 60);
    expect(early.entered).toEqual([]);
    expect(early.speed).toBe(0);
    expect(drive(early, () => 1).entered).toEqual(['arrive']);
  });

  it('どこでレバーを上げ下げしても、走り続ければ、いつかは着く', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 1, maxLength: 12 }), (values) => {
        let t = 0;
        const run = drive(start, () => {
          t += DT;
          return values[Math.floor(t / 2)] ?? 0.6;
        }, 180);
        expect(run.entered).toEqual(['arrive']);
      }),
      { numRuns: 60 },
    );
  });

  it('ドアが開く → ベル → ドアが閉まる → 出発、と進み、その間は動かない', () => {
    const arrived = drive(start, () => 1);
    const cycle = drive(arrived, () => 1, 30, 'run');
    expect(cycle.entered).toEqual(['board', 'bell', 'close', 'run']);
    expect(cycle.distance).toBeCloseTo(arrived.distance, 5);
    expect(cycle.service.station).toBe(1);
    expect(cycle.service.perfect).toBe(false);
    // 出発したら、次の駅へ
    expect(drive(cycle, () => 1).service.station).toBe(1);
  });

  it('ひと回りしても、駅が続く', () => {
    let at: { service: Service; distance: number } = start;
    for (let i = 0; i <= STATION_COUNT; i++) {
      const arrived = drive(at, () => 1);
      expect(arrived.service.station).toBe(i);
      at = drive(arrived, () => 1, 30, 'run');
    }
  });

  it('駅から遠いときは、速さをおさえない', () => {
    const { mark } = stationAt(0);
    expect(leverLimit(firstService, mark - ASSIST_AHEAD - 1)).toBe(1);
    expect(leverLimit(firstService, mark) * MAX_SPEED).toBeLessThan(6);
  });
});

describe('駅の並び', () => {
  const numbers = Array.from({ length: STATION_COUNT * 2 }, (_, i) => i);

  it('順に並び、間がゆっくりになる距離より十分長い', () => {
    for (const n of numbers) {
      expect(stationAt(n + 1).mark - stationAt(n).mark).toBeGreaterThan(ASSIST_AHEAD * 2);
    }
  });

  it('駅に止まっている間、踏切が鳴らない', () => {
    for (const n of numbers) {
      for (const shift of [-70, 0, 11]) expect(activeCrossing(stationAt(n).mark + shift)).toBeNull();
    }
  });
});
