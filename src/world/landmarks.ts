import { CHUNK_LENGTH, PORTAL } from '../course';
import { ROAD } from '../crossing';
import { MeshBuilder, type Point } from '../gl/mesh';
import {
  addConifer,
  addGround,
  addHouse,
  addTree,
  EDGE,
  GROUND,
  OTHER_TRACK,
  OVERLAP,
  pick,
  PINES,
  type Random,
} from './scenery';

/** 特別な景色（海・踏切・鉄橋・トンネル）の部品 */

const L = CHUNK_LENGTH;
/** 2 本の線路のまん中 */
const MIDDLE = OTHER_TRACK / 2;

// ---- 海 ----

const SEA = -3.1;
/** 沖へいくほど、空の地平線近くの色に近づける */
const WATER: readonly (readonly [number, number])[] = [
  [26, 0x7fd9dc],
  [40, 0x55c3d8],
  [75, 0x45aed3],
  [140, 0x5fb8da],
  [230, 0x86cae3],
  [330, 0xb3deec],
];

function addSailboat(m: MeshBuilder, x: number, z: number, size: number, color: number): void {
  m.box(x - size * 0.3, x + size * 0.3, SEA, SEA + size * 0.28, z - size, z + size, color);
  for (const out of [1, -1] as const) {
    m.panel([[x, SEA + size * 0.4, z - size * 0.7], [x, SEA + size * 0.4, z + size * 0.9], [x, SEA + size * 2.9, z]], 0xffffff, [out, 0, 0], 0.5);
  }
  // 手前からも見えるよう、もう 1 枚の帆を横向きに張る
  m.panel([[x - size * 0.8, SEA + size * 0.4, z], [x + size * 0.8, SEA + size * 0.4, z], [x, SEA + size * 2.7, z]], 0xfff3dc, [0, 0, -1], 0.5);
}

export function buildSea(random: Random, variant: number): MeshBuilder {
  const m = new MeshBuilder();
  // 右は陸、左は海
  addGround(m, 0xb5d48a, -5);
  const road = OTHER_TRACK + 8.5;
  m.floor(road - 2.3, road + 2.3, GROUND + 0.04, 0, L + OVERLAP, 0x9fa4a8, 6);
  for (let i = 0; i < 2; i++) {
    const z = (i + 0.5) * (L / 2);
    if (random() < 0.5) addHouse(m, random, OTHER_TRACK + 18 + random() * 3, z, -1);
    else addTree(m, random, OTHER_TRACK + 15 + random() * 4, z, 3 + random());
  }
  for (let i = 0; i < 8; i++) {
    addConifer(m, OTHER_TRACK + 32 + random() * 40, GROUND, random() * L, 6 + random() * 5, pick(random, PINES));
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * (L + OVERLAP);
    const b = ((i + 1) / 6) * (L + OVERLAP);
    const strip = (x0: number, y0: number, x1: number, y1: number, color: number) =>
      m.panel([[x0, y0, a], [x1, y1, a], [x1, y1, b], [x0, y0, b]], color, [0, 1, 0]);
    strip(-5, GROUND, -5.6, GROUND + 0.5, 0xd5d8d6);
    strip(-5.6, GROUND + 0.5, -6.2, GROUND + 0.5, 0xe6e8e4);
    strip(-6.2, GROUND + 0.5, -8.5, -2.4, 0xc5c9c6);
    strip(-8.5, -2.4, -22, SEA + 0.05, 0xf4e2b0);
    strip(-22, SEA + 0.05, -23.4, SEA + 0.03, 0xffffff);
    strip(-23.4, SEA + 0.03, -26, SEA, 0xa8ebe6);
    WATER.forEach(([x, color], k) => strip(-x, SEA, -(WATER[k + 1]?.[0] ?? EDGE), SEA, color));
  }
  // 白い波
  for (let i = 0; i < 9; i++) {
    const x = -32 - random() * 95;
    const z = random() * (L - 9);
    m.floor(x - 0.5 - random() * 0.5, x, SEA + 0.07, z, z + 4 + random() * 5, 0xe8fafa);
  }
  // 沖のもの。部品ごとに変える
  if (variant % 2 === 0) addSailboat(m, -58 - random() * 50, 12 + random() * 24, 3 + random() * 1.5, pick(random, [0xe2574c, 0x3f7fc0]));
  if (variant === 1) {
    for (const [dx, dz, r] of [[0, 0, 15], [-15, 9, 10], [9, 12, 8]] as const) {
      m.tube(-190 + dx, 24 + dz, SEA, SEA + r * 0.9, r * 1.25, r * 0.5, 0x6fae67, 8);
    }
  }
  if (variant === 3) {
    // 灯台
    m.tube(-46, 24, SEA, SEA + 2.4, 6, 4.4, 0xa9adaa, 7);
    m.tube(-46, 24, SEA + 2.4, SEA + 13, 1.8, 1.25, 0xfffdf6, 8);
    m.tube(-46, 24, SEA + 7, SEA + 8.8, 1.6, 1.5, 0xe2574c, 8);
    m.tube(-46, 24, SEA + 13, SEA + 14.6, 1.05, 1.05, 0xffe27a, 8);
    m.tube(-46, 24, SEA + 14.6, SEA + 16.2, 1.5, 0, 0xe2574c, 8);
  } else {
    // 砂浜のパラソル
    for (let i = 0; i < 2; i++) {
      const x = -12 - random() * 6;
      const z = 6 + i * 20 + random() * 10;
      m.tube(x, z, -2.9, -0.6, 0.06, 0.06, 0xffffff, 4);
      m.tube(x, z, -0.9, -0.2, 1.5, 0, pick(random, [0xe2574c, 0xffc94d, 0x4f9fd0]), 8);
    }
  }
  return m;
}

// ---- 踏切 ----

/** 遮断機の軸の場所（右, 上, 部品の手前の端から） */
export const GATES: readonly Point[] = [
  [-4.75, 0.35, ROAD - 4.6],
  [OTHER_TRACK + 4.85, 0.35, ROAD - 4.6],
];
const SIGNAL_X = [-6, OTHER_TRACK + 6] as const;
/** ランプを付ける場所 */
export const SIGNALS: readonly Point[] = SIGNAL_X.map((x): Point => [x, 2.9, ROAD - 5]);
const YELLOW = 0xffd23f;
const BLACK = 0x33383c;

function addCar(m: MeshBuilder, x: number, z: number, color: number): void {
  m.box(x - 2.1, x + 2.1, GROUND + 0.35, GROUND + 1.15, z - 0.85, z + 0.85, color);
  m.box(x - 1.2, x + 1.2, GROUND + 1.15, GROUND + 1.8, z - 0.75, z + 0.75, 0x9ed0e6);
  m.box(x - 1.1, x + 1.1, GROUND + 1.8, GROUND + 1.9, z - 0.7, z + 0.7, color);
  for (const dx of [-1.3, 1.3]) m.box(x + dx - 0.35, x + dx + 0.35, GROUND + 0.05, GROUND + 0.7, z - 0.92, z + 0.92, BLACK);
}

/** 手をふる人。size は背の高さ（m）、floor は足もとの高さ */
export function addPerson(m: MeshBuilder, x: number, z: number, size: number, shirt: number, floor = GROUND + 0.05): void {
  const y = floor;
  m.tube(x, z, y, y + size * 0.42, size * 0.09, size * 0.1, 0x4a5d78, 5);
  m.tube(x, z, y + size * 0.4, y + size * 0.76, size * 0.15, size * 0.11, shirt, 6);
  m.blob(x, y + size * 0.88, z, size * 0.13, 0xf3cba5);
  m.tube(x, z, y + size * 0.9, y + size * 1.03, size * 0.14, size * 0.06, 0x5b4636, 6);
  m.beam(x - 0.05, x + 0.05, [y + size * 0.68, z - size * 0.1], [y + size * 1.1, z - size * 0.28], size * 0.035, 0xf3cba5);
}

export function buildCrossing(random: Random): MeshBuilder {
  const m = new MeshBuilder();
  addGround(m, 0xbdd690);
  const [near, far] = [ROAD - 3.4, ROAD + 3.4];
  const asphalt = 0x8f959a;
  const inner = [-3.6, OTHER_TRACK + 3.6] as const;
  // 道: 両側から線路の高さまで、ゆるく上がる
  for (const [edge, out] of [[inner[0], -1], [inner[1], 1]] as const) {
    const foot = edge + out * 5;
    const end = edge + out * 110;
    m.panel([[foot, GROUND + 0.05, near], [edge, -0.06, near], [edge, -0.06, far], [foot, GROUND + 0.05, far]], asphalt, [0, 1, 0]);
    m.panel([[foot, GROUND, near], [edge, GROUND, near], [edge, -0.06, near]], 0x80868b, [0, 0, -1]);
    m.panel([[end, GROUND + 0.05, near], [foot, GROUND + 0.05, near], [foot, GROUND + 0.05, far], [end, GROUND + 0.05, far]], asphalt, [0, 1, 0]);
    for (let k = 0; k < 7; k++) {
      const x = foot + out * (7 + k * 6);
      m.panel([[x, GROUND + 0.1, ROAD - 0.12], [x + 3, GROUND + 0.1, ROAD - 0.12], [x + 3, GROUND + 0.1, ROAD + 0.12], [x, GROUND + 0.1, ROAD + 0.12]], 0xffffff, [0, 1, 0]);
    }
  }
  // 線路の間に敷いた板。レールの所は空けておく
  const rails = [0, OTHER_TRACK].flatMap((c) => [c - 0.55, c + 0.55]);
  let from: number = inner[0];
  for (const rail of [...rails, inner[1] + 0.12]) {
    m.box(from, rail - 0.12, -0.35, -0.05, near, far, 0xa39a8c);
    from = rail + 0.12;
  }

  SIGNAL_X.forEach((x) => {
    const z = ROAD - 5;
    for (let k = 0; k < 9; k++) {
      m.box(x - 0.16, x + 0.16, GROUND + k * 0.62, GROUND + (k + 1) * 0.62, z - 0.16, z + 0.16, k % 2 ? BLACK : YELLOW);
    }
    // ばつ印の板
    for (const s of [-1, 1]) {
      const [low, high] = [3.85, 5.15];
      m.panel(
        [[x - s * 1.15, low, z - 0.2], [x - s * 0.95, low - 0.2, z - 0.2], [x + s * 1.15, high, z - 0.2], [x + s * 0.95, high + 0.2, z - 0.2]],
        s > 0 ? YELLOW : 0xf2b92c,
        [0, 0, -1],
      );
    }
    m.box(x - 1.15, x + 1.15, 2.45, 3.35, z - 0.05, z + 0.2, BLACK);
  });
  for (const [x, , z] of GATES) m.box(x - 0.16, x + 0.3, GROUND, 0.75, z - 0.35, z + 0.3, 0x5d666b);

  // 待っている車と、手をふる人
  addCar(m, -14, ROAD - 1.2, 0x4f9fd0);
  addCar(m, -19.6, ROAD - 1.2, 0xf2f2ee);
  addCar(m, OTHER_TRACK + 13, ROAD + 1.2, 0xe2574c);
  addPerson(m, -8.6, ROAD - 3.6, 1.35, 0xffc94d);
  addPerson(m, -9.7, ROAD - 3.2, 1.85, 0x7cc4a0);
  addPerson(m, OTHER_TRACK + 8.8, ROAD - 3.4, 1.4, 0xef8fa3);

  for (const side of [-1, 1] as const) {
    const base = side === 1 ? OTHER_TRACK : 0;
    addHouse(m, random, base + side * 18, 9, side === 1 ? -1 : 1);
    addHouse(m, random, base + side * 19, L - 9, side === 1 ? -1 : 1);
    addTree(m, random, base + side * 11, L - 6, 3);
  }
  return m;
}

/** 遮断機の棒。手前の端が軸で、前へのびる */
export function buildGateArm(): MeshBuilder {
  const m = new MeshBuilder();
  const part = 1.15;
  for (let i = 0; i < 8; i++) {
    m.box(-0.1, 0.1, -0.13, 0.13, i * part, (i + 1) * part, i % 2 ? BLACK : YELLOW, { bottom: true });
  }
  m.box(-0.14, 0.14, -0.3, 0.3, -0.9, 0, 0x5d666b, { bottom: true });
  return m;
}

/** 2 つのランプ。lit は光っているほう。null ならどちらも消えている */
export function buildLamps(lit: 0 | 1 | null): MeshBuilder {
  const m = new MeshBuilder();
  [-0.58, 0.58].forEach((x, i) => {
    const on = lit === i;
    m.polygon(
      Array.from({ length: 10 }, (_, k): Point => {
        const t = (k / 10) * Math.PI * 2;
        return [x + Math.cos(t) * 0.36, Math.sin(t) * 0.36, -0.12];
      }),
      on ? 0xff4a3d : 0x7a2f2c,
      on ? 1 : 0,
    );
  });
  return m;
}

// ---- 鉄橋 ----

const RIVER = -9;
const STEEL = 0xe0705a;
const STEEL_DARK = 0xc75d4a;

export function buildBridge(random: Random, variant: number, end: 'in' | 'out' | null): MeshBuilder {
  const m = new MeshBuilder();
  const [x0, x1] = [-4.9, OTHER_TRACK + 4.9];
  const bank = 15;
  // 川と、両岸の土手
  const z0 = end === 'in' ? bank - 1 : 0;
  const z1 = end === 'out' ? L - bank + 1 : L + OVERLAP;
  m.floor(-EDGE, EDGE, RIVER, z0, z1, 0x6fc3de, 6);
  for (let i = 0; i < 12; i++) {
    const x = (random() - 0.5) * 150;
    const z = z0 + random() * (z1 - z0 - 3);
    m.floor(x, x + 4 + random() * 7, RIVER + 0.08, z, z + 0.45, 0xa9e0ee);
  }
  const slope = (top: number, foot: number, out: 1 | -1) => {
    for (const [a, b] of [[-EDGE, EDGE]] as const) {
      const y = GROUND - 0.02;
      const mid = (top + foot) / 2;
      m.panel([[a, y, top], [b, y, top], [b, -5, mid], [a, -5, mid]], 0x9fce74, [0, 1, out]);
      m.panel([[a, -5, mid], [b, -5, mid], [b, RIVER, foot], [a, RIVER, foot]], 0xe7d9ac, [0, 1, out]);
    }
  };
  if (end === 'in') slope(0, bank, 1);
  if (end === 'out') slope(L, L - bank, -1);
  if (end === null && variant % 2 === 0) {
    // 川の船
    const x = variant === 0 ? -24 : OTHER_TRACK + 30;
    m.box(x - 4, x + 4, RIVER, RIVER + 1.1, 20, 23, 0xfffdf6);
    m.box(x - 2, x + 1.6, RIVER + 1.1, RIVER + 2.5, 20.5, 22.5, 0x4f9fd0);
  }

  // 床と、三角を並べた骨組み
  m.box(x0, x1, -1.7, GROUND + 0.01, 0, L, 0xb0655a, { segments: 6 });
  const [low, high] = [-0.5, 7.2];
  const panels = 4;
  const step = L / panels;
  for (const x of [x0, x1 - 0.4]) {
    m.box(x, x + 0.4, GROUND, low + 0.25, 0, L, STEEL, { segments: 6 });
    m.box(x, x + 0.4, high, high + 0.45, 0, L, STEEL, { segments: 6, bottom: true });
    for (let i = 0; i < panels; i++) {
      const z = i * step;
      m.beam(x + 0.05, x + 0.35, [low, z], [high + 0.1, z + step / 2], 0.18, STEEL);
      m.beam(x + 0.05, x + 0.35, [high + 0.1, z + step / 2], [low, z + step], 0.18, STEEL_DARK);
    }
  }
  for (let i = 0; i < panels; i++) {
    const z = (i + 0.5) * step;
    m.box(x0, x1, high + 0.05, high + 0.4, z - 0.16, z + 0.16, STEEL_DARK, { bottom: true });
  }
  return m;
}

// ---- トンネル ----

const HALF_WIDTH = 5.5;
const WALL_TOP = 3.7;
const ARCH = 3.3;
const ARCH_PARTS = 8;
const TUNNEL_WALL = 0x5c6470;

/** トンネルの切り口。左の足もとから、上を通って、右の足もとへ。grow だけ外へ広げる */
function profile(grow = 0): readonly Point[] {
  const arch = Array.from({ length: ARCH_PARTS + 1 }, (_, i): Point => {
    const t = Math.PI * (1 - i / ARCH_PARTS);
    return [MIDDLE + Math.cos(t) * (HALF_WIDTH + grow), WALL_TOP + Math.sin(t) * (ARCH + grow), 0];
  });
  return [[MIDDLE - HALF_WIDTH - grow, GROUND, 0], ...arch, [MIDDLE + HALF_WIDTH + grow, GROUND, 0]];
}

function addTube(m: MeshBuilder, z0: number, z1: number): void {
  const points = profile();
  const segments = Math.round((z1 - z0) / 8);
  for (let s = 0; s < segments; s++) {
    const a = z0 + ((z1 - z0) * s) / segments;
    const b = z0 + ((z1 - z0) * (s + 1)) / segments;
    for (let i = 1; i < points.length; i++) {
      const [p, q] = [points[i - 1], points[i]];
      if (!p || !q) continue;
      const inward: Point = [MIDDLE - (p[0] + q[0]) / 2, 2 - (p[1] + q[1]) / 2, 0];
      // 8m ごとに、ほんの少し色を変えて、進んでいるのが分かるようにする
      const color = s % 2 ? TUNNEL_WALL : 0x666f7c;
      m.panel([[p[0], p[1], a], [p[0], p[1], b], [q[0], q[1], b], [q[0], q[1], a]], color, inward);
    }
  }
  m.floor(MIDDLE - HALF_WIDTH, MIDDLE + HALF_WIDTH, GROUND, z0, z1, 0x4b515a, segments);
  // 灯り。いちばん速くても 1 秒に 2 つより少なく、暖かい色でちらつきをおさえる
  for (let z = z0 + 8; z < z1; z += 16) {
    for (const [x, out] of [[MIDDLE - HALF_WIDTH + 0.04, 1], [MIDDLE + HALF_WIDTH - 0.04, -1]] as const) {
      m.panel([[x, 3, z - 0.7], [x, 3, z + 0.7], [x, 3.35, z + 0.7], [x, 3.35, z - 0.7]], 0xffe2a0, [out, 0, 0], 1);
    }
  }
}

/** トンネルの口がある山 */
function addMountain(m: MeshBuilder, random: Random): void {
  const foot = PORTAL - 8;
  const [left, right] = [MIDDLE - HALF_WIDTH - 4, MIDDLE + HALF_WIDTH + 4];
  const top = 10.6;
  const heights: readonly (readonly [number, number])[] = [
    [-EDGE, 17], [-150, 25], [-62, 34], [-26, 42], [left, 46], [right, 46], [32, 41], [68, 31], [150, 27], [EDGE, 17],
  ];
  const surface = (height: number, z: number) => GROUND + ((height - GROUND) * (z - foot)) / (L - foot);
  for (let i = 1; i < heights.length; i++) {
    const [p, q] = [heights[i - 1], heights[i]];
    if (!p || !q) continue;
    const start = p[0] === left ? PORTAL : foot;
    const color = i % 2 ? 0x79b06a : 0x82b86f;
    m.panel(
      [[p[0], surface(p[1], start), start], [q[0], surface(q[1], start), start], [q[0], q[1], L], [p[0], p[1], L]],
      color,
      [0, 1, -1],
    );
  }
  // 口のまわりの壁と、切り通しの両側
  for (const [x, out] of [[left, 1], [right, -1]] as const) {
    m.panel([[x, GROUND, foot], [x, GROUND, PORTAL], [x, surface(46, PORTAL), PORTAL]], 0xa9a79c, [out, 0, 0]);
  }
  const stone = 0xc9c2b2;
  const points = profile();
  const [l, r] = [MIDDLE - HALF_WIDTH, MIDDLE + HALF_WIDTH];
  const face = (corners: readonly Point[], color: number) => m.panel(corners, color, [0, 0, -1]);
  face([[left, GROUND, PORTAL], [l, GROUND, PORTAL], [l, top, PORTAL], [left, top, PORTAL]], stone);
  face([[r, GROUND, PORTAL], [right, GROUND, PORTAL], [right, top, PORTAL], [r, top, PORTAL]], stone);
  const ring = profile(0.7);
  for (let i = 1; i < points.length; i++) {
    const [p, q, a, b] = [points[i - 1], points[i], ring[i - 1], ring[i]];
    if (!p || !q || !a || !b) continue;
    if (p[0] !== q[0]) face([[p[0], p[1], PORTAL], [q[0], q[1], PORTAL], [q[0], top, PORTAL], [p[0], top, PORTAL]], stone);
    const z = PORTAL - 0.06;
    face([[p[0], p[1], z], [q[0], q[1], z], [b[0], b[1], z], [a[0], a[1], z]], i % 2 ? 0xe5dfd0 : 0xd8d0be);
  }
  m.box(left - 0.3, right + 0.3, top, top + 0.7, PORTAL - 0.5, PORTAL + 1.5, 0xe5dfd0, { bottom: true });

  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    const x = (side > 0 ? right + 3 : left - 3) + side * random() * 85;
    const z = foot + 2 + random() * (L - foot - 4);
    const height = heights.reduce((h, [hx, hy]) => (Math.abs(hx - x) < 45 ? Math.min(h, hy) : h), 46);
    addConifer(m, x, surface(height, z) - 0.5, z, 5 + random() * 5, pick(random, PINES));
  }
}

export function buildTunnel(random: Random, end: 'in' | 'out' | null): MeshBuilder {
  const m = new MeshBuilder();
  if (end === null) {
    addTube(m, 0, L);
  } else if (end === 'in') {
    addGround(m, 0x9cc878);
    addMountain(m, random);
    addTube(m, PORTAL, L);
  } else {
    addTube(m, 0, PORTAL);
    // 出た先。うしろは見えないので、山は作らず、両側の斜面だけ置く
    m.floor(-EDGE, EDGE, GROUND - 0.03, PORTAL, L + OVERLAP, 0x9cc878, 3);
    for (const side of [-1, 1] as const) {
      const near = MIDDLE + side * (HALF_WIDTH + 1);
      const outer = MIDDLE + side * 60;
      m.panel([[near, GROUND, PORTAL], [near, GROUND, L], [outer, 1, L], [outer, 30, PORTAL]], 0x82b86f, [-side, 1, 0]);
      for (let i = 0; i < 7; i++) {
        const t = 0.1 + random() * 0.7;
        addConifer(m, near + (outer - near) * t, t * 14 - 1, PORTAL + 3 + random() * 9, 5 + random() * 4, pick(random, PINES));
      }
    }
  }
  return m;
}
