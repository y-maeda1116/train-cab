import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp } from '../src/app';
import { createMenu } from '../src/menu';
import { STORAGE_PREFIX } from '../src/storage';

function mount(): HTMLElement {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  mountApp(root);
  return root;
}

const soundButton = (root: HTMLElement): HTMLElement => {
  const button = root.querySelector<HTMLElement>('.sound');
  if (!button) throw new Error('音のボタンがありません');
  return button;
};

// jsdom は WebGL を持たない。描けない端末での動きと、ボタンの動きを確かめる（描画は e2e で確かめる）
describe('mountApp', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('描けない端末では、ひらがなで知らせる', () => {
    expect(mount().querySelector('[role="alert"]')?.textContent).toContain('うごかないよ');
  });

  it('音を消した設定を覚えておく', () => {
    soundButton(mount()).click();
    expect(localStorage.getItem(`${STORAGE_PREFIX}muted`)).toBe('true');
    expect(soundButton(mount()).getAttribute('aria-label')).toBe('おとを だす');
  });

  it('保存データが壊れていても起動し、音は出る設定になる', () => {
    localStorage.setItem(`${STORAGE_PREFIX}muted`, '{broken');
    expect(soundButton(mount()).getAttribute('aria-label')).toBe('おとを けす');
  });

  it('画面に出す文字は、ひらがなだけ', () => {
    const shown = mount().textContent + createMenu(() => undefined).root.textContent;
    expect(shown).toContain('えきに とまる');
    expect(shown).toMatch(/^[\p{Script=Hiragana}。、\s]+$/u);
  });
});
