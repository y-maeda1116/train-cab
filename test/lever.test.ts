import { describe, expect, it } from 'vitest';
import { dragLever, GO_POSITION, pressLever, releaseLever, snapLever } from '../src/lever';

describe('snapLever', () => {
  it('下のほうは「とまる」に吸い付く', () => {
    expect(snapLever(0.1)).toBe(0);
    expect(snapLever(Number.NaN)).toBe(0);
  });

  it('走るときは、遅すぎる位置にしない', () => {
    expect(snapLever(0.13)).toBe(0.2);
    expect(snapLever(0.5)).toBe(0.5);
    expect(snapLever(2)).toBe(1);
  });
});

describe('レバーの操作', () => {
  it('止まっているとき、つまみを触っただけで走り出し、離しても走り続ける', () => {
    const { value, grip } = pressLever(0, 0.05, 1000);
    expect(value).toBe(GO_POSITION);
    expect(releaseLever(value, grip, 1100)).toBe(GO_POSITION);
  });

  it('走っているとき、つまみをぽんと押すと止まる', () => {
    const { value, grip } = pressLever(0.7, 0.72, 1000);
    expect(value).toBe(0.7);
    expect(releaseLever(value, grip, 1100)).toBe(0);
  });

  it('走っているとき、つまみに指を置いたままにしても止まらない', () => {
    const { value, grip } = pressLever(0.7, 0.72, 1000);
    expect(releaseLever(value, grip, 3000)).toBe(0.7);
  });

  it('つまみ以外を触ると、そこへ動く', () => {
    expect(pressLever(0, 0.9, 0).value).toBe(0.9);
    expect(pressLever(1, 0.05, 0).value).toBe(0);
  });

  it('引っぱると指についてきて、離した所に残る', () => {
    const pressed = pressLever(0.7, 0.7, 0);
    const jitter = dragLever(pressed.value, pressed.grip, 0.72);
    expect(jitter.value).toBe(0.7);
    const dragged = dragLever(jitter.value, jitter.grip, 0.4);
    expect(dragged.value).toBe(0.4);
    const back = dragLever(dragged.value, dragged.grip, 0.7);
    expect(releaseLever(back.value, back.grip, 100)).toBe(0.7);
  });
});
