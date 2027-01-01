import { MeshBuilder, type Point } from '../gl/mesh';
import { createRandom } from './random';

/** 空の地平線近くの色。遠くの景色もこの色に霞ませる */
export const HORIZON_COLOR = 0xdff1f7;

const RADIUS = 1200;

const around = (angle: number, y: number, r = RADIUS): Point => [Math.sin(angle) * r, y, Math.cos(angle) * r];

function mix(a: number, b: number, t: number): number {
  const channel = (shift: number) =>
    Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** 空・雲・遠くの山。電車をぐるりと囲む筒に描く */
export function buildSky(): MeshBuilder {
  const m = new MeshBuilder();
  const sides = 24;
  const bands = 14;
  const top = 1500;
  const ring = (y0: number, y1: number, color: number) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const b = ((i + 1) / sides) * Math.PI * 2;
      m.polygon([around(a, y0), around(b, y0), around(b, y1), around(a, y1)], color, 1);
    }
  };
  ring(-900, 30, HORIZON_COLOR);
  for (let i = 0; i < bands; i++) {
    const y = (t: number) => 30 + (top - 30) * t * t;
    ring(y(i / bands), y((i + 1) / bands), mix(HORIZON_COLOR, 0x58b4e6, Math.min(1, (i + 1) / (bands * 0.72))));
  }

  // 雲: 横に長い丸をいくつか重ねる
  const random = createRandom(20);
  for (let i = 0; i < 16; i++) {
    const angle = ((i + random() * 0.6) / 16) * Math.PI * 2;
    const y = 250 + random() * 330;
    const size = 0.7 + random() * 0.7;
    for (const [dx, dy, rx, ry] of [[-85, 0, 62, 27], [0, 13, 84, 46], [88, 2, 66, 30]] as const) {
      const points = Array.from({ length: 14 }, (_, k): Point => {
        const t = (k / 14) * Math.PI * 2;
        const flat = Math.sin(t) < 0 ? 0.45 : 1;
        return around(
          angle + ((dx + Math.cos(t) * rx) * size) / RADIUS,
          y + (dy + Math.sin(t) * ry * flat) * size,
          RADIUS - 20,
        );
      });
      m.polygon(points, 0xffffff, 1);
    }
  }

  // 山なみ: 奥ほどうすい色
  const steps = 96;
  for (const [height, wave, color] of [[105, 3, 0xbcdce8], [62, 7, 0xa5d0c4]] as const) {
    const ridge = (i: number) => {
      const t = (i / steps) * Math.PI * 2;
      return height * (1 + 0.38 * Math.sin(t * wave) + 0.24 * Math.sin(t * (wave * 2 + 1) + 1.7));
    };
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const b = ((i + 1) / steps) * Math.PI * 2;
      const r = RADIUS - 40;
      m.polygon([around(a, -60, r), around(b, -60, r), around(b, ridge(i + 1), r), around(a, ridge(i), r)], color, 1);
    }
  }
  return m;
}
