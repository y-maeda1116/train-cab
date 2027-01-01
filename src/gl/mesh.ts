/**
 * 立体の形を組み立てる。WebGL には依存しない。
 *
 * 座標は x=右、y=上、z=前（電車の進む向き）。面の頂点は、表から見て左回りに並べる。
 * 色は 0xRRGGBB。glow（0〜1）を上げると、日かげでも暗くならない（灯りなど）。
 */

export type Point = readonly [number, number, number];

/** 1 頂点のバイト数: 位置 float32×3、法線 int8×3（＋すきま 1）、色 uint8×4 */
export const VERTEX_BYTES = 20;

export interface MeshData {
  readonly vertices: ArrayBuffer;
  readonly indices: Uint16Array;
}

export interface BoxOptions {
  glow?: number;
  /** 前後の方向に何等分するか。カーブに沿って曲がる長いものは細かく分ける */
  segments?: number;
  /** 底の面も作る（下から見えるもの） */
  bottom?: boolean;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export class MeshBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  /** 平らな多角形（表から見て左回り） */
  polygon(points: readonly Point[], color: number, glow = 0): this {
    const [a, b, c] = points;
    if (!a || !b || !c) return this;
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ] as const;
    const length = Math.hypot(...n) || 1;
    const first = this.positions.length / 3;
    for (const p of points) {
      this.positions.push(...p);
      this.normals.push(n[0] / length, n[1] / length, n[2] / length);
      this.colors.push((color >> 16) & 255, (color >> 8) & 255, color & 255, glow * 255);
    }
    for (let i = 2; i < points.length; i++) this.indices.push(first, first + i - 1, first + i);
    return this;
  }

  /** 平らな多角形。頂点の回り方は気にせず、表の向き（outward）で指定する */
  panel(points: readonly Point[], color: number, outward: Point, glow = 0): this {
    const [a, b, c] = points;
    if (!a || !b || !c) return this;
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const facing =
      (u[1] * v[2] - u[2] * v[1]) * outward[0] +
      (u[2] * v[0] - u[0] * v[2]) * outward[1] +
      (u[0] * v[1] - u[1] * v[0]) * outward[2];
    return this.polygon(facing >= 0 ? points : [...points].reverse(), color, glow);
  }

  /** ななめの梁。横の幅は x0〜x1、前後・上下は from から to へ（[y, z]）。thick は太さの半分 */
  beam(
    x0: number,
    x1: number,
    from: readonly [number, number],
    to: readonly [number, number],
    thick: number,
    color: number,
  ): this {
    const [dy, dz] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dy, dz) || 1;
    const [ny, nz] = [(dz / length) * thick, (-dy / length) * thick];
    const corner = (x: number, [y, z]: readonly [number, number], side: number): Point => [
      x,
      y + ny * side,
      z + nz * side,
    ];
    for (const [x, out] of [[x0, -1], [x1, 1]] as const) {
      this.panel([corner(x, from, -1), corner(x, to, -1), corner(x, to, 1), corner(x, from, 1)], color, [out, 0, 0]);
    }
    for (const side of [-1, 1]) {
      this.panel(
        [corner(x0, from, side), corner(x1, from, side), corner(x1, to, side), corner(x0, to, side)],
        color,
        [0, ny * side, nz * side],
      );
    }
    return this;
  }

  /** z0〜z1 にある頂点を暗くする（トンネルの中の線路など） */
  darken(amount: number, z0 = -Infinity, z1 = Infinity): this {
    for (let i = 0; i < this.positions.length / 3; i++) {
      const z = this.positions[i * 3 + 2] ?? 0;
      if (z < z0 || z > z1) continue;
      const at = i * 4;
      this.colors.splice(at, 3, ...this.colors.slice(at, at + 3).map((value) => value * amount));
    }
    return this;
  }

  /** 地面のような、上を向いた四角 */
  floor(x0: number, x1: number, y: number, z0: number, z1: number, color: number, segments = 1): this {
    for (let i = 0; i < segments; i++) {
      const a = lerp(z0, z1, i / segments);
      const b = lerp(z0, z1, (i + 1) / segments);
      this.polygon([[x0, y, a], [x1, y, a], [x1, y, b], [x0, y, b]], color);
    }
    return this;
  }

  box(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    color: number,
    { glow = 0, segments = 1, bottom = false }: BoxOptions = {},
  ): this {
    this.polygon([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], color, glow);
    this.polygon([[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], color, glow);
    for (let i = 0; i < segments; i++) {
      const a = lerp(z0, z1, i / segments);
      const b = lerp(z0, z1, (i + 1) / segments);
      this.polygon([[x0, y0, b], [x0, y0, a], [x0, y1, a], [x0, y1, b]], color, glow);
      this.polygon([[x1, y0, a], [x1, y0, b], [x1, y1, b], [x1, y1, a]], color, glow);
      this.polygon([[x0, y1, a], [x1, y1, a], [x1, y1, b], [x0, y1, b]], color, glow);
      if (bottom) this.polygon([[x0, y0, b], [x1, y0, b], [x1, y0, a], [x0, y0, a]], color, glow);
    }
    return this;
  }

  /** 三角屋根。棟は前後の方向。壁（三角の部分）の色は wall */
  roof(
    x0: number,
    x1: number,
    y: number,
    height: number,
    z0: number,
    z1: number,
    color: number,
    wall: number,
  ): this {
    const mid = (x0 + x1) / 2;
    const top = y + height;
    this.polygon([[x0, y, z0], [x1, y, z0], [mid, top, z0]], wall);
    this.polygon([[x1, y, z1], [x0, y, z1], [mid, top, z1]], wall);
    this.polygon([[x0, y, z1], [x0, y, z0], [mid, top, z0], [mid, top, z1]], color);
    this.polygon([[x1, y, z0], [x1, y, z1], [mid, top, z1], [mid, top, z0]], color);
    return this;
  }

  /** 下の半径 r0・上の半径 r1 の筒。r1 を 0 にするとすいになる */
  tube(
    x: number,
    z: number,
    y0: number,
    y1: number,
    r0: number,
    r1: number,
    color: number,
    sides = 6,
  ): this {
    this.tubeSide(x, z, y0, y1, r0, r1, color, sides);
    if (r1 > 0) {
      const top = Array.from({ length: sides }, (_, i): Point => {
        const angle = (i / sides) * Math.PI * 2;
        return [x + Math.cos(angle) * r1, y1, z + Math.sin(angle) * r1];
      });
      this.polygon(top, color);
    }
    return this;
  }

  /** ころんとした丸い形（木の葉など） */
  blob(x: number, y: number, z: number, r: number, color: number, sides = 6): this {
    this.tubeSide(x, z, y - 0.75 * r, y, 0.55 * r, r, color, sides);
    this.tubeSide(x, z, y, y + 0.7 * r, r, 0.62 * r, color, sides);
    this.tubeSide(x, z, y + 0.7 * r, y + r, 0.62 * r, 0, color, sides);
    return this;
  }

  private tubeSide(
    x: number,
    z: number,
    y0: number,
    y1: number,
    r0: number,
    r1: number,
    color: number,
    sides: number,
  ): void {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const b = ((i + 1) / sides) * Math.PI * 2;
      const p = (angle: number, r: number, y: number): Point => [
        x + Math.cos(angle) * r,
        y,
        z + Math.sin(angle) * r,
      ];
      const base = [p(a, r0, y0), p(b, r0, y0)];
      this.polygon(r1 > 0 ? [...base, p(b, r1, y1), p(a, r1, y1)] : [...base, [x, y1, z]], color);
    }
  }

  build(): MeshData {
    const count = this.positions.length / 3;
    const vertices = new ArrayBuffer(count * VERTEX_BYTES);
    const view = new DataView(vertices);
    for (let i = 0; i < count; i++) {
      const at = i * VERTEX_BYTES;
      for (let k = 0; k < 3; k++) {
        view.setFloat32(at + k * 4, this.positions[i * 3 + k] ?? 0, true);
        view.setInt8(at + 12 + k, Math.round((this.normals[i * 3 + k] ?? 0) * 127));
      }
      for (let k = 0; k < 4; k++) view.setUint8(at + 16 + k, this.colors[i * 4 + k] ?? 0);
    }
    if (count > 65536) throw new Error(`頂点が多すぎます: ${count}`);
    return { vertices, indices: new Uint16Array(this.indices) };
  }
}
