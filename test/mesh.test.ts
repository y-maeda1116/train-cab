import { describe, expect, it } from 'vitest';
import { MeshBuilder, VERTEX_BYTES, type MeshData } from '../src/gl/mesh';
import { CHUNK_LENGTH } from '../src/course';
import { buildGateArm, GATES, SIGNALS } from '../src/world/landmarks';
import { buildScenery, buildTracks, SCENERY_KINDS } from '../src/world/pieces';
import { buildTrack, OTHER_TRACK } from '../src/world/scenery';
import { buildPlatforms } from '../src/world/station';
import { buildSky } from '../src/world/sky';
import { buildTrain } from '../src/world/train';

interface Vertex {
  p: [number, number, number];
  n: [number, number, number];
}

function read(mesh: MeshData): Vertex[] {
  const view = new DataView(mesh.vertices);
  return Array.from({ length: mesh.vertices.byteLength / VERTEX_BYTES }, (_, i) => {
    const at = i * VERTEX_BYTES;
    return {
      p: [view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true)],
      n: [view.getInt8(at + 12), view.getInt8(at + 13), view.getInt8(at + 14)],
    };
  });
}

describe('MeshBuilder', () => {
  // 面の向きが裏返ると、その面は画面に出なくなる
  it.each([
    ['箱', new MeshBuilder().box(-1, 1, -1, 1, -1, 1, 0xffffff, { bottom: true, segments: 2 })],
    ['屋根', new MeshBuilder().roof(-2, 2, -0.5, 2, -3, 3, 0xffffff, 0xffffff)],
    ['筒', new MeshBuilder().tube(0, 0, -1, 1, 1, 0.5, 0xffffff)],
    ['すい', new MeshBuilder().tube(0, 0, -1, 1, 1, 0, 0xffffff)],
    ['丸', new MeshBuilder().blob(0, 0, 0, 2, 0xffffff)],
  ])('%s の面は、どれも外を向く', (_name, builder) => {
    for (const { p, n } of read(builder.build())) {
      expect(p[0] * n[0] + p[1] * n[1] + p[2] * n[2]).toBeGreaterThan(0);
    }
  });
});

/** どちらかの線路の、電車が通る空間の中にあるか */
const inTrainSpace = ([x, y]: readonly [number, number, number]): boolean =>
  y > 0.05 && y < 5.3 && [0, OTHER_TRACK].some((center) => Math.abs(x - center) < 1.75);

describe('景色の部品', () => {
  const scenery = [
    ...SCENERY_KINDS.flatMap((kind) =>
      buildScenery(kind).map((builder, i) => [`${kind} ${i}`, builder.build()] as const),
    ),
    ...buildPlatforms().map((builder, i) => [`ホーム ${i}`, builder.build()] as const),
  ];
  const pieces = [
    ...Object.entries(buildTracks()).map(([kind, builder]) => [`線路 ${kind}`, builder.build()] as const),
    ...scenery,
    ['電車', buildTrain(0).build()] as const,
  ];

  it.each(pieces)('%s: 番号が頂点の範囲に収まり、スマホで描ける大きさ', (_name, mesh) => {
    const count = mesh.vertices.byteLength / VERTEX_BYTES;
    expect(Math.max(...mesh.indices)).toBeLessThan(count);
    expect(mesh.indices.length / 3).toBeLessThan(6000);
  });

  it.each(scenery)('%s: 電車が通る所に、ものを置かない', (_name, mesh) => {
    expect(read(mesh).filter(({ p }) => inTrainSpace(p))).toEqual([]);
  });

  it('遮断機とランプは、電車に当たらない', () => {
    for (const [x, y] of [...GATES, ...SIGNALS]) {
      for (const { p } of read(buildGateArm().build())) {
        expect(inTrainSpace([p[0] + x, Math.max(0.1, p[1] + y), 0])).toBe(false);
      }
    }
  });

  it('すれ違う電車が、自分の線路にはみ出さない', () => {
    for (const { p } of read(buildTrain(0).build())) expect(p[0] + OTHER_TRACK).toBeGreaterThan(1.75);
  });

  it('作るたびに、同じ形になる', () => {
    for (const kind of SCENERY_KINDS) {
      expect(buildScenery(kind).map((b) => b.build())).toEqual(buildScenery(kind).map((b) => b.build()));
    }
  });

  it('線路の部品は、前後がつながる長さ', () => {
    const z = read(buildTrack().build()).map(({ p }) => p[2]);
    expect(Math.min(...z)).toBe(0);
    expect(Math.max(...z)).toBeGreaterThanOrEqual(CHUNK_LENGTH);
  });

  it('空を作れる', () => {
    expect(buildSky().build().indices.length).toBeGreaterThan(0);
  });
});
