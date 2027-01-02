import { el } from './dom';
import { starIcon } from './icons';
import { MAX_POINTS, record, total } from './score';

export interface ResultView {
  readonly root: HTMLElement;
  show(points: readonly number[]): void;
  hide(): void;
}

/** 点数モードで、さいごの駅に着いたあとに出す画面 */
export function createResultView(onAgain: () => void): ResultView {
  const stops = el('ul', 'result-stops');
  const sum = el('p', 'result-sum');
  const best = el('p', 'result-best');
  const again = el('button', 'again', { type: 'button' }, ['もう いっかい']);
  again.addEventListener('click', onAgain);
  const card = el('div', 'result-card', { role: 'status' }, [
    el('p', 'result-title', {}, ['しゅうてん']),
    stops,
    sum,
    best,
    again,
  ]);
  const root = el('div', 'result', {}, [card]);
  root.hidden = true;

  return {
    root,
    show(points) {
      stops.replaceChildren(
        ...points.map((value) => {
          const star = starIcon();
          // 点が多いほど、星が大きい
          star.style.setProperty('--size', String(0.45 + (0.55 * value) / MAX_POINTS));
          return el('li', '', {}, [star, el('span', '', {}, [String(value)])]);
        }),
      );
      const score = total(points);
      const { best: top, isNew } = record(score);
      sum.replaceChildren('ぜんぶで ', el('strong', '', {}, [String(score)]), 'てん');
      best.textContent = isNew ? 'しんきろく' : `いちばん ${top}てん`;
      best.classList.toggle('new', isNew);
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
    },
  };
}
