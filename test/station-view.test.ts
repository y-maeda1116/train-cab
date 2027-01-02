import { describe, expect, it, vi } from 'vitest';
import { STATION_COUNT, stationAt } from '../src/course';
import { firstService, type Phase } from '../src/station';
import { createStationView } from '../src/station-view';

const HIRAGANA = /^[\p{Script=Hiragana}\s\d]+$/u;

describe('駅の表示', () => {
  const view = createStationView();
  const card = () => view.root.querySelector<HTMLElement>('.arrival');
  const stars = () => view.root.querySelector<HTMLElement>('.stars');

  it('次の駅の名前を出し、止まるとカードに替わり、出発すると次の駅になる', () => {
    vi.useFakeTimers();
    view.start(firstService, 0, null);
    expect(view.root.textContent).toContain(`つぎは ${stationAt(0).name}`);
    expect(card()?.hidden).toBe(true);

    view.enter({ ...firstService, phase: 'arrive', perfect: true }, 0, []);
    expect(card()?.hidden).toBe(false);
    expect(stars()?.hidden).toBe(false);

    view.enter({ ...firstService, station: 1 }, stationAt(0).mark, []);
    expect(card()?.hidden).toBe(true);
    vi.runAllTimers();
    expect(view.root.textContent).toContain(`つぎは ${stationAt(1).name}`);
    vi.useRealTimers();
  });

  it('ぴったりでなければ、星を出さないだけで「とうちゃく」は出る', () => {
    view.enter({ ...firstService, phase: 'arrive' }, 0, []);
    expect(stars()?.hidden).toBe(true);
    expect(card()?.textContent).toContain('とうちゃく');
  });

  it('点数モードのときだけ、もらった点と合計を出す', () => {
    const gained = () => view.root.querySelector<HTMLElement>('.gained');
    const sum = () => view.root.querySelector<HTMLElement>('.sum');
    view.start(firstService, 0, null);
    view.enter({ ...firstService, phase: 'arrive' }, 0, []);
    expect(gained()?.hidden).toBe(true);
    expect(sum()?.hidden).toBe(true);

    view.start(firstService, 0, 0);
    expect(sum()?.textContent).toBe('0てん');
    view.enter({ ...firstService, phase: 'arrive' }, 0, [100, 70]);
    expect(gained()?.hidden).toBe(false);
    expect(gained()?.textContent).toBe('70てん');
    expect(sum()?.textContent).toBe('170てん');
    view.enter({ ...firstService, phase: 'bell' }, 0, [100, 70]);
    expect(gained()?.hidden).toBe(true);
  });

  it('出す文字は、どの段階でも、ひらがなと数字だけ', () => {
    for (let station = 0; station < STATION_COUNT; station++) {
      for (const phase of ['arrive', 'board', 'bell', 'close', 'run'] as const satisfies readonly Phase[]) {
        view.enter({ ...firstService, station, phase }, 0, [90]);
        expect(view.root.textContent).toMatch(HIRAGANA);
      }
    }
  });
});
