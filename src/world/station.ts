import { CHUNK_LENGTH, STATION_PARTS, STOP_MARK } from '../course';
import { MeshBuilder, type Point } from '../gl/mesh';
import { addPerson } from './landmarks';
import { GROUND } from './scenery';

/** 駅のホーム。まわりの景色（街・海など）に重ねて置く。長さは部品 STATION_PARTS 個分 */

const L = CHUNK_LENGTH;
const LENGTH = L * STATION_PARTS;
const TOP = 0.95;
/** 線路側の端と、外側の端 */
const EDGE = -1.8;
const BACK = -6;
/** 両端の、ゆるい坂の長さ（m） */
const RAMP = 5;
/** 停止位置の目印まで、停止位置から（m）。止まったとき、ちょうど窓の下の端に見える */
const LINE_AHEAD = 6;

const BENCH = 0x5fa8c4;
const ROOF = 0xe58a5c;
const POST = 0xf4ecda;

/** 駅の手前の端からの距離で指定して、部品 part に入る分だけ作るための道具 */
class Part {
  readonly mesh = new MeshBuilder();

  constructor(private readonly part: number) {}

  private get from(): number {
    return this.part * L;
  }

  has(z: number): boolean {
    return z >= this.from && z < this.from + L;
  }

  at(z: number): number {
    return z - this.from;
  }

  /** z0〜z1 のうち、この部品に入る分。なければ null */
  clip(z0: number, z1: number): readonly [number, number] | null {
    const a = Math.max(z0, this.from);
    const b = Math.min(z1, this.from + L);
    return a < b ? [this.at(a), this.at(b)] : null;
  }
}

function addStar(m: MeshBuilder, x: number, y: number, z: number, r: number, color: number): void {
  const at = (i: number): Point => {
    const t = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const length = i % 2 ? r * 0.45 : r;
    return [x + Math.cos(t) * length, y + Math.sin(t) * length, z];
  };
  for (let i = 0; i < 10; i++) m.panel([[x, y, z], at(i), at(i + 1)], color, [0, 0, -1], 0.6);
}

function buildPlatform(part: number): MeshBuilder {
  const p = new Part(part);
  const m = p.mesh;
  const body = p.clip(RAMP, LENGTH - RAMP);
  if (body) {
    m.box(BACK, EDGE, GROUND, TOP, body[0], body[1], 0xcfcabd, { segments: 6 });
    m.floor(EDGE - 0.35, EDGE, TOP + 0.02, body[0], body[1], 0xf7f4ea, 6);
    m.floor(EDGE - 1.05, EDGE - 0.7, TOP + 0.02, body[0], body[1], 0xffcf3f, 6);
    // 外側の柵
    m.box(BACK, BACK + 0.1, TOP, TOP + 1, body[0], body[1], 0xe9f1ee, { segments: 6 });
  }
  // 両端の坂
  for (const [low, high] of [[0, RAMP], [LENGTH, LENGTH - RAMP]] as const) {
    if (!p.has(Math.min(low, high))) continue;
    const [a, b] = [p.at(low), p.at(high)];
    const out = Math.sign(a - b);
    m.panel([[BACK, GROUND, a], [EDGE, GROUND, a], [EDGE, TOP, b], [BACK, TOP, b]], 0xc4bfb1, [0, 1, out]);
    m.panel([[EDGE, GROUND, a], [EDGE, GROUND, b], [EDGE, TOP, b]], 0xb9b4a6, [1, 0, 0]);
  }

  // 屋根
  const roof = p.clip(18, 72);
  if (roof) {
    m.box(BACK - 0.3, EDGE - 0.2, 4.7, 4.95, roof[0], roof[1], ROOF, { segments: 6, bottom: true });
    m.box(EDGE - 0.32, EDGE - 0.2, 4.4, 4.7, roof[0], roof[1], 0xfff3dc, { segments: 6, bottom: true });
  }
  for (let z = 21; z < 72; z += 12) {
    if (p.has(z)) m.box(-4.55, -4.3, TOP, 4.7, p.at(z) - 0.13, p.at(z) + 0.13, POST);
  }
  for (const z of [26, 50]) {
    if (!p.has(z)) continue;
    m.box(-5.3, -4.7, TOP + 0.4, TOP + 0.52, p.at(z), p.at(z) + 3, BENCH);
    m.box(-5.4, -5.28, TOP + 0.4, TOP + 1.1, p.at(z), p.at(z) + 3, BENCH);
  }
  // 花だん
  for (let z = 9; z < LENGTH - 8; z += 2.2) {
    if (!p.has(z) || (z > 18 && z < 72)) continue;
    const color = [0xf28ca0, 0xffd35c, 0xffffff, 0xc59be0][Math.floor(z / 2.2) % 4] ?? 0xffffff;
    m.tube(-5.3, p.at(z), TOP, TOP + 0.35, 0.28, 0.34, 0x7fbf6a, 5);
    m.blob(-5.3, TOP + 0.52, p.at(z), 0.24, color, 5);
  }
  // 待っているお客さん
  const people: readonly (readonly [number, number, number, number])[] = [
    [24, -3.6, 1.7, 0x4f9fd0],
    [33, -3.9, 1.3, 0xffc94d],
    [34.2, -3.6, 1.75, 0xef8fa3],
    [46, -3.7, 1.7, 0x8f86d8],
    [57, -3.8, 1.25, 0x7cc4a0],
    [66, -3.6, 1.7, 0xe58a5c],
    [76, -3.9, 1.35, 0x4f9fd0],
  ];
  for (const [z, x, size, shirt] of people) {
    if (p.has(z)) addPerson(m, x, p.at(z), size, shirt, TOP);
  }

  // 停止位置の目印: 線路に引いた黄色い線と、星の看板
  const line = STOP_MARK + LINE_AHEAD;
  if (p.has(line)) {
    const z = p.at(line);
    m.box(-1.5, 1.5, -0.3, -0.03, z, z + 1.3, 0xffcf3f);
    const post = -2.35;
    m.box(post - 0.06, post + 0.06, GROUND, 2.3, z + 1, z + 1.12, 0x5d666b);
    m.box(post - 0.5, post + 0.5, 2.1, 3.1, z + 0.95, z + 1.1, 0x3f8fd0);
    addStar(m, post, 2.58, z + 0.9, 0.42, 0xffe27a);
  }
  return m;
}

export function buildPlatforms(): readonly MeshBuilder[] {
  return Array.from({ length: STATION_PARTS }, (_, part) => buildPlatform(part));
}
