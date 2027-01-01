import { BEND_SAMPLES, BEND_STEP } from '../course';
import { VERTEX_BYTES, type MeshData } from './mesh';

/**
 * 景色を描く WebGL2 の薄い層。
 *
 * 景色の部品はまっすぐな線路に沿って作ってある。頂点シェーダーが「曲がりの表」
 * （course.ts の writeBendTable）を引いて、線路のカーブに合わせて曲げる。
 * 走っている間に立体を作り直さないので、動きが引っかからない。
 */

const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColor;
uniform vec4 uBend[${BEND_SAMPLES}];
uniform vec3 uOffset;   // 置く場所 (右, 上, 前)
uniform vec2 uYaw;      // 向き (cos, sin)
uniform vec2 uPitch;    // 前の端を持ち上げる角度 (cos, sin)
uniform vec3 uCamera;   // 目の位置 (右, 上) と、地平線の高さ
uniform vec4 uProjection;
uniform vec2 uFogRange;
uniform vec3 uFogColor;
uniform vec3 uSun;
uniform float uWorld;   // 1: 線路に沿う景色 / 0: 空や遠くの山
out vec3 vColor;

vec2 bend(float d) {
  float at = clamp(d / ${BEND_STEP.toFixed(1)}, 0.0, ${(BEND_SAMPLES - 1).toFixed(1)});
  int i = min(int(at), ${BEND_SAMPLES - 2});
  float t = at - float(i);
  vec4 a = uBend[i];
  vec4 b = uBend[i + 1];
  float t2 = t * t;
  float t3 = t2 * t;
  return a.xy * (2.0 * t3 - 3.0 * t2 + 1.0) + b.xy * (3.0 * t2 - 2.0 * t3)
    + (a.zw * (t3 - 2.0 * t2 + t) + b.zw * (t3 - t2)) * ${BEND_STEP.toFixed(1)};
}

void main() {
  vec3 local = vec3(
    aPosition.x,
    aPosition.y * uPitch.x + aPosition.z * uPitch.y,
    aPosition.z * uPitch.x - aPosition.y * uPitch.y
  );
  vec3 p = vec3(
    local.x * uYaw.x - local.z * uYaw.y,
    local.y,
    local.x * uYaw.y + local.z * uYaw.x
  ) + uOffset;
  p.xy += bend(p.z) * uWorld;
  p.xy -= uCamera.xy * uWorld;

  float light = 0.8 + 0.08 * aNormal.y + 0.3 * max(dot(aNormal, uSun), 0.0);
  vec3 lit = aColor.rgb * mix(light, 1.0, aColor.a);
  float fog = smoothstep(uFogRange.x, uFogRange.y, p.z) * uWorld;
  vColor = mix(lit, uFogColor, fog);

  gl_Position = vec4(
    p.x * uProjection.x,
    p.y * uProjection.y + uCamera.z * p.z,
    p.z * uProjection.z + uProjection.w,
    p.z
  );
}`;

const FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in vec3 vColor;
out vec4 outColor;
void main() {
  outColor = vec4(vColor, 1.0);
}`;

const NEAR = 0.4;
const FAR = 1500;

export interface Mesh {
  readonly vao: WebGLVertexArrayObject;
  readonly count: number;
}

export interface FrameView {
  readonly bend: Float32Array;
  /** 太陽の向き。電車から見た座標 */
  readonly sun: readonly [number, number, number];
  readonly fogColor: readonly [number, number, number];
  readonly fogRange: readonly [number, number];
  /** 目の位置（線路のまん中からの右へのずれ、線路からの高さ） */
  readonly eye: readonly [number, number];
  /** 地平線の高さ（画面の下が -1、上が 1） */
  readonly horizon: number;
}

/** 画面の縦横比から、横・縦の拡大率を決める。縦長の画面でも線路のまわりが見えるようにする */
export function projectionScale(aspect: number): readonly [number, number] {
  const fy = 2;
  const fx = fy / aspect;
  const widest = 1.9;
  return fx > widest ? [widest, widest * aspect] : [fx, fy];
}

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly program: WebGLProgram;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.program = this.link();
    for (const name of [
      'uBend', 'uOffset', 'uYaw', 'uPitch', 'uCamera', 'uProjection', 'uFogRange', 'uFogColor', 'uSun', 'uWorld',
    ]) {
      this.uniforms.set(name, gl.getUniformLocation(this.program, name));
    }
    gl.useProgram(this.program);
    gl.enable(gl.DEPTH_TEST);
    gl.cullFace(gl.BACK);
    gl.uniform2f(this.at('uPitch'), 1, 0);
  }

  private link(): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX_SHADER],
      [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('シェーダーを作れません');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`シェーダーを使えません: ${gl.getProgramInfoLog(program) ?? ''}`);
    }
    return program;
  }

  private at(name: string): WebGLUniformLocation | null {
    return this.uniforms.get(name) ?? null;
  }

  createMesh(data: MeshData): Mesh {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_BYTES, 0);
    gl.enableVertexAttribArray(1);
    // 3 バイト組は GPU が直接読めず、描くたびに変換されて遅くなることがある。4 バイト組で渡す
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, VERTEX_BYTES, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, VERTEX_BYTES, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: data.indices.length };
  }

  begin(view: FrameView): void {
    const { gl } = this;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    gl.viewport(0, 0, width, height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const [fx, fy] = projectionScale(width / Math.max(1, height));
    gl.uniform4fv(this.at('uBend'), view.bend);
    gl.uniform3f(this.at('uCamera'), view.eye[0], view.eye[1], view.horizon);
    gl.uniform4f(
      this.at('uProjection'),
      fx,
      fy,
      (FAR + NEAR) / (FAR - NEAR),
      (-2 * FAR * NEAR) / (FAR - NEAR),
    );
    gl.uniform2f(this.at('uFogRange'), ...view.fogRange);
    gl.uniform3f(this.at('uFogColor'), ...view.fogColor);
    gl.uniform3f(this.at('uSun'), ...view.sun);
  }

  /** 空と遠くの山。いちばん先に描く。yaw は電車の向き、offsetY は上下のずれ */
  drawSky(mesh: Mesh, yaw: number, offsetY: number): void {
    const { gl } = this;
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.uniform1f(this.at('uWorld'), 0);
    gl.uniform2f(this.at('uYaw'), Math.cos(yaw), Math.sin(yaw));
    gl.uniform3f(this.at('uOffset'), 0, offsetY, 0);
    this.draw(mesh);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.uniform1f(this.at('uWorld'), 1);
    gl.uniform2f(this.at('uYaw'), 1, 0);
  }

  /** 動くもの。x・y は線路からの位置、ahead は電車からの距離、pitch は前の端を持ち上げる角度 */
  drawAt(mesh: Mesh, x: number, y: number, ahead: number, pitch = 0): void {
    const { gl } = this;
    gl.uniform2f(this.at('uPitch'), Math.cos(pitch), Math.sin(pitch));
    gl.uniform3f(this.at('uOffset'), x, y, ahead);
    this.draw(mesh);
    gl.uniform2f(this.at('uPitch'), 1, 0);
  }

  /** 線路に沿う景色。ahead は電車からの距離（m） */
  drawAhead(mesh: Mesh, ahead: number): void {
    this.gl.uniform3f(this.at('uOffset'), 0, 0, ahead);
    this.draw(mesh);
  }

  /**
   * 全部の部品を一度描いて、GPU へ送り終えておく（はじめて描くときに送られるので、
   * 走っている途中で新しい景色が出た瞬間に引っかかる）。見えないよう、電車のうしろに置く。
   */
  warmUp(meshes: readonly Mesh[]): void {
    this.gl.uniform1f(this.at('uWorld'), 1);
    this.gl.uniform2f(this.at('uYaw'), 1, 0);
    for (const mesh of meshes) this.drawAhead(mesh, -1000);
  }

  private draw(mesh: Mesh): void {
    const { gl } = this;
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
}
