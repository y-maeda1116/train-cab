import { stationAt } from './course';
import { el, group, svg } from './dom';
import { starIcon } from './icons';
import { total } from './score';
import { distanceToMark, type Phase, type Service } from './station';

/** えきにとまるモードの表示: 次の駅までの道のりと、止まったときのドアのカード */

const TITLES: Record<Exclude<Phase, 'run'>, string> = {
  arrive: 'とうちゃく',
  board: 'とうちゃく',
  bell: 'でんしゃが でるよ',
  close: 'どあが しまるよ',
};
/** 「しゅっぱつ」を出しておく時間（ミリ秒） */
const DEPART_MS = 2600;

const eyes = [
  ['circle', { cx: '-3.5', cy: '-1', r: '1.3', fill: '#37474f' }],
  ['circle', { cx: '3.5', cy: '-1', r: '1.3', fill: '#37474f' }],
] as const;

/** 乗ってくるお客さん。足もとのまん中が (0, 34) */
const passengers = () => [
  group('passenger bear', [
    ['circle', { cx: '-7', cy: '-9', r: '4', fill: '#b98356' }],
    ['circle', { cx: '7', cy: '-9', r: '4', fill: '#b98356' }],
    ['rect', { x: '-8', y: '8', width: '16', height: '26', rx: '7', fill: '#4f9fd0' }],
    ['circle', { cx: '0', cy: '0', r: '11', fill: '#c9925f' }],
    ['ellipse', { cx: '0', cy: '4', rx: '4.5', ry: '3.4', fill: '#f3dcbd' }],
    ...eyes,
  ]),
  group('passenger rabbit', [
    ['ellipse', { cx: '-4', cy: '-15', rx: '3', ry: '9', fill: '#ffffff', stroke: '#e3d8d3' }],
    ['ellipse', { cx: '4', cy: '-15', rx: '3', ry: '9', fill: '#ffffff', stroke: '#e3d8d3' }],
    ['rect', { x: '-7', y: '8', width: '14', height: '26', rx: '6', fill: '#ef8fa3' }],
    ['circle', { cx: '0', cy: '0', r: '10', fill: '#ffffff', stroke: '#e3d8d3' }],
    ['circle', { cx: '0', cy: '3.5', r: '1.5', fill: '#ef8fa3' }],
    ...eyes,
  ]),
  group('passenger chick', [
    ['rect', { x: '-7', y: '14', width: '14', height: '20', rx: '6', fill: '#7cc4a0' }],
    ['circle', { cx: '0', cy: '8', r: '10', fill: '#ffd95c' }],
    ['path', { d: 'M-3 11h6l-3 4z', fill: '#f08a3c' }],
    ['circle', { cx: '-3.5', cy: '7', r: '1.3', fill: '#37474f' }],
    ['circle', { cx: '3.5', cy: '7', r: '1.3', fill: '#37474f' }],
  ]),
];

const leaf = (side: 'left' | 'right') =>
  group(`leaf ${side}`, [
    ['rect', { x: side === 'left' ? '72' : '100', y: '20', width: '28', height: '74', fill: '#e9e3d2', stroke: '#9aa5a9' }],
    ['rect', { x: side === 'left' ? '77' : '105', y: '28', width: '18', height: '30', rx: '3', fill: '#8ec3dc' }],
  ]);

/** 電車のドアを、ホームから見た絵 */
function doorScene(): SVGSVGElement {
  const scene = svg('0 0 200 112', [
    ['rect', { x: '0', y: '0', width: '200', height: '112', fill: '#cfe8f2' }],
    ['rect', { x: '0', y: '10', width: '200', height: '86', fill: '#fffaf0' }],
    ['rect', { x: '0', y: '10', width: '200', height: '6', fill: '#3f8fd0' }],
    ['rect', { x: '0', y: '66', width: '200', height: '30', fill: '#3f8fd0' }],
    ['rect', { x: '0', y: '66', width: '200', height: '5', fill: '#ffd35c' }],
    ['rect', { x: '8', y: '26', width: '50', height: '32', rx: '5', fill: '#8ec3dc' }],
    ['rect', { x: '142', y: '26', width: '50', height: '32', rx: '5', fill: '#8ec3dc' }],
    ['rect', { x: '72', y: '20', width: '56', height: '76', fill: '#ffe3a6' }],
  ]);
  scene.append(
    leaf('left'),
    leaf('right'),
    group('', [
      // 開いたドアを、車体の中にしまったように見せる
      ['rect', { x: '40', y: '16', width: '32', height: '50', fill: '#fffaf0' }],
      ['rect', { x: '40', y: '66', width: '32', height: '30', fill: '#3f8fd0' }],
      ['rect', { x: '40', y: '66', width: '32', height: '5', fill: '#ffd35c' }],
      ['rect', { x: '128', y: '16', width: '32', height: '50', fill: '#fffaf0' }],
      ['rect', { x: '128', y: '66', width: '32', height: '30', fill: '#3f8fd0' }],
      ['rect', { x: '128', y: '66', width: '32', height: '5', fill: '#ffd35c' }],
      ['path', { d: 'M8 31a5 5 0 0 1 5-5h40a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5z', fill: '#8ec3dc' }],
      ['path', { d: 'M142 31a5 5 0 0 1 5-5h40a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5h-40a5 5 0 0 1-5-5z', fill: '#8ec3dc' }],
      ['rect', { x: '0', y: '94', width: '200', height: '18', fill: '#cfcabd' }],
      ['rect', { x: '0', y: '97', width: '200', height: '4', fill: '#ffcf3f' }],
    ]),
    ...passengers(),
  );
  return scene;
}

export interface StationView {
  readonly root: HTMLElement;
  /** モードを始める。service が null なら何も出さない。score は点数モードのときの点で、ほかは null */
  start(service: Service | null, distance: number, score: number | null): void;
  /** 新しい段階に入った。points は点数モードで、駅ごとにもらった点 */
  enter(service: Service, distance: number, points: readonly number[]): void;
  /** 走った分だけ、道のりの電車を進める */
  move(distance: number): void;
}

export function createStationView(): StationView {
  const label = el('p', 'next-name', { role: 'status' });
  const trip = el('div', 'trip', {}, [el('i', 'trip-train'), el('i', 'trip-goal')]);
  const sum = el('p', 'sum');
  const next = el('div', 'next', {}, [el('div', 'next-row', {}, [label, sum]), trip]);

  const title = el('span', 'arrival-title');
  const gained = el('strong', 'gained');
  const name = el('p', 'arrival-name');
  const stars = el('div', 'stars', { role: 'img', 'aria-label': 'ぴったり' }, [starIcon(), starIcon(), starIcon()]);
  const card = el('div', 'arrival', { role: 'status' }, [stars, el('p', 'arrival-head', {}, [title, gained]), doorScene(), name]);
  const root = el('div', 'service', {}, [next, card]);

  let current: Service | null = null;
  let length = 1;
  let shown = -1;
  let timer: number | undefined;

  const move = (distance: number) => {
    if (!current) return;
    const progress = Math.min(1, Math.max(0, 1 - distanceToMark(current, distance) / length));
    const rounded = Math.round(progress * 200) / 200;
    if (rounded === shown) return;
    shown = rounded;
    trip.style.setProperty('--progress', String(rounded));
  };
  const showNext = (service: Service) => {
    label.textContent = `つぎは ${stationAt(service.station).name}`;
  };
  const head = (service: Service, distance: number) => {
    current = service;
    length = Math.max(1, distanceToMark(service, distance));
    move(distance);
  };

  return {
    root,
    move,
    start(service, distance, score) {
      window.clearTimeout(timer);
      current = null;
      root.hidden = service === null;
      card.hidden = true;
      next.hidden = false;
      sum.hidden = score === null;
      sum.textContent = `${score ?? 0}てん`;
      if (!service) return;
      head(service, distance);
      showNext(service);
    },
    enter(service, distance, points) {
      window.clearTimeout(timer);
      sum.textContent = `${total(points)}てん`;
      if (service.phase === 'run') {
        card.hidden = true;
        next.hidden = false;
        label.textContent = 'しゅっぱつ しんこう';
        head(service, distance);
        timer = window.setTimeout(() => showNext(service), DEPART_MS);
        return;
      }
      card.hidden = false;
      next.hidden = true;
      card.dataset.phase = service.phase;
      stars.hidden = !service.perfect;
      const arrived = service.phase === 'arrive' || service.phase === 'board';
      title.textContent = arrived && service.perfect ? 'ぴったり とうちゃく' : TITLES[service.phase];
      const latest = points.at(-1);
      gained.hidden = !arrived || latest === undefined;
      gained.textContent = `${latest ?? 0}てん`;
      name.textContent = stationAt(service.station).name;
    },
  };
}
