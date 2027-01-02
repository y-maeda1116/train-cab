import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_PREFIX } from '../src/storage';
import { createVolumeControl, loadVolume, type Volume } from '../src/volume';

const store = (key: string, value: string) => localStorage.setItem(STORAGE_PREFIX + key, value);

beforeEach(() => localStorage.clear());

describe('loadVolume', () => {
  it('はじめは、ふつうの大きさ', () => {
    expect(loadVolume()).toBe(2);
  });

  it.each(['{broken', '4', '1.5', '"2"', 'null'])('保存データが %s でも、ふつうの大きさになる', (value) => {
    store('volume', value);
    expect(loadVolume()).toBe(2);
  });

  it('前の版で音を消していたら、消したままにする', () => {
    store('muted', 'true');
    expect(loadVolume()).toBe(0);
    store('volume', '3');
    expect(loadVolume()).toBe(3);
  });
});

describe('音の大きさを選ぶボタン', () => {
  const setup = () => {
    const onChange = vi.fn<(volume: Volume) => void>();
    const root = createVolumeControl(2, onChange);
    document.body.replaceChildren(root);
    const button = (label: string) => {
      const found = root.querySelector<HTMLElement>(`button[aria-label="${label}"]`);
      if (!found) throw new Error(`${label} がありません`);
      return found;
    };
    return { onChange, button, open: button('おとの おおきさ'), panel: () => root.querySelector<HTMLElement>('.levels') };
  };

  it('押すと 4 つのボタンが出て、選ぶと閉じ、大きさを覚える', () => {
    const { onChange, button, open, panel } = setup();
    expect(panel()?.hidden).toBe(true);
    open.click();
    expect(panel()?.hidden).toBe(false);
    button('ちいさい おと').click();
    expect(onChange).toHaveBeenCalledWith(1);
    expect(panel()?.hidden).toBe(true);
    expect(button('ちいさい おと').getAttribute('aria-pressed')).toBe('true');
    expect(button('ふつうの おと').getAttribute('aria-pressed')).toBe('false');
    expect(loadVolume()).toBe(1);
  });

  it('ほかの所を触るか、しばらく置いておくと閉じる', () => {
    vi.useFakeTimers();
    const { onChange, open, panel } = setup();
    open.click();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(panel()?.hidden).toBe(true);
    open.click();
    vi.runAllTimers();
    expect(panel()?.hidden).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
