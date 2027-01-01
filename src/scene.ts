import {
  BEND_SAMPLES,
  CHUNK_LENGTH,
  platformAt,
  sceneryAt,
  VIEW_DISTANCE,
  variantAt,
  writeBendTable,
  type SceneryKind,
} from './course';
import { litLamp, type Crossing } from './crossing';
import type { MeshBuilder } from './gl/mesh';
import { Renderer, type Mesh } from './gl/renderer';
import { TRAIN_VARIANTS, type Oncoming } from './traffic';
import { buildGateArm, buildLamps, GATES, SIGNALS } from './world/landmarks';
import { buildScenery, buildTracks, SCENERY_KINDS, trackFor, type TrackKind } from './world/pieces';
import { OTHER_TRACK } from './world/scenery';
import { buildPlatforms } from './world/station';
import { buildSky, HORIZON_COLOR } from './world/sky';
import { buildTrain } from './world/train';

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
  readonly crossing: Crossing;
  readonly train: Oncoming | null;
  /** トンネルの暗さ（0=外 〜 1=中） */
  readonly dark: number;
}

/** 遮断機が上がっているときの角度（ラジアン） */
const GATE_OPEN = 1.45;

/** 窓の外の景色。最初に部品を全部作り、走っている間は並べ直すだけにする */
export class Scene {
  private readonly renderer: Renderer;
  private readonly sky: Mesh;
  private readonly tracks: ReadonlyMap<TrackKind, Mesh>;
  private readonly scenery: ReadonlyMap<SceneryKind, readonly Mesh[]>;
  private readonly platforms: readonly Mesh[];
  private readonly trains: readonly Mesh[];
  private readonly gateArm: Mesh;
  private readonly lampsOff: Mesh;
  private readonly lampsOn: readonly [Mesh, Mesh];
  private readonly bend = new Float32Array(BEND_SAMPLES * 4);

  constructor(gl: WebGL2RenderingContext) {
    const renderer = new Renderer(gl);
    const upload = (builder: MeshBuilder) => renderer.createMesh(builder.build());
    this.renderer = renderer;
    this.sky = upload(buildSky());
    this.tracks = new Map(
      Object.entries(buildTracks()).map(([kind, builder]) => [kind as TrackKind, upload(builder)]),
    );
    this.scenery = new Map(SCENERY_KINDS.map((kind) => [kind, buildScenery(kind).map(upload)]));
    this.platforms = buildPlatforms().map(upload);
    this.trains = Array.from({ length: TRAIN_VARIANTS }, (_, i) => upload(buildTrain(i)));
    this.gateArm = upload(buildGateArm());
    this.lampsOff = upload(buildLamps(null));
    this.lampsOn = [upload(buildLamps(0)), upload(buildLamps(1))];
    renderer.warmUp([
      ...this.tracks.values(),
      ...[...this.scenery.values()].flat(),
      ...this.platforms,
      ...this.trains,
      this.gateArm,
      this.lampsOff,
      ...this.lampsOn,
    ]);
  }

  render({ distance, heading, sway, crossing, train, dark }: Pose): void {
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    writeBendTable(distance, this.bend);
    this.renderer.begin({
      bend: this.bend,
      sun: [SUN[0] * cos - SUN[2] * sin, SUN[1], SUN[0] * sin + SUN[2] * cos],
      fogColor: FOG_COLOR,
      // トンネルの中では、外の明るい霞が壁にかからないよう、遠くへ離す
      fogRange: [170 + 150 * dark, VIEW_DISTANCE - CHUNK_LENGTH * (1 - dark)],
      eye: [sway, EYE_HEIGHT],
      horizon: HORIZON,
    });
    this.renderer.drawSky(this.sky, heading, 0);

    const first = Math.floor(distance / CHUNK_LENGTH);
    const last = Math.floor((distance + VIEW_DISTANCE) / CHUNK_LENGTH);
    // 手前から描く（奥の隠れた所を塗らずに済む）
    for (let index = first; index <= last; index++) {
      const ahead = index * CHUNK_LENGTH - distance;
      const kind = sceneryAt(index);
      const platform = platformAt(index);
      // ホームの上に架線柱が立たないようにする
      const track = this.tracks.get(platform === null ? trackFor(kind) : 'plain');
      if (track) this.renderer.drawAhead(track, ahead);
      const pieces = this.scenery.get(kind) ?? [];
      const piece = pieces[variantAt(index, pieces.length)];
      if (piece) this.renderer.drawAhead(piece, ahead);
      const stop = platform === null ? undefined : this.platforms[platform];
      if (stop) this.renderer.drawAhead(stop, ahead);
      if (kind === 'crossing') this.drawCrossing(ahead, crossing.index === index ? crossing : null);
    }

    const body = train && this.trains[train.variant];
    if (train && body) this.renderer.drawAt(body, OTHER_TRACK, 0, train.ahead);
  }

  /** 踏切の動くところ。active は鳴っているときの状態 */
  private drawCrossing(ahead: number, active: Crossing | null): void {
    const pitch = GATE_OPEN * (1 - (active?.lowered ?? 0));
    for (const [x, y, z] of GATES) this.renderer.drawAt(this.gateArm, x, y, ahead + z, pitch);
    const lamps = active ? this.lampsOn[litLamp(active)] : this.lampsOff;
    for (const [x, y, z] of SIGNALS) this.renderer.drawAt(lamps, x, y, ahead + z);
  }
}
