import { svg } from './dom';

/** ボタンなどの絵。すべてこのあそびのために描いたもの */

export const hornIcon = () =>
  svg('0 6 70 48', [
    // ゴムの玉がついたラッパ。音を消すボタン（スピーカー）と見分けがつく形にする
    ['circle', { class: 'bulb', cx: '13', cy: '40', r: '10' }],
    ['path', { class: 'fill', d: 'M21 36L40 29L48 14L56 45L43 38L24 43z' }],
    ['path', { class: 'line', d: 'M56 12l4-5M60 22l5-2' }],
  ]);

const WAVES = ['M39 26q5 6 0 12', 'M46 20q10 12 0 24', 'M53 14q15 18 0 36'];
/** スピーカー。波の数（1〜3）が音の大きさで、0 はばつ印 */
export const soundIcon = (level: number) =>
  svg('0 0 68 64', [
    ['path', { class: 'fill', d: 'M5 24h10l15-13v42L15 40H5z' }],
    level === 0
      ? ['path', { class: 'line off', d: 'M41 24l16 16M57 24L41 40' }]
      : ['path', { class: 'line', d: WAVES.slice(0, level).join('') }],
  ]);

const ARC = 'M14 62A42 42 0 0 1 98 62';
export const meterFace = () =>
  svg('0 0 112 74', [
    ['path', { class: 'dial', d: 'M4 70a52 52 0 0 1 104 0z' }],
    ['path', { class: 'zone slow', d: ARC, pathLength: '100' }],
    ['path', { class: 'zone middle', d: ARC, pathLength: '100' }],
    ['path', { class: 'zone fast', d: ARC, pathLength: '100' }],
    ['path', { class: 'needle', d: 'M52 62L56 24L60 62z' }],
    ['circle', { class: 'hub', cx: '56', cy: '62', r: '7' }],
  ]);

export const homeIcon = () =>
  svg('0 0 64 64', [['path', { class: 'fill', d: 'M32 9L6 32h8v22h13V39h10v15h13V32h8z' }]]);

const STAR = 'M50 6L63 36L95 39L71 60L78 92L50 75L22 92L29 60L5 39L37 36z';
export const starIcon = () => svg('0 0 100 98', [['path', { class: 'star', d: STAR }]]);

const trainFront = (x: number, y: number, scale: number) => {
  const at = { transform: `translate(${x} ${y}) scale(${scale})` };
  return [
    ['rect', { ...at, x: '0', y: '0', width: '60', height: '74', rx: '15', fill: '#3f8fd0' }],
    ['path', { ...at, d: 'M0 48h60v11a15 15 0 0 1-15 15H15A15 15 0 0 1 0 59z', fill: '#ffd35c' }],
    ['rect', { ...at, x: '7', y: '12', width: '46', height: '27', rx: '6', fill: '#37474f', stroke: '#fffdf6', 'stroke-width': '4' }],
    ['circle', { ...at, cx: '13', cy: '56', r: '5', fill: '#fffdf6' }],
    ['circle', { ...at, cx: '47', cy: '56', r: '5', fill: '#fffdf6' }],
  ] as const;
};

/** うんてんモード: 線路を走る電車 */
export const driveIcon = () =>
  svg('0 0 160 120', [
    ['rect', { width: '160', height: '120', fill: '#a9dcf2' }],
    ['path', { d: 'M0 74q40-26 80-8t80-10v64H0z', fill: '#9bcf6a' }],
    ['path', { d: 'M62 78h36l34 42H28z', fill: '#b7a999' }],
    ['path', { d: 'M66 78h6l-18 42H42zM88 78h6l24 42h-12z', fill: '#eef2f5' }],
    ...trainFront(50, 20, 1),
  ]);

/** えきにとまるモード: ホームに着いた電車と、星 */
export const stationIcon = () =>
  svg('0 0 160 120', [
    ['rect', { width: '160', height: '120', fill: '#ffe9c7' }],
    ['rect', { x: '0', y: '100', width: '160', height: '20', fill: '#b7a999' }],
    ['rect', { x: '0', y: '82', width: '76', height: '38', fill: '#cfcabd' }],
    ['rect', { x: '64', y: '82', width: '8', height: '6', fill: '#ffcf3f' }],
    ['rect', { x: '0', y: '14', width: '80', height: '11', rx: '3', fill: '#e58a5c' }],
    ['rect', { x: '34', y: '25', width: '6', height: '57', fill: '#fffdf6' }],
    ['rect', { x: '6', y: '66', width: '24', height: '6', rx: '2', fill: '#5fa8c4' }],
    ...trainFront(88, 32, 0.95),
    ['path', { transform: 'translate(112 2) scale(.4)', class: 'star', d: STAR }],
  ]);
