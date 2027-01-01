import { dragLever, pressLever, releaseLever, type Grip } from './lever';

/**
 * 指の操作。小さな手で触ることを前提に、次のようにする。
 *
 * - レバーは、先に触った指だけを追う。あとから別の指や手のひらが当たっても動かない
 * - 警笛は、触っている指が 1 本でもある間だけ鳴る
 * - 拡大・スクロール・長押しメニューは起こさない（suppressGestures）
 */

const KEY_STEP = 0.2;

export interface Lever {
  readonly value: number;
  /** レバーを「とまる」に戻す。持っている指も、いったん離したことにする */
  reset(): void;
}

/** slot の上下の端の間を、レバーの 0〜1 とする */
export function bindLever(slot: HTMLElement, onChange: (value: number) => void): Lever {
  let value = 0;
  let pointer: number | null = null;
  let grip: Grip | null = null;

  const set = (next: number) => {
    if (next === value) return;
    value = next;
    onChange(value);
  };
  const position = (event: PointerEvent): number => {
    const rect = slot.getBoundingClientRect();
    // つまみの半分だけ内側を、動く範囲にする（style.css の --knob の半分）
    const inset = rect.height * 0.14;
    return Math.min(1, Math.max(0, (rect.bottom - inset - event.clientY) / (rect.height - inset * 2)));
  };

  slot.addEventListener('pointerdown', (event) => {
    if (pointer !== null) return;
    pointer = event.pointerId;
    slot.setPointerCapture(event.pointerId);
    const result = pressLever(value, position(event), event.timeStamp);
    grip = result.grip;
    set(result.value);
  });
  slot.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer || !grip) return;
    const result = dragLever(value, grip, position(event));
    grip = result.grip;
    set(result.value);
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId !== pointer || !grip) return;
    // 途中で取り上げられた指（pointercancel）では止めない
    if (event.type === 'pointerup') set(releaseLever(value, grip, event.timeStamp));
    pointer = null;
    grip = null;
  };
  slot.addEventListener('pointerup', release);
  slot.addEventListener('pointercancel', release);
  slot.addEventListener('lostpointercapture', release);

  slot.addEventListener('keydown', (event) => {
    const step = { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    set(Math.min(1, Math.max(0, Math.round((value + step) * 10) / 10)));
  });

  return {
    get value() {
      return value;
    },
    reset() {
      pointer = null;
      grip = null;
      set(0);
    },
  };
}

/** 押している間だけ on になるボタン */
export function bindHold(button: HTMLElement, onChange: (held: boolean) => void): void {
  const pointers = new Set<number>();
  let key = false;
  let held = false;
  const update = () => {
    const next = key || pointers.size > 0;
    if (next === held) return;
    held = next;
    onChange(held);
  };
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    pointers.add(event.pointerId);
    update();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    button.addEventListener(type, (event) => {
      pointers.delete(event.pointerId);
      update();
    });
  }
  button.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    key = true;
    update();
  });
  for (const type of ['keyup', 'blur'] as const) {
    button.addEventListener(type, () => {
      key = false;
      update();
    });
  }
}

/** ブラウザの拡大・スクロール・長押しメニューを止める。CSS の touch-action が効かない端末の分も補う */
export function suppressGestures(root: HTMLElement): void {
  const cancel = (event: Event) => {
    if (event.cancelable) event.preventDefault();
  };
  for (const type of ['contextmenu', 'dragstart', 'selectstart', 'gesturestart', 'dblclick']) {
    root.addEventListener(type, cancel);
  }
  root.addEventListener('touchmove', cancel, { passive: false });
}
