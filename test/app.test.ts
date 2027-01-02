import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp } from '../src/app';
import { createMenu } from '../src/menu';

function mount(): HTMLElement {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  mountApp(root);
  return root;
}

// jsdom は WebGL を持たない。描けない端末での動きと、ボタンの動きを確かめる（描画は e2e で確かめる）
describe('mountApp', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('描けない端末では、ひらがなで知らせる', () => {
    expect(mount().querySelector('[role="alert"]')?.textContent).toContain('うごかないよ');
  });

  it('画面に出す文字は、ひらがなだけ', () => {
    const shown = mount().textContent + createMenu(() => undefined).root.textContent;
    expect(shown).toContain('えきに とまる');
    expect(shown).toMatch(/^[\p{Script=Hiragana}。、\s]+$/u);
  });
});
