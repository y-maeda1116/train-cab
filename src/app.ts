import { jointsCrossed, TrainAudio } from './audio';
import { bindHold, bindLever, suppressGestures } from './controls';
import { CHUNK_LENGTH, curvature, placeAt } from './course';
import { bellVolume, quietCrossing, ROAD, stepCrossing } from './crossing';
import { el } from './dom';
import { MAX_SPEED, stepSpeed } from './drive';
import { homeIcon, hornIcon, meterFace, soundIcon } from './icons';
import { createMenu, type Mode } from './menu';
import { initialQuality, qualityScale, stepQuality } from './quality';
import { createResultView } from './result-view';
import { Scene } from './scene';
import { pointsFor, STOPS } from './score';
import { distanceToMark, firstService, leverLimit, shouldBrake, stepService } from './station';
import { createStationView } from './station-view';
import { load, save } from './storage';
import { initialTraffic, passingVolume, stepTraffic } from './traffic';

const MUTED_KEY = 'muted';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

/** それぞれのモードを始める場所（m）。駅に止まるモードは、最初の駅がすぐ来る所から始める */
const START: Record<Mode, number> = { drive: 0, station: 150, score: 150 };

/** 1 コマで進める時間の上限（秒）。引っかかったあとに、景色が飛ばないようにする */
const MAX_STEP = 0.1;
/** 開いた直後は読み込みで重いので、この間は画面の細かさを見直さない（ミリ秒） */
const SETTLE_MS = 1500;
/** 細かい画面の端末でも、これ以上は細かく描かない */
const MAX_PIXEL_RATIO = 2;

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
  const home = el('button', 'home', { type: 'button', 'aria-label': 'はじめに もどる' }, [homeIcon()]);
  const desk = el('div', 'desk', {}, [horn, meter, slot]);
  const stationView = createStationView();
  const app = el('main', 'cab', { 'aria-label': 'でんしゃの うんてんせき' }, [
    el('div', 'window', {}, [canvas, stationView.root]),
    desk,
    home,
    sound,
  ]);
  root.replaceChildren(app);
  suppressGestures(app);

  const lever = bindLever(slot, (value) => {
    slot.style.setProperty('--lever', String(value));
    slot.setAttribute('aria-valuenow', String(Math.round(value * 100)));
  });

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

  /** null は、モードを選んでいる間 */
  let mode: Mode | null = null;
  let speed = 0;
  let distance = 0;
  let heading = 0;
  let service = firstService;
  /** 点数モードで、駅ごとにもらった点 */
  let points: readonly number[] = [];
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

  /** はじめの場所に戻して、選んだモードを始める。null ならモードを選ぶ画面に戻る */
  const begin = (next: Mode | null) => {
    mode = next;
    speed = 0;
    distance = START[next ?? 'drive'];
    heading = 0;
    crossing = quietCrossing;
    traffic = initialTraffic;
    service = firstService;
    points = [];
    lever.reset();
    audio.hush();
    menu.show(next === null);
    desk.inert = next === null;
    home.hidden = next === null;
    result.hide();
    stationView.start(stopsAtStations() ? service : null, distance, next === 'score' ? 0 : null);
  };
  const stopsAtStations = () => mode === 'station' || mode === 'score';
  const menu = createMenu(begin);
  const result = createResultView(() => begin('score'));
  app.append(result.root, menu.root);
  home.addEventListener('click', () => begin(null));
  begin(null);

  /** 点数モードの終わり。さいごの駅に止まったまま、点を見せる */
  const finish = () => {
    desk.inert = true;
    stationView.start(null, distance, null);
    result.show(points);
    audio.announce('arrive', true);
  };

  /** 駅に止まるモードを、1 コマ進める */
  const serve = (dt: number) => {
    const finished = points.length === STOPS && service.phase === 'bell';
    if (finished) return;
    const { service: next, entered } = stepService(service, distance, speed, dt);
    service = next;
    if (entered === 'arrive') {
      lever.reset();
      if (mode === 'score') points = [...points, pointsFor(distanceToMark(service, distance))];
    }
    if (entered === 'bell' && points.length === STOPS) {
      finish();
      return;
    }
    if (entered !== null) {
      audio.announce(entered, service.perfect);
      stationView.enter(service, distance, points);
    }
    stationView.move(distance);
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
    const limit = mode === null ? 0 : stopsAtStations() ? leverLimit(service, distance) : 1;
    speed = stepSpeed(speed, Math.min(lever.value, limit), dt);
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
    if (stopsAtStations()) serve(dt);
    app.classList.toggle('waiting', limit > 0 && lever.value === 0);
    app.classList.toggle('braking', stopsAtStations() && lever.value > 0 && shouldBrake(service, distance, speed));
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
