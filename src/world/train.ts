import { MeshBuilder } from '../gl/mesh';

/** すれ違う電車。色も形も、実在の車両をまねないオリジナル */

const CARS = 4;
const CAR_LENGTH = 19;
const GAP = 1;
const COLORS: readonly (readonly [number, number])[] = [
  [0x6cc08b, 0xfff6df],
  [0xf08a5d, 0xfdf3e3],
  [0x8f86d8, 0xf6f2ff],
];
const GLASS = 0x3d5563;

/** 先頭が手前（前後の位置 0）、うしろの車両は奥へのびる */
export function buildTrain(variant: number): MeshBuilder {
  const m = new MeshBuilder();
  const [main, cream] = COLORS[variant % COLORS.length] ?? [0x6cc08b, 0xfff6df];
  const half = 1.35;
  for (let car = 0; car < CARS; car++) {
    const z0 = car * (CAR_LENGTH + GAP);
    const z1 = z0 + CAR_LENGTH;
    m.box(-half + 0.15, half - 0.15, 0.1, 0.7, z0 + 1, z1 - 1, 0x555d63, { segments: 3 });
    m.box(-half, half, 0.6, 1.55, z0, z1, main, { segments: 3 });
    m.box(-half, half, 1.55, 3.35, z0, z1, cream, { segments: 3 });
    m.box(-half, half, 3.35, 3.6, z0, z1, main, { segments: 3 });
    m.box(-half + 0.25, half - 0.25, 3.6, 3.85, z0 + 0.3, z1 - 0.3, 0xb9c2c8, { segments: 3 });
    m.box(-0.8, 0.8, 3.85, 4.1, z0 + 7, z0 + 11, 0xd3d9dc);
    // 線路側の窓とドア
    const x = -half - 0.03;
    for (let i = 0; i < 4; i++) {
      const z = z0 + 1.1 + i * 4.6;
      m.panel([[x, 0.85, z], [x, 0.85, z + 1.3], [x, 3.1, z + 1.3], [x, 3.1, z]], 0xe3ddcc, [-1, 0, 0]);
      m.panel([[x - 0.02, 1.9, z + 0.2], [x - 0.02, 1.9, z + 1.1], [x - 0.02, 2.9, z + 1.1], [x - 0.02, 2.9, z + 0.2]], GLASS, [-1, 0, 0]);
      if (i < 3) m.panel([[x, 1.85, z + 1.7], [x, 1.85, z + 4.2], [x, 2.95, z + 4.2], [x, 2.95, z + 1.7]], GLASS, [-1, 0, 0]);
    }
    if (car % 2 === 1) {
      // パンタグラフ
      m.beam(-0.06, 0.06, [3.85, z0 + 14], [4.7, z0 + 15.2], 0.05, 0x5d666b);
      m.beam(-0.06, 0.06, [4.7, z0 + 15.2], [5.4, z0 + 14.2], 0.05, 0x5d666b);
      m.box(-0.7, 0.7, 5.36, 5.42, z0 + 14.1, z0 + 14.3, 0x5d666b, { bottom: true });
    }
  }
  // 先頭の顔
  const face = (x0: number, x1: number, y0: number, y1: number, z: number, color: number, glow = 0) =>
    m.polygon([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color, glow);
  face(-1.15, 1.15, 1.85, 3.2, -0.04, GLASS);
  face(-0.04, 0.04, 1.85, 3.2, -0.07, cream);
  for (const x of [-0.85, 0.85]) {
    face(x - 0.24, x + 0.24, 0.95, 1.3, -0.05, 0xffffff);
    face(x - 0.16, x + 0.16, 1.0, 1.25, -0.08, 0xfff3b0, 1);
  }
  m.box(-1.1, 1.1, 0.2, 0.6, -0.25, 0.4, 0x4b5359);
  return m;
}
