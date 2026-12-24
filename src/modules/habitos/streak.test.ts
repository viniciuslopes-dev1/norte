import { describe, expect, it } from 'vitest';
import { fromNum, habitStats, toNum, weekday } from './streak';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const T = '2026-03-11'; // quarta
const on = (...days: string[]) => new Map(days.map((d) => [d, 1]));
const daily = { days: ALL, target: 1 };

describe('dias', () => {
  it('vai e volta e acerta o dia da semana', () => { for (const d of ['2024-02-29', '2026-03-11', '1969-12-31']) { expect(fromNum(toNum(d))).toBe(d); expect(weekday(toNum(d))).toBe(new Date(`${d}T12:00`).getDay()); } });
});
describe('sequência', () => {
  it('sem registros é zero', () => expect(habitStats(daily, new Map(), T)).toMatchObject({ current: 0, best: 0, total: 0, bestWeekday: undefined }));
  it('hoje feito conta', () => expect(habitStats(daily, on('2026-03-10', T), T).current).toBe(2));
  it('hoje pendente não quebra', () => expect(habitStats(daily, on('2026-03-09', '2026-03-10'), T).current).toBe(2));
  it('ontem em falta quebra e o recorde fica', () => expect(habitStats(daily, on('2026-03-07', '2026-03-08', '2026-03-09'), T)).toMatchObject({ current: 0, best: 3 }));
  it('pula dias não previstos', () => expect(habitStats({ days: [1, 3, 5], target: 1 }, on('2026-03-06', '2026-03-09', T), T)).toMatchObject({ current: 3, best: 3 }));
  it('dia extra não soma nem quebra', () => expect(habitStats({ days: [1, 3, 5], target: 1 }, on('2026-03-09', '2026-03-10'), T).current).toBe(1));
  it('contagem parcial não vale', () => expect(habitStats({ days: ALL, target: 8 }, new Map([['2026-03-09', 8], ['2026-03-10', 7], [T, 9]]), T)).toMatchObject({ current: 1, best: 1, total: 2 }));
  it('atravessa a virada do ano', () => expect(habitStats(daily, on('2025-12-30', '2025-12-31', '2026-01-01'), '2026-01-02').current).toBe(3));
  it('ignora dia futuro e registro zerado', () => expect(habitStats(daily, new Map([['2026-03-12', 1], ['2026-01-01', 0]]), T)).toMatchObject({ best: 0, total: 0, last30: { done: 0, planned: 0 } }));
  it('sem dias previstos não trava', () => expect(habitStats({ days: [], target: 1 }, on(T), T)).toMatchObject({ current: 0, best: 0 }));
});
describe('frequência', () => {
  it('30 dias, sem contar hoje pendente', () => expect(habitStats(daily, on('2026-01-01', '2026-03-10'), T).last30).toEqual({ done: 1, planned: 29 }));
  it('só conta desde que o hábito existe', () => expect(habitStats(daily, on('2026-03-10'), T, '2026-03-08').last30).toEqual({ done: 1, planned: 3 }));
  it('melhor dia da semana', () => expect(habitStats(daily, on('2026-03-01', '2026-03-02', '2026-03-09'), T).bestWeekday).toBe(1));
});
