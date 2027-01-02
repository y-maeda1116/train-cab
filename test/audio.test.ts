import { describe, expect, it } from 'vitest';
import { jointsCrossed, soften, TrainAudio } from '../src/audio';

describe('jointsCrossed', () => {
  it('25m ごとのつなぎ目を、越えた数だけ数える', () => {
    expect(jointsCrossed(0, 24.9)).toBe(0);
    expect(jointsCrossed(24.9, 25)).toBe(1);
    expect(jointsCrossed(10, 80)).toBe(3);
    expect(jointsCrossed(30, 30)).toBe(0);
  });
});

describe('soften', () => {
  it('ふつうの波は変えず、大きすぎる波は割れない高さに収める', () => {
    expect(soften(0.5)).toBe(0.5);
    expect(soften(-0.7)).toBe(-0.7);
    for (const value of [0.8, 1, 2, 4]) {
      expect(soften(value)).toBeLessThanOrEqual(0.95);
      expect(soften(value)).toBeGreaterThan(0.75);
      expect(soften(-value)).toBe(-soften(value));
    }
    expect(soften(1)).toBeGreaterThan(soften(0.8));
  });
});

describe('TrainAudio', () => {
  it('音を出せない端末でも、例外を出さない', () => {
    // jsdom には AudioContext がない
    const audio = new TrainAudio(2);
    expect(() => {
      audio.unlock();
      audio.hornDown();
      audio.hornUp();
      audio.update({ speed: 10, power: 1, joints: 1, place: 'tunnel', passing: 1 });
      audio.bell(1, 10);
      audio.hiss();
      audio.announce('bell', false);
      audio.hush();
      audio.setVolume(3);
      audio.sample();
      audio.suspend();
      audio.resume();
    }).not.toThrow();
  });
});
