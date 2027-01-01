import {
  BEND_SAMPLES,
  CHUNK_LENGTH,
  sceneryAt,
  VIEW_DISTANCE,
  variantAt,
  writeBendTable,
  type SceneryKind,
} from './course';
import { Renderer, type Mesh } from './gl/renderer';
import { buildScenery, buildTrack, VARIANTS } from './world/scenery';
import { buildSky, HORIZON_COLOR } from './world/sky';

/** 運転士の目の高さ（レールから） */
const EYE_HEIGHT = 2.9;
/** 地平線の高さ（窓の下が -1、上が 1）。線路が広く見えるよう、まん中より少し上にする */
const HORIZON = 0.05;
const SUN = [-0.5, 0.72, -0.48] as const;
const FOG_COLOR = [
  ((HORIZON_COLOR >> 16) & 255) / 255,
  ((HORIZON_COLOR >> 8) & 255) / 255,
  (HORIZON_COLOR & 255) / 255,
] as const;

export interface Pose {
  /** 走ってきた距離（m） */
  readonly distance: number;
  /** はじめの向きから、右へどれだけ回ったか（ラジアン） */
  readonly heading: number;
  /** ゆれ（m） */
  readonly sway: number;
}

/** 窓の外の景色。最初に部品を全部作り、走っている間は並べ直すだけにする */
export class Scene {
  private readonly renderer: Renderer;
  private readonly track: Mesh;
  private readonly sky: Mesh;
  private readonly scenery: Record<SceneryKind, readonly Mesh[]>;
  private readonly bend = new Float32Array(BEND_SAMPLES * 4);

  constructor(gl: WebGL2RenderingContext) {
    const renderer = new Renderer(gl);
    const variants = (kind: SceneryKind) =>
      Array.from({ length: VARIANTS }, (_, i) => renderer.createMesh(buildScenery(kind, i).build()));
    this.renderer = renderer;
    this.track = renderer.createMesh(buildTrack().build());
    this.sky = renderer.createMesh(buildSky().build());
    this.scenery = { town: variants('town'), field: variants('field'), forest: variants('forest') };
    renderer.warmUp([this.track, ...Object.values(this.scenery).flat()]);
  }

  render({ distance, heading, sway }: Pose): void {
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    writeBendTable(distance, this.bend);
    this.renderer.begin({
      bend: this.bend,
      sun: [SUN[0] * cos - SUN[2] * sin, SUN[1], SUN[0] * sin + SUN[2] * cos],
      fogColor: FOG_COLOR,
      fogRange: [170, VIEW_DISTANCE - CHUNK_LENGTH],
      eye: [sway, EYE_HEIGHT],
      horizon: HORIZON,
    });
    this.renderer.drawSky(this.sky, heading, 0);

    const first = Math.floor(distance / CHUNK_LENGTH);
    const last = Math.floor((distance + VIEW_DISTANCE) / CHUNK_LENGTH);
    // 手前から描く（奥の隠れた所を塗らずに済む）
    for (let index = first; index <= last; index++) {
      const ahead = index * CHUNK_LENGTH - distance;
      this.renderer.drawAhead(this.track, ahead);
      const mesh = this.scenery[sceneryAt(index)][variantAt(index, VARIANTS)];
      if (mesh) this.renderer.drawAhead(mesh, ahead);
    }
  }
}
