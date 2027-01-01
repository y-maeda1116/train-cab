import { CHUNK_LENGTH, type SceneryKind } from '../course';
import { MeshBuilder } from '../gl/mesh';
import { createRandom } from './random';

/**
 * 景色の部品。長さはどれも CHUNK_LENGTH で、線路に沿ってつなげて使う。
 * 自分の線路のまん中が x=0、となりの線路が x=OTHER_TRACK。レールの上の面が y=0。
 */

const L = CHUNK_LENGTH;
export const OTHER_TRACK = 3.9;
/** 地面の高さ。線路は少し高い所を通る */
const GROUND = -0.75;
/** 景色の地面の端（左右） */
const EDGE = 420;

const pick = <T>(random: () => number, items: readonly [T, ...T[]]): T =>
  items[Math.floor(random() * items.length)] ?? items[0];

const WALLS = [0xfff3dc, 0xfbe3c8, 0xe4f0f5, 0xf7f7f2, 0xf9dcd3, 0xe7efd6] as const;
const ROOFS = [0xd9604c, 0x4f7cac, 0x5b8c6a, 0x8a5a44, 0xe08e45, 0x6b6f8a] as const;
const TOWERS = [0xf0e2cb, 0xd9e5ec, 0xecd1c0, 0xcfdccb, 0xf3ecd9, 0xc9cfe0] as const;
const LEAVES = [0x5fae57, 0x74bd5c, 0x4c9a55, 0x8ac765] as const;
const GLASS = 0x86b9d6;
const TRUNK = 0x8a6244;

/** 部品の継ぎ目にすきまの線が見えないよう、地面だけ次の部品に少し重ねる（m） */
const OVERLAP = 0.06;

function addRail(m: MeshBuilder, center: number): void {
  for (const side of [-0.55, 0.55]) {
    m.box(center + side - 0.05, center + side + 0.05, -0.16, 0, 0, L, 0xb9c0c8, { segments: 6 });
  }
}

/** 線路・架線・柱。どの景色でも同じものを使う */
export function buildTrack(): MeshBuilder {
  const m = new MeshBuilder();
  const left = -2.3;
  const right = OTHER_TRACK + 2.3;
  // 砂利。両側は斜めに地面へ下りる
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * (L + OVERLAP);
    const b = ((i + 1) / 6) * (L + OVERLAP);
    m.polygon([[left, -0.3, a], [right, -0.3, a], [right, -0.3, b], [left, -0.3, b]], 0xb7a999);
    m.polygon([[left - 1, GROUND, a], [left, -0.3, a], [left, -0.3, b], [left - 1, GROUND, b]], 0xa89a8a);
    m.polygon([[right, -0.3, a], [right + 1, GROUND, a], [right + 1, GROUND, b], [right, -0.3, b]], 0xa89a8a);
  }
  // まくらぎ。ちらつかないよう、間隔を広めに、砂利に近い色にする
  const pitch = 1.6;
  for (let z = pitch / 2; z < L; z += pitch) {
    for (const center of [0, OTHER_TRACK]) {
      m.box(center - 1.05, center + 1.05, -0.3, -0.17, z - 0.28, z + 0.28, 0x93806f);
    }
  }
  addRail(m, 0);
  addRail(m, OTHER_TRACK);

  // 架線柱: 両側の柱と、上に渡した梁
  const poleLeft = left - 1.3;
  const poleRight = right + 1.3;
  const poleZ = L / 2;
  for (const x of [poleLeft, poleRight]) {
    m.box(x - 0.14, x + 0.14, GROUND, 7.4, poleZ - 0.14, poleZ + 0.14, 0x9aa7ad);
  }
  m.box(poleLeft, poleRight, 6.7, 6.95, poleZ - 0.1, poleZ + 0.1, 0x9aa7ad, { bottom: true });
  for (const center of [0, OTHER_TRACK]) {
    m.box(center - 0.05, center + 0.05, 5.5, 6.7, poleZ - 0.05, poleZ + 0.05, 0x7f8c92);
    m.box(center - 0.025, center + 0.025, 5.45, 5.5, 0, L, 0x6f7b82, { segments: 6, bottom: true });
  }
  return m;
}

function addGround(m: MeshBuilder, color: number): void {
  m.floor(-EDGE, EDGE, GROUND, 0, L + OVERLAP, color, 6);
}

function addTree(m: MeshBuilder, random: () => number, x: number, z: number, size: number): void {
  const color = pick(random, LEAVES);
  m.tube(x, z, GROUND, GROUND + size * 0.9, size * 0.12, size * 0.09, TRUNK, 5);
  m.blob(x, GROUND + size * 1.35, z, size * 0.68, color);
  m.blob(x + size * 0.35, GROUND + size * 1.05, z - size * 0.15, size * 0.45, color);
}

function addConifer(m: MeshBuilder, x: number, y: number, z: number, h: number, color: number): void {
  m.tube(x, z, y, y + h * 0.25, h * 0.05, h * 0.04, TRUNK, 5);
  m.tube(x, z, y + h * 0.18, y + h * 0.65, h * 0.26, h * 0.1, color);
  m.tube(x, z, y + h * 0.5, y + h, h * 0.19, 0, color);
}

/** 窓を、線路側の壁と、こちらを向いた壁に並べる。face は線路側の壁の x、toward は線路の向き（±1） */
function addWindows(
  m: MeshBuilder,
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number },
  toward: 1 | -1,
  floorHeight: number,
  color: number,
): void {
  const face = toward > 0 ? box.x1 : box.x0;
  const out = 0.08;
  const floors = Math.floor((box.y1 - box.y0) / floorHeight);
  const along = Math.max(1, Math.floor((box.z1 - box.z0) / 3.4));
  const across = Math.max(1, Math.floor((box.x1 - box.x0) / 3.4));
  for (let f = 0; f < floors; f++) {
    const y = box.y0 + f * floorHeight + floorHeight * 0.35;
    const top = y + floorHeight * 0.42;
    for (let i = 0; i < along; i++) {
      const mid = box.z0 + ((i + 0.5) * (box.z1 - box.z0)) / along;
      const x = face + toward * out;
      const [a, b] = toward > 0 ? [mid - 0.85, mid + 0.85] : [mid + 0.85, mid - 0.85];
      m.polygon([[x, y, a], [x, y, b], [x, top, b], [x, top, a]], color, 0.5);
    }
    for (let i = 0; i < across; i++) {
      const mid = box.x0 + ((i + 0.5) * (box.x1 - box.x0)) / across;
      const z = box.z0 - out;
      m.polygon([[mid - 0.85, y, z], [mid + 0.85, y, z], [mid + 0.85, top, z], [mid - 0.85, top, z]], color, 0.5);
    }
  }
}

function addHouse(m: MeshBuilder, random: () => number, x: number, z: number, toward: 1 | -1): void {
  const width = 6.5 + random() * 2.5;
  const depth = 7 + random() * 3;
  const height = random() < 0.35 ? 3.2 : 5.6;
  const box = {
    x0: x - width / 2,
    x1: x + width / 2,
    y0: GROUND,
    y1: GROUND + height,
    z0: z - depth / 2,
    z1: z + depth / 2,
  };
  const wall = pick(random, WALLS);
  m.box(box.x0, box.x1, box.y0, box.y1, box.z0, box.z1, wall);
  addWindows(m, box, toward, 2.8, GLASS);
  m.roof(box.x0 - 0.6, box.x1 + 0.6, box.y1, 2 + random(), box.z0 - 0.5, box.z1 + 0.5, pick(random, ROOFS), wall);
}

function addTower(
  m: MeshBuilder,
  random: () => number,
  x: number,
  z: number,
  toward: 1 | -1,
  floors: number,
): void {
  const width = 10 + random() * 5;
  const depth = 11 + random() * 6;
  const box = {
    x0: x - width / 2,
    x1: x + width / 2,
    y0: GROUND,
    y1: GROUND + floors * 3.2,
    z0: z - depth / 2,
    z1: z + depth / 2,
  };
  const color = pick(random, TOWERS);
  m.box(box.x0, box.x1, box.y0, box.y1, box.z0, box.z1, color);
  addWindows(m, box, toward, 3.2, GLASS);
  m.box(x - 2, x + 2, box.y1, box.y1 + 2, z - 2, z + 2, 0xc7ccd1);
}

function buildTown(random: () => number): MeshBuilder {
  const m = new MeshBuilder();
  addGround(m, 0xbfd3a4);
  for (const side of [-1, 1] as const) {
    const toward = side === 1 ? -1 : 1;
    const base = side === 1 ? OTHER_TRACK : 0;
    // 線路ぞいの道
    const road = base + side * 8.5;
    m.floor(road - 2.3, road + 2.3, GROUND + 0.04, 0, L + OVERLAP, 0x9fa4a8, 6);
    for (let i = 0; i < 3; i++) {
      const z = (i + 0.5) * (L / 3);
      if (random() < 0.82) addHouse(m, random, base + side * (17 + random() * 2), z, toward);
      else addTree(m, random, base + side * 15, z, 3 + random());
    }
    for (let i = 0; i < 2; i++) {
      const z = (i + 0.5) * (L / 2);
      addTower(m, random, base + side * (36 + random() * 6), z, toward, 3 + Math.floor(random() * 4));
    }
    addTower(m, random, base + side * (64 + random() * 14), L / 2, toward, 6 + Math.floor(random() * 6));
    addTree(m, random, base + side * 12.2, 1 + random() * 3, 2.2 + random() * 0.6);
  }
  return m;
}

const PADDIES = [0x9ccf5f, 0xaed867, 0x8cc456, 0xc3dc6a] as const;

function buildField(random: () => number): MeshBuilder {
  const m = new MeshBuilder();
  addGround(m, 0xb9cf7d);
  for (const side of [-1, 1] as const) {
    const toward = side === 1 ? -1 : 1;
    const base = side === 1 ? OTHER_TRACK : 0;
    for (let row = 0; row < 6; row++) {
      const near = 7 + row * 25;
      const [x0, x1] = side === 1 ? [base + near, base + near + 23] : [base - near - 23, base - near];
      for (let i = 0; i < 2; i++) {
        const z0 = i * (L / 2) + 1;
        const z1 = (i + 1) * (L / 2) - 1;
        // ときどき、水を張った田んぼ
        const water = random() < 0.28;
        m.floor(x0, x1, GROUND + 0.06, z0, z1, water ? 0x9fd6e8 : pick(random, PADDIES), 3);
        if (!water && row < 2) {
          // 稲の列
          for (let k = 1; k < 6; k++) {
            const x = x0 + (k * (x1 - x0)) / 6;
            m.box(x - 0.5, x + 0.5, GROUND, GROUND + 0.55, z0 + 1, z1 - 1, 0x7fb94c, { segments: 3 });
          }
        }
      }
    }
    if (random() < 0.5) {
      const x = base + side * (42 + random() * 30);
      addHouse(m, random, x, L / 2, toward);
      addTree(m, random, x + side * 7, L / 2 - 6, 4);
    }
    if (random() < 0.6) addTree(m, random, base + side * (31.2 + random() * 0.6), random() * L, 3 + random() * 1.5);
  }
  return m;
}

const PINES = [0x3f8f5b, 0x4d9d5f, 0x357f55, 0x62aa5c] as const;

function buildForest(random: () => number): MeshBuilder {
  const m = new MeshBuilder();
  addGround(m, 0x8fbf6b);
  for (const side of [-1, 1] as const) {
    const base = side === 1 ? OTHER_TRACK : 0;
    // 奥へいくほど高くなる丘
    const slope: readonly (readonly [number, number])[] = [[11, GROUND], [26, 3.5], [60, 13], [130, 24], [EDGE, 30]];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * (L + OVERLAP);
      const b = ((i + 1) / 6) * (L + OVERLAP);
      for (let k = 1; k < slope.length; k++) {
        const [p, q] = [slope[k - 1], slope[k]];
        if (!p || !q) continue;
        const [inner, outer] = side === 1 ? [p, q] : [q, p];
        const x0 = base + side * inner[0];
        const x1 = base + side * outer[0];
        m.polygon([[x0, inner[1], a], [x1, outer[1], a], [x1, outer[1], b], [x0, inner[1], b]], 0x86b866);
      }
    }
    for (let i = 0; i < 26; i++) {
      const far = 11 + random() * random() * 75;
      const y = far < 26 ? GROUND + ((far - 11) / 15) * 4.25 : 3.5 + ((far - 26) / 34) * 9.5;
      addConifer(m, base + side * far, Math.min(y, 15) - 0.3, random() * L, 6 + random() * 6, pick(random, PINES));
    }
    for (let i = 0; i < 4; i++) {
      addTree(m, random, base + side * (8.6 + random() * 2), random() * L, 1.6 + random());
    }
  }
  return m;
}

const BUILDERS: Record<SceneryKind, (random: () => number) => MeshBuilder> = {
  town: buildTown,
  field: buildField,
  forest: buildForest,
};

/** 1 種類の景色につき作る、見た目ちがいの数 */
export const VARIANTS = 4;

export function buildScenery(kind: SceneryKind, variant: number): MeshBuilder {
  return BUILDERS[kind](createRandom(variant * 7919 + kind.length * 104729));
}
