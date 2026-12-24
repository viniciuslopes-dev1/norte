import { describe, expect, it } from 'vitest';
import { after, begin, carryOn, elapsed, FREE_CAP, hold, idle, isOver, longBreak, reading, type Timer } from './timer';
const T = 1_700_000_000_000, MIN = 60_000;
const run = (free = false) => begin(idle('2026-01-05'), T, 25, free);

describe('tempo do foco', () => {
  it('conta pelo relógio, mesmo depois de a aba dormir', () => {
    expect(elapsed(run(), T + 10 * MIN)).toBe(10 * MIN);
    expect(elapsed(run(), T + 300 * MIN)).toBe(25 * MIN);
    expect(isOver(run(), T + 25 * MIN - 1)).toBe(false);
    expect(isOver(run(), T + 25 * MIN)).toBe(true);
  });
  it('não conta o tempo pausado', () => {
    const p = hold(run(), T + 5 * MIN);
    expect(elapsed(p, T + 90 * MIN)).toBe(5 * MIN);
    expect(isOver(p, T + 90 * MIN)).toBe(false);
    const r = carryOn(p, T + 90 * MIN);
    expect(elapsed(r, T + 92 * MIN)).toBe(7 * MIN);
    expect(r.startedAt).toBe(T);
  });
  it('não volta se o relógio do aparelho for atrasado', () => expect(elapsed(run(), T - MIN)).toBe(0));
  it('mostra 25:00 no início e 00:00 só no fim', () => {
    expect(reading(run(), T, 25, false).text).toBe('25:00');
    expect(reading(run(), T + 25 * MIN - 1, 25, false).text).toBe('00:01');
    expect(reading(run(), T + 25 * MIN, 25, false).text).toBe('00:00');
    expect(reading(run(), T + 12.5 * MIN, 25, false).progress).toBe(.5);
  });
  it('modo livre conta para cima e para em três horas', () => {
    expect(reading(run(true), T + 75 * MIN, 25, true)).toMatchObject({ text: '75:00', progress: .25 });
    expect(elapsed(run(true), T + 500 * MIN)).toBe(FREE_CAP);
  });
});
describe('ciclo', () => {
  it('três pausas curtas, uma longa e recomeça', () => {
    let t: Timer = idle('2026-01-05'); const seen: string[] = [];
    for (let i = 0; i < 9; i++) { seen.push(t.phase); t = after(begin(t, T, 25, false), 25); }
    expect(seen).toEqual(['foco', 'pausa', 'foco', 'pausa', 'foco', 'pausa', 'foco', 'longa', 'foco']);
    expect(t.round).toBe(1);
  });
  it('pausa é sempre cronometrada, mesmo no modo livre', () => {
    const t = after(run(true), 40);
    expect(t).toMatchObject({ phase: 'pausa', round: 0 });
    expect(begin(t, T, 5, true)).toMatchObject({ free: false, totalMs: 5 * MIN });
  });
  it('pausa longa é o triplo, até meia hora', () => expect([3, 5, 10, 20].map(longBreak)).toEqual([9, 15, 30, 30]));
});
