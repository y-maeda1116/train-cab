import { jointsCrossed, TrainAudio } from './audio';
import { bindHold, bindLever, suppressGestures } from './controls';
import { CHUNK_LENGTH, curvature, placeAt } from './course';
import { bellVolume, quietCrossing, ROAD, stepCrossing } from './crossing';
import { MAX_SPEED, stepSpeed } from './drive';
import { initialQuality, qualityScale, stepQuality } from './quality';
import { Scene } from './scene';
import { load, save } from './storage';
import { initialTraffic, passingVolume, stepTraffic } from './traffic';

const MUTED_KEY = 'muted';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

/** 1 コマで進める時間の上限（秒）。引っかかったあとに、景色が飛ばないようにする */
const MAX_STEP = 0.1;
/** 開いた直後は読み込みで重いので、この間は画面の細かさを見直さない（ミリ秒） */
const SETTLE_MS = 1500;
/** 細かい画面の端末でも、これ以上は細かく描かない */
const MAX_PIXEL_RATIO = 2;

const SVG = 'http://www.w3.org/2000/svg';

/** 要素を作る。文字は textContent で入れる */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attributes: Record<string, string> = {},
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function svg(viewBox: string, shapes: readonly (readonly [string, Record<string, string>])[]): SVGSVGElement {
  const root = document.createElementNS(SVG, 'svg');
  root.setAttribute('viewBox', viewBox);
  root.setAttribute('aria-hidden', 'true');
  for (const [tag, attributes] of shapes) {
    const shape = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
    root.append(shape);
  }
  return root;
}

const hornIcon = () =>
  svg('0 6 70 48', [
    // ゴムの玉がついたラッパ。音を消すボタン（スピーカー）と見分けがつく形にする
    ['circle', { class: 'bulb', cx: '13', cy: '40', r: '10' }],
    ['path', { class: 'fill', d: 'M21 36L40 29L48 14L56 45L43 38L24 43z' }],
    ['path', { class: 'line', d: 'M56 12l4-5M60 22l5-2' }],
  ]);

const soundIcon = () =>
  svg('0 0 64 64', [
    ['path', { class: 'fill', d: 'M8 24h11l15-13v42L19 40H8z' }],
    ['path', { class: 'line on', d: 'M43 23q7 9 0 18M50 15q14 17 0 34' }],
    ['path', { class: 'line off', d: 'M43 24l16 16M59 24L43 40' }],
  ]);

const ARC = 'M14 62A42 42 0 0 1 98 62';
const meterFace = () =>
  svg('0 0 112 74', [
    ['path', { class: 'dial', d: 'M4 70a52 52 0 0 1 104 0z' }],
    ['path', { class: 'zone slow', d: ARC, pathLength: '100' }],
    ['path', { class: 'zone middle', d: ARC, pathLength: '100' }],
    ['path', { class: 'zone fast', d: ARC, pathLength: '100' }],
    ['path', { class: 'needle', d: 'M52 62L56 24L60 62z' }],
    ['circle', { class: 'hub', cx: '56', cy: '62', r: '7' }],
  ]);

export function mountApp(root: HTMLElement): void {
  let muted = load<boolean>(MUTED_KEY, isBoolean, false);
  const audio = new TrainAudio(muted);

  const canvas = el('canvas', 'view', { 'aria-hidden': 'true' });
  const horn = el('button', 'horn', { type: 'button', 'aria-label': 'けいてき' }, [hornIcon()]);
  const needleBox = meterFace();
  const meter = el(
    'div',
    'meter',
    { role: 'meter', 'aria-label': 'はやさ', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' },
    [needleBox],
  );
  const knob = el('div', 'knob');
  const slot = el(
    'div',
    'lever',
    {
      role: 'slider',
      tabindex: '0',
      'aria-label': 'レバー',
      'aria-orientation': 'vertical',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    },
    [el('span', 'go', {}, ['すすむ']), el('span', 'stop', {}, ['とまる']), el('div', 'hint'), knob],
  );
  const sound = el('button', 'sound', { type: 'button' }, [soundIcon()]);
  const desk = el('div', 'desk', {}, [horn, meter, slot]);
  const app = el('main', 'cab', { 'aria-label': 'でんしゃの うんてんせき' }, [
    el('div', 'window', {}, [canvas]),
    desk,
    sound,
  ]);
  root.replaceChildren(app);
  suppressGestures(app);

  const lever = bindLever(slot, (value) => {
    slot.style.setProperty('--lever', String(value));
    slot.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    app.classList.toggle('waiting', value === 0);
  });
  app.classList.add('waiting');

  bindHold(horn, (held) => {
    horn.classList.toggle('held', held);
    if (held) {
      audio.unlock();
      audio.hornDown();
    } else {
      audio.hornUp();
    }
  });

  const showMuted = () => {
    sound.classList.toggle('muted', muted);
    sound.setAttribute('aria-label', muted ? 'おとを だす' : 'おとを けす');
  };
  showMuted();
  sound.addEventListener('click', () => {
    muted = !muted;
    audio.setMuted(muted);
    showMuted();
    // 保存できなくても、この回のあそびには影響しない
    if (!save(MUTED_KEY, muted)) console.warn('音の設定を保存できませんでした');
  });

  // 指を下ろしたときに鳴らせる端末と、離したときに鳴らせる端末がある
  for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) {
    app.addEventListener(type, () => audio.unlock(), { capture: true });
  }

  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) {
    app.append(el('p', 'sorry', { role: 'alert' }, ['ごめんね。この がめんでは うごかないよ。']));
    return;
  }

  let scene: Scene | null = new Scene(gl);
  let quality = initialQuality;

  const resize = () => {
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1) * qualityScale(quality);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  };
  resize();
  new ResizeObserver(resize).observe(canvas);

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    scene = null;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    scene = new Scene(gl);
  });

  let speed = 0;
  let distance = 0;
  let heading = 0;
  let crossing = quietCrossing;
  let traffic = initialTraffic;
  let dark = 0;
  let last: number | null = null;
  let startedAt: number | null = null;
  let shownSpeed = -1;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  const showSpeed = () => {
    const percent = Math.round((speed / MAX_SPEED) * 1000) / 10;
    if (percent === shownSpeed) return;
    shownSpeed = percent;
    meter.style.setProperty('--speed', String(percent / 100));
    meter.setAttribute('aria-valuenow', String(Math.round(percent)));
  };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const elapsed = last === null ? 0 : now - last;
    last = now;
    startedAt ??= now;
    if (elapsed > 0 && now - startedAt > SETTLE_MS) {
      const next = stepQuality(quality, elapsed);
      const changed = next.level !== quality.level;
      quality = next;
      if (changed) resize();
    }

    const dt = Math.min(MAX_STEP, elapsed / 1000);
    const before = speed;
    speed = stepSpeed(speed, lever.value, dt);
    const moved = ((before + speed) / 2) * dt;
    heading += curvature(distance + moved / 2) * moved;
    const joints = jointsCrossed(distance, distance + moved);
    distance += moved;

    const place = placeAt(distance);
    // 目がなれるように、明るさは少しずつ変える
    dark = place === 'tunnel' ? Math.min(1, dark + dt * 2) : Math.max(0, dark - dt * 2);
    app.classList.toggle('inside', place === 'tunnel');

    const step = stepCrossing(crossing, distance, dt);
    crossing = step.crossing;
    if (step.strike && crossing.index !== null) {
      const ahead = crossing.index * CHUNK_LENGTH + ROAD - distance;
      audio.bell(bellVolume(ahead), ahead >= 0 ? speed : -speed);
    }
    traffic = stepTraffic(traffic, speed, dt, Math.random);

    audio.update({
      speed,
      power: speed > before ? 1 : 0,
      joints,
      place,
      passing: passingVolume(traffic.train),
    });
    if (before > 0 && speed === 0) audio.hiss();
    showSpeed();

    const sway = still.matches ? 0 : Math.sin(distance / 9) * 0.025 * (speed / MAX_SPEED);
    scene?.render({ distance, heading, sway, crossing, train: traffic.train, dark });
  };
  requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    last = null;
    if (document.hidden) audio.suspend();
    else audio.resume();
  });
}
