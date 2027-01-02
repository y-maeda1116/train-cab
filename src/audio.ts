import type { Place } from './course';
import { MAX_SPEED } from './drive';
import type { Phase } from './station';
import type { Volume } from './volume';

/**
 * 音はすべてブラウザの中で作る（録音した音や、実在の鉄道のメロディは使わない）。
 * ブラウザの決まりで、最初に画面を触るまでは鳴らせない。触ったときに unlock を呼ぶ。
 */

/** レールのつなぎ目の間隔（m） */
const JOINT_SPACING = 25;
/** 音を混ぜるときの大きさ */
const MIX = 0.5;
/** 選んだ音の大きさごとの倍率。「おおきい」でも、耳の近くでうるさすぎない大きさにとどめる */
const LOUDNESS: Record<Volume, number> = { 0: 0, 1: 0.35, 2: 1, 3: 1.7 };
/** これより大きい波は、割れないように丸める */
const KNEE = 0.75;
const CEILING = 0.95;
/** 丸める前の波の、いちばん大きい高さの見込み */
const HEADROOM = 4;

/** 大きすぎる波を、なめらかに CEILING の中へ収める */
export function soften(value: number): number {
  const size = Math.abs(value);
  if (size <= KNEE) return value;
  const room = CEILING - KNEE;
  return Math.sign(value) * (KNEE + room * Math.tanh((size - KNEE) / room));
}
/** 1 両の中の車輪の位置（m）。つなぎ目を「ガタン、ゴトン」と越える */
const WHEELS = [0, 2.1, 13.8, 15.9] as const;
/** 警笛のいちばん短い長さ・長い長さ（秒）。押しっぱなしでも鳴り続けない */
const HORN_MIN = 0.35;
const HORN_MAX = 2.5;

/** from から to へ進む間に越えた、レールのつなぎ目の数 */
export function jointsCrossed(from: number, to: number): number {
  return Math.max(0, Math.floor(to / JOINT_SPACING) - Math.floor(from / JOINT_SPACING));
}

/** 場所による、走る音の違い。roll は大きさ、tone は高さ、clack はつなぎ目の音の大きさ */
const PLACES: Record<Place, { roll: number; tone: number; clack: number }> = {
  open: { roll: 1, tone: 1, clack: 1 },
  bridge: { roll: 1.5, tone: 1.7, clack: 1.5 },
  tunnel: { roll: 1.7, tone: 0.8, clack: 1.2 },
};

/** [高さ（Hz）, 鳴らし始め（秒）, 長さ（秒）] */
type Note = readonly [number, number, number];

/** 駅で鳴らすふし。どれもこのあそびのために作ったもの */
const TUNES: Record<'arrive' | 'perfect' | 'door' | 'bell' | 'sample', readonly Note[]> = {
  arrive: [[587, 0, 0.5], [784, 0.18, 0.9]],
  perfect: [[587, 0, 0.3], [784, 0.14, 0.3], [988, 0.28, 0.3], [1175, 0.42, 0.4], [1568, 0.6, 1.1]],
  door: [[988, 0, 0.35], [740, 0.22, 0.6]],
  sample: [[784, 0, 0.5]],
  bell: [
    [659, 0, 0.5], [988, 0.2, 0.5], [880, 0.4, 0.5], [740, 0.8, 0.5], [659, 1, 0.5], [880, 1.2, 0.5],
    [1109, 1.6, 0.5], [988, 1.8, 0.5], [740, 2, 0.5], [880, 2.4, 1.2],
  ],
};

/** 音の速さ（m/s）。近づくと高く、遠ざかると低く聞こえるようにする */
const SOUND_SPEED = 340;

export interface Running {
  readonly speed: number;
  /** 0（惰行・停止）〜 1（加速中） */
  readonly power: number;
  /** このコマで越えた、つなぎ目の数 */
  readonly joints: number;
  readonly place: Place;
  /** すれ違う電車の近さ（0〜1） */
  readonly passing: number;
}

interface Graph {
  readonly context: AudioContext;
  readonly master: GainNode;
  /** 選んだ音の大きさをかける所 */
  readonly output: GainNode;
  readonly noise: AudioBuffer;
  readonly motor: readonly OscillatorNode[];
  readonly motorGain: GainNode;
  readonly rollFilter: BiquadFilterNode;
  readonly rollGain: GainNode;
  readonly passGain: GainNode;
}

function createNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  let low = 0;
  const samples = Float32Array.from({ length: buffer.length }, () => {
    low = low * 0.96 + (Math.random() * 2 - 1) * 0.28;
    return Math.max(-1, Math.min(1, low));
  });
  buffer.copyToChannel(samples, 0);
  return buffer;
}

function createGraph(): Graph {
  const context = new AudioContext();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  const output = context.createGain();
  const softener = context.createWaveShaper();
  const steps = 2048;
  softener.curve = Float32Array.from({ length: steps * 2 + 1 }, (_, i) => soften((i / steps - 1) * HEADROOM));
  limiter.connect(output).connect(softener).connect(context.destination);
  const master = context.createGain();
  master.gain.value = MIX;
  master.connect(limiter);

  const motorGain = context.createGain();
  motorGain.gain.value = 0;
  const motorFilter = context.createBiquadFilter();
  motorFilter.type = 'lowpass';
  motorFilter.frequency.value = 700;
  motorFilter.connect(motorGain).connect(master);
  const motor = (['sawtooth', 'triangle'] as const).map((type) => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.connect(motorFilter);
    oscillator.start();
    return oscillator;
  });

  const noise = createNoise(context);
  const roll = context.createBufferSource();
  roll.buffer = noise;
  roll.loop = true;
  const rollFilter = context.createBiquadFilter();
  rollFilter.type = 'lowpass';
  const rollGain = context.createGain();
  rollGain.gain.value = 0;
  roll.connect(rollFilter).connect(rollGain).connect(master);
  const passFilter = context.createBiquadFilter();
  passFilter.type = 'bandpass';
  passFilter.frequency.value = 620;
  passFilter.Q.value = 0.5;
  const passGain = context.createGain();
  passGain.gain.value = 0;
  roll.connect(passFilter).connect(passGain).connect(master);
  roll.start();

  return { context, master, output, noise, motor, motorGain, rollFilter, rollGain, passGain };
}

export class TrainAudio {
  private graph: Graph | null = null;
  private unavailable = false;
  private tune: GainNode | null = null;
  private horn: { gain: GainNode; startedAt: number; oscillators: readonly OscillatorNode[] } | null = null;

  constructor(private volume: Volume) {}

  /** 画面を触ったときに呼ぶ。何度呼んでもよい */
  unlock(): void {
    if (this.unavailable) return;
    if (!this.graph) {
      try {
        this.graph = createGraph();
        this.graph.output.gain.value = LOUDNESS[this.volume] / HEADROOM;
      } catch (err) {
        // 音が出せない端末でも、あそべるようにする
        this.unavailable = true;
        console.warn('音を準備できませんでした', err);
        return;
      }
    }
    if (this.graph.context.state !== 'running') void this.graph.context.resume().catch(() => undefined);
  }

  /** 画面が隠れたときに止める。戻ったら resume で鳴らす */
  suspend(): void {
    this.hornUp();
    void this.graph?.context.suspend().catch(() => undefined);
  }

  resume(): void {
    void this.graph?.context.resume().catch(() => undefined);
  }

  setVolume(volume: Volume): void {
    this.volume = volume;
    if (!this.graph) return;
    const { context, output } = this.graph;
    output.gain.setTargetAtTime(LOUDNESS[volume] / HEADROOM, context.currentTime, 0.02);
  }

  /** 選んだ音の大きさが分かるように、短く鳴らす。駅のふしは止めない */
  sample(): void {
    this.ring(TUNES.sample);
  }

  /** 速さと場所に合わせて、走る音を変える */
  update({ speed, power, joints, place, passing }: Running): void {
    const graph = this.graph;
    if (!graph || graph.context.state !== 'running') return;
    const now = graph.context.currentTime;
    const ratio = speed / MAX_SPEED;
    const { roll, tone, clack } = PLACES[place];
    graph.motor.forEach((oscillator, i) => {
      oscillator.frequency.setTargetAtTime((48 + speed * 11) * (i === 0 ? 1 : 2.02), now, 0.05);
    });
    const moving = Math.min(1, speed / 1.5);
    graph.motorGain.gain.setTargetAtTime(moving * (0.025 + 0.06 * power), now, 0.08);
    graph.rollFilter.frequency.setTargetAtTime((160 + ratio * 900) * tone, now, 0.1);
    graph.rollGain.gain.setTargetAtTime(moving * (0.05 + 0.2 * ratio) * roll, now, 0.1);
    graph.passGain.gain.setTargetAtTime(passing * 0.6, now, 0.06);
    if (joints > 0) {
      for (const offset of WHEELS) this.clack(now + Math.min(3, offset / Math.max(speed, 3)), (0.16 + 0.2 * ratio) * clack);
    }
  }

  /** 踏切の「カン」。approach は踏切へ近づく速さ（遠ざかっているときは負） */
  bell(volume: number, approach: number): void {
    const graph = this.graph;
    if (!graph || graph.context.state !== 'running' || volume <= 0.01) return;
    const { context, master } = graph;
    const now = context.currentTime;
    const shift = SOUND_SPEED / (SOUND_SPEED - approach);
    // 金属らしく聞こえるよう、整数倍でない高さの音を重ねる
    for (const [frequency, level, length] of [[640, 0.2, 0.42], [1010, 0.09, 0.3], [1730, 0.05, 0.16]] as const) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency * shift;
      gain.gain.setValueAtTime(level * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + length);
      oscillator.connect(gain).connect(master);
      oscillator.start(now);
      oscillator.stop(now + length);
    }
  }

  /** 駅での段階に合わせて、チャイムやベルを鳴らす */
  announce(phase: Phase, perfect: boolean): void {
    switch (phase) {
      case 'arrive':
        this.play(perfect ? TUNES.perfect : TUNES.arrive);
        break;
      case 'board':
      case 'close':
        this.play(TUNES.door);
        this.hiss();
        break;
      case 'bell':
        this.play(TUNES.bell);
        break;
      case 'run':
        break;
    }
  }

  /** 鳴っているふしを止める */
  hush(): void {
    if (!this.graph || !this.tune) return;
    this.tune.gain.setTargetAtTime(0, this.graph.context.currentTime, 0.04);
    this.tune = null;
  }

  private play(notes: readonly Note[]): void {
    this.hush();
    this.tune = this.ring(notes);
  }

  private ring(notes: readonly Note[]): GainNode | null {
    const graph = this.graph;
    if (!graph || graph.context.state !== 'running') return null;
    const { context, master } = graph;
    const now = context.currentTime + 0.03;
    const tune = context.createGain();
    tune.gain.value = 0.75;
    tune.connect(master);
    for (const [frequency, at, length] of notes) {
      // 鉄琴のような、やわらかい音
      for (const [multiple, level] of [[1, 1], [4, 0.12]] as const) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = multiple === 1 ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency * multiple;
        gain.gain.setValueAtTime(0, now + at);
        gain.gain.linearRampToValueAtTime(level, now + at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + at + length / (multiple === 1 ? 1 : 2));
        oscillator.connect(gain).connect(tune);
        oscillator.start(now + at);
        oscillator.stop(now + at + length + 0.05);
      }
    }
    return tune;
  }

  /** 止まったときの「ぷしゅー」 */
  hiss(): void {
    this.burst(0, 0.7, 3200, 0.9, 'highpass');
  }

  hornDown(): void {
    const graph = this.graph;
    if (!graph || this.horn) return;
    const { context, master } = graph;
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.05);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1700;
    gain.connect(filter).connect(master);
    const oscillators = [349, 440, 523].map((frequency, i) => {
      const oscillator = context.createOscillator();
      oscillator.type = i === 2 ? 'triangle' : 'sawtooth';
      oscillator.frequency.setValueAtTime(frequency * 0.94, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency, now + 0.09);
      oscillator.connect(gain);
      oscillator.start(now);
      return oscillator;
    });
    this.horn = { gain, startedAt: now, oscillators };
    this.fadeHorn(now + HORN_MAX);
  }

  hornUp(): void {
    if (!this.horn || !this.graph) return;
    this.fadeHorn(Math.max(this.graph.context.currentTime, this.horn.startedAt + HORN_MIN));
    this.horn = null;
  }

  private fadeHorn(at: number): void {
    if (!this.horn) return;
    const { gain, oscillators } = this.horn;
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(0, at, 0.07);
    for (const oscillator of oscillators) oscillator.stop(at + 0.6);
  }

  private clack(at: number, volume: number): void {
    const graph = this.graph;
    if (!graph) return;
    const delay = at - graph.context.currentTime;
    this.burst(delay, 0.09, 420, volume * 1.6, 'lowpass');
    const { context, master } = graph;
    const thump = context.createOscillator();
    const gain = context.createGain();
    thump.frequency.setValueAtTime(105, at);
    thump.frequency.exponentialRampToValueAtTime(52, at + 0.1);
    gain.gain.setValueAtTime(volume * 0.5, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.13);
    thump.connect(gain).connect(master);
    thump.start(at);
    thump.stop(at + 0.15);
  }

  private burst(delay: number, length: number, frequency: number, volume: number, type: BiquadFilterType): void {
    const graph = this.graph;
    if (!graph) return;
    const { context, master, noise } = graph;
    const at = context.currentTime + Math.max(0, delay);
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(filter).connect(gain).connect(master);
    source.start(at, Math.random());
    source.stop(at + length);
  }
}
