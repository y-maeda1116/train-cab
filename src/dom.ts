/** 画面の部品を作る道具 */

const SVG = 'http://www.w3.org/2000/svg';

/** 要素を作る。文字は textContent で入れる */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attributes: Record<string, string> = {},
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

type Shape = readonly [string, Record<string, string>];

export function svg(viewBox: string, shapes: readonly Shape[]): SVGSVGElement {
  const root = document.createElementNS(SVG, 'svg');
  root.setAttribute('viewBox', viewBox);
  root.setAttribute('aria-hidden', 'true');
  for (const [tag, attributes] of shapes) {
    const shape = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
    root.append(shape);
  }
  return root;
}

/** 図形をまとめる。まとめて動かすときに使う */
export function group(className: string, shapes: readonly Shape[]): SVGGElement {
  const node = document.createElementNS(SVG, 'g');
  node.setAttribute('class', className);
  node.append(...svg('0 0 1 1', shapes).childNodes);
  return node;
}
