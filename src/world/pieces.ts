import { PORTAL, type SceneryKind } from '../course';
import type { MeshBuilder } from '../gl/mesh';
import { buildBridge, buildCrossing, buildSea, buildTunnel } from './landmarks';
import { createRandom } from './random';
import { buildField, buildForest, buildTown, buildTrack, type Random } from './scenery';

/** 景色の種類と、部品の作り方の対応 */

interface Piece {
  /** 見た目ちがいの数 */
  readonly variants: number;
  readonly build: (random: Random, variant: number) => MeshBuilder;
}

const PIECES: Record<SceneryKind, Piece> = {
  town: { variants: 4, build: buildTown },
  field: { variants: 4, build: buildField },
  forest: { variants: 4, build: buildForest },
  sea: { variants: 4, build: buildSea },
  crossing: { variants: 1, build: buildCrossing },
  bridgeIn: { variants: 1, build: (random) => buildBridge(random, 0, 'in') },
  bridge: { variants: 3, build: (random, variant) => buildBridge(random, variant, null) },
  bridgeOut: { variants: 1, build: (random) => buildBridge(random, 0, 'out') },
  tunnelIn: { variants: 1, build: (random) => buildTunnel(random, 'in') },
  tunnel: { variants: 1, build: (random) => buildTunnel(random, null) },
  tunnelOut: { variants: 1, build: (random) => buildTunnel(random, 'out') },
};

export const SCENERY_KINDS = Object.keys(PIECES) as readonly SceneryKind[];

/** 1 種類の景色の部品を、見た目ちがいの数だけ作る */
export function buildScenery(kind: SceneryKind): readonly MeshBuilder[] {
  const { variants, build } = PIECES[kind];
  return Array.from({ length: variants }, (_, i) => build(createRandom(i * 7919 + kind.length * 104729), i));
}

/** その景色に敷く線路。トンネルの中は暗く、鉄橋とトンネルには架線柱を立てない */
export type TrackKind = 'open' | 'plain' | 'tunnelIn' | 'tunnel' | 'tunnelOut';

export function trackFor(kind: SceneryKind): TrackKind {
  switch (kind) {
    case 'bridgeIn':
    case 'bridge':
    case 'bridgeOut':
    case 'crossing':
      return 'plain';
    case 'tunnelIn':
    case 'tunnel':
    case 'tunnelOut':
      return kind;
    default:
      return 'open';
  }
}

const TUNNEL_SHADE = 0.5;

export function buildTracks(): Record<TrackKind, MeshBuilder> {
  return {
    open: buildTrack(),
    plain: buildTrack(false),
    tunnelIn: buildTrack(false).darken(TUNNEL_SHADE, PORTAL + 1),
    tunnel: buildTrack(false).darken(TUNNEL_SHADE),
    tunnelOut: buildTrack(false).darken(TUNNEL_SHADE, -Infinity, PORTAL - 1),
  };
}
