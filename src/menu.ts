import { el } from './dom';
import { driveIcon, stationIcon } from './icons';

export type Mode = 'drive' | 'station';

export interface Menu {
  readonly root: HTMLElement;
  show(visible: boolean): void;
}

/** モードを選ぶ画面。絵だけでも選べるように、絵を大きくする */
export function createMenu(onSelect: (mode: Mode) => void): Menu {
  const choices = [
    ['drive', 'うんてん', driveIcon()],
    ['station', 'えきに とまる', stationIcon()],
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
