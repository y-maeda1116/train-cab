import { describe, expect, it } from 'vitest';
import { jointsCrossed, TrainAudio } from '../src/audio';

describe('jointsCrossed', () => {
  it('25m ごとのつなぎ目を、越えた数だけ数える', () => {
    expect(jointsCrossed(0, 24.9)).toBe(0);
    expect(jointsCrossed(24.9, 25)).toBe(1);
    expect(jointsCrossed(10, 80)).toBe(3);
    expect(jointsCrossed(30, 30)).toBe(0);
  });
});

describe('TrainAudio', () => {
  it('音を出せない端末でも、例外を出さない', () => {
    // jsdom には AudioContext がない
    const audio = new TrainAudio(false);
    expect(() => {
      audio.unlock();
      audio.hornDown();
      audio.hornUp();
      audio.update({ speed: 10, power: 1, joints: 1, place: 'tunnel', passing: 1 });
      audio.bell(1, 10);
      audio.hiss();
      audio.announce('bell', false);
      audio.hush();
      audio.setMuted(true);
      audio.suspend();
      audio.resume();
    }).not.toThrow();
  });
});
