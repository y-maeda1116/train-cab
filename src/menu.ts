import { el } from './dom';
import { driveIcon, scoreIcon, stationIcon } from './icons';

/** station と score は同じように駅に止まる。score は、止まった所で点がつく */
export type Mode = 'drive' | 'station' | 'score';

export interface Menu {
  readonly root: HTMLElement;
  show(visible: boolean): void;
}

/** モードを選ぶ画面。絵だけでも選べるように、絵を大きくする */
export function createMenu(onSelect: (mode: Mode) => void): Menu {
  const choices = [
    ['drive', 'うんてん', driveIcon()],
    ['station', 'えきに とまる', stationIcon()],
    ['score', 'てんすう', scoreIcon()],
  ] as const;
  const root = el(
    'div',
    'menu',
    {},
    choices.map(([mode, label, icon]) => {
      const button = el('button', `choice ${mode}`, { type: 'button' }, [icon, el('span', '', {}, [label])]);
      button.addEventListener('click', () => onSelect(mode));
      return button;
    }),
  );
  return {
    root,
    show(visible) {
      root.hidden = !visible;
    },
  };
}
