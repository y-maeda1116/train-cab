import { el } from './dom';
import { soundIcon } from './icons';
import { load, save } from './storage';

/** 音の大きさ。0 は消音、2 がはじめの大きさ */
export type Volume = 0 | 1 | 2 | 3;

const LABELS: Record<Volume, string> = {
  0: 'おとを けす',
  1: 'ちいさい おと',
  2: 'ふつうの おと',
  3: 'おおきい おと',
};
const VOLUMES = [0, 1, 2, 3] as const satisfies readonly Volume[];
const KEY = 'volume';
/** 音を消すかどうかだけを覚えていた版のキー */
const OLD_MUTED_KEY = 'muted';
/** 選ばないまま置いておくと閉じるまでの時間（ミリ秒） */
const CLOSE_MS = 6000;

const isVolume = (value: unknown): value is Volume => VOLUMES.some((volume) => volume === value);
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

export const loadVolume = (): Volume => load<Volume>(KEY, isVolume, load<boolean>(OLD_MUTED_KEY, isBoolean, false) ? 0 : 2);

/**
 * 音の大きさを選ぶボタン。
 * 小さい指では細かいつまみを合わせにくいので、4 つの大きなボタンから選ぶ。
 */
export function createVolumeControl(initial: Volume, onChange: (volume: Volume) => void): HTMLElement {
  const open = el('button', 'sound', { type: 'button', 'aria-label': 'おとの おおきさ' });
  const choices = VOLUMES.map((volume) => {
    const button = el('button', 'level', { type: 'button', 'aria-label': LABELS[volume] }, [soundIcon(volume)]);
    button.addEventListener('click', () => {
      show(volume);
      toggle(false);
      onChange(volume);
      // 保存できなくても、この回のあそびには影響しない
      if (!save(KEY, volume)) console.warn('音の設定を保存できませんでした');
    });
    return button;
  });
  const panel = el('div', 'levels', { role: 'group', 'aria-label': 'おとの おおきさ' }, choices);
  const root = el('div', 'volume', {}, [open, panel]);

  let timer: number | undefined;
  const toggle = (visible: boolean) => {
    window.clearTimeout(timer);
    panel.hidden = !visible;
    open.setAttribute('aria-expanded', String(visible));
    if (visible) timer = window.setTimeout(() => toggle(false), CLOSE_MS);
  };
  const show = (volume: Volume) => {
    open.replaceChildren(soundIcon(volume));
    choices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === volume)));
  };
  show(initial);
  toggle(false);

  open.addEventListener('click', () => toggle(panel.hidden !== false));
  // ほかの所を触ったら閉じる。触った所のはたらき（レバーなど）は、そのまま効く
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!panel.hidden && event.target instanceof Node && !root.contains(event.target)) toggle(false);
    },
    { capture: true },
  );
  return root;
}
