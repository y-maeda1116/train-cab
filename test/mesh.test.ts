import { describe, expect, it } from 'vitest';
import { MeshBuilder, VERTEX_BYTES, type MeshData } from '../src/gl/mesh';
import { CHUNK_LENGTH } from '../src/course';
import { buildScenery, buildTrack, OTHER_TRACK, VARIANTS } from '../src/world/scenery';
import { buildSky } from '../src/world/sky';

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

describe('景色の部品', () => {
  const pieces = [
    ['線路', buildTrack().build()] as const,
    ...(['town', 'field', 'forest'] as const).flatMap((kind) =>
      Array.from({ length: VARIANTS }, (_, i) => [`${kind} ${i}`, buildScenery(kind, i).build()] as const),
    ),
  ];

  it.each(pieces)('%s: 番号が頂点の範囲に収まり、スマホで描ける大きさ', (_name, mesh) => {
    const count = mesh.vertices.byteLength / VERTEX_BYTES;
    expect(Math.max(...mesh.indices)).toBeLessThan(count);
    expect(mesh.indices.length / 3).toBeLessThan(6000);
  });

  it.each(pieces.slice(1))('%s: 線路の上に、ものを置かない', (_name, mesh) => {
    for (const { p } of read(mesh)) {
      if (p[1] > -0.5) expect(p[0] < -4.5 || p[0] > OTHER_TRACK + 4.5).toBe(true);
    }
  });

  it('同じ番号なら、いつも同じ形になる', () => {
    expect(buildScenery('town', 1).build()).toEqual(buildScenery('town', 1).build());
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
