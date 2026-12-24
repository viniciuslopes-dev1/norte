import { expect, test } from 'vitest';
import { balance, earn, levelAt, levelOf, streaks, sum, type EarnSource, type Gain } from './sois';

const D = '2026-03-11'; // quarta
const at = (d: string) => new Date(`${d}T12:00`).getTime();
const base = { createdAt: at('2026-03-01'), updatedAt: at(D) };
const src = (p: object): EarnSource => ({ tasks: [], habits: [], habitLogs: [], focus: [], journal: [], goals: [], reviews: [], health: [], waterGoalMl: 2000, ...p }) as EarnSource;
const task = (priority: number, d = D) => ({ ...base, status: 'done', priority, doneAt: at(d) });
const habit = (id: string, x: object = {}) => ({ ...base, id, days: [0, 1, 2, 3, 4, 5, 6], target: 1, ...x });
const log = (habitId: string, value = 1, day = D) => ({ ...base, habitId, day, value });
const of = (g: Gain[], o: string) => g.filter((x) => x.origin === o).reduce((a, x) => a + x.points, 0);

test('tarefas: 10, urgente 20 e teto diário', () => {
  expect(sum(earn(src({ tasks: [task(3), task(1), { ...task(3), status: 'todo' }] }), D))).toBe(30);
  expect(sum(earn(src({ tasks: Array.from({ length: 40 }, () => task(3)) }), D))).toBe(100);
  expect(sum(earn(src({ tasks: [...Array.from({ length: 4 }, () => task(1)), ...Array.from({ length: 9 }, () => task(3))] }), D))).toBe(100);
  expect(sum(earn(src({ tasks: [...Array.from({ length: 12 }, () => task(3)), ...Array.from({ length: 12 }, () => task(3, '2026-03-10'))] }), D))).toBe(200);
});
test('hábitos: 5 cada, 10 no dia completo, meta parcial não conta', () => {
  const habits = [habit('a'), habit('b', { target: 8 })];
  expect(sum(earn(src({ habits, habitLogs: [log('a'), log('b', 8)] }), D))).toBe(20);
  expect(sum(earn(src({ habits, habitLogs: [log('a'), log('b', 7)] }), D))).toBe(5);
  expect(sum(earn(src({ habits, habitLogs: [log('a', 0)] }), D))).toBe(0);
});
test('criar, arquivar ou excluir hábito não tira pontos do passado', () => {
  const past = [log('a', 1, '2026-03-05')];
  expect(sum(earn(src({ habits: [habit('a'), habit('novo', { createdAt: at(D) })], habitLogs: past }), D))).toBe(15);
  expect(sum(earn(src({ habits: [habit('a', { archived: true })], habitLogs: past }), D))).toBe(15);
  expect(sum(earn(src({ habitLogs: past }), D))).toBe(5);
});
test('foco soma o dia antes de dividir por 5; diário e água', () => {
  const g = earn(src({ focus: [{ day: D, minutes: 13 }, { day: D, minutes: 13 }], journal: [{ day: D, text: 'Oi' }, { day: '2026-03-10', text: '  ' }], health: [{ day: D, waterMl: 2000 }, { day: '2026-03-10', waterMl: 1999 }] }), D);
  expect([of(g, 'foco'), of(g, 'diario'), of(g, 'agua')]).toEqual([5, 5, 3]);
});
test('metas, etapas sem data e revisão dentro da própria semana', () => {
  const g = earn(src({ goals: [{ ...base, status: 'concluida', doneAt: at(D), milestones: [{ done: true }, { done: true }, { done: false }] }], reviews: [{ ...base, createdAt: at(D), week: '2026-03-02', wins: 'x', stuck: '', next: '' }, { ...base, week: D, wins: '', stuck: '', next: '' }] }), D);
  expect([of(g, 'etapa'), of(g, 'meta'), of(g, 'revisao')]).toEqual([50, 100, 30]);
  expect(g.find((x) => x.origin === 'etapa')!.day).toBeUndefined();
  expect(g.find((x) => x.origin === 'revisao')!.day).toBe('2026-03-08');
});
test('registro no futuro não rende', () => expect(earn(src({ journal: [{ day: '2026-03-12', text: 'x' }] }), D)).toEqual([]));
test('saldo desconta compras e não fica negativo', () => {
  const g = earn(src({ tasks: [task(1)] }), D);
  expect(balance(g, [{ cost: 5 }] as any)).toBe(15); expect(balance(g, [{ cost: 50 }] as any)).toBe(0);
});
test('sequência: hoje em branco não interrompe', () => {
  const g = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-09', '2026-03-10'].map((day) => ({ day, origin: 'diario', count: 1, points: 5 }) as Gain);
  expect(streaks(g, D)).toMatchObject({ current: 2, best: 3 }); expect(streaks(g, '2026-03-13').current).toBe(0);
});
test('níveis: curva crescente e limites exatos', () => {
  expect([1, 2, 3, 4].map(levelAt)).toEqual([0, 80, 200, 360]);
  expect(levelOf(0)).toMatchObject({ n: 1, progress: 0 }); expect(levelOf(79).n).toBe(1); expect(levelOf(80)).toMatchObject({ n: 2, missing: 120 });
  expect(levelOf(99999).name).toBe('Norte verdadeiro');
});
