import { describe, expect, it } from 'vitest';
import type { Goal, Habit, Task } from '@/lib/types';
import { activityMap, appendLine, axis, fmtDelta, fmtMetric, habitTracker, headline, heatLevel, lifeWheel, measureWeek, METRICS, mondayOf, visibleMetrics, weekFromParam, weekHasData, weekLabel, type Src } from './calc';

const base = { createdAt: +new Date(2026, 0, 1), updatedAt: 0 }; const at = (d: string, h = 12) => +new Date(`${d}T${String(h).padStart(2, '0')}:00`);
const src = (p: Partial<Src> = {}): Src => ({ tasks: [], events: [], habits: [], habitLogs: [], focus: [], journal: [], health: [], transactions: [], goals: [], people: [], homeTasks: [], media: [], ...p });
const task = (id: string, day?: string, h?: number): Task => ({ ...base, id, title: id, status: day ? 'done' : 'todo', doneAt: day ? at(day, h) : undefined, priority: 3, tags: [], subtasks: [], order: 0 });
const habit = (id: string, x: Partial<Habit> = {}): Habit => ({ ...base, id, name: id, tone: 'anil', emoji: '', days: [0, 1, 2, 3, 4, 5, 6], target: 1, order: 0, ...x });
const log = (habitId: string, day: string, value = 1) => ({ ...base, id: `${habitId}:${day}`, habitId, day, value });
const MON = '2026-12-21', THU = '2026-12-24', LATER = '2027-01-10'; const ALL = METRICS.map((m) => m.id);

describe('semanas', () => {
  it('acha a segunda, inclusive no domingo e na virada do ano', () => { expect(mondayOf('2026-12-27')).toBe(MON); expect(mondayOf(MON)).toBe(MON); expect(mondayOf('2027-01-01')).toBe('2026-12-28'); });
  it('trata a rota', () => { expect(weekFromParam(undefined, THU)).toBe(MON); expect(weekFromParam('xx', THU)).toBe(MON); expect(weekFromParam('2026-99-99', THU)).toBe(MON); expect(weekFromParam('2027-02-01', THU)).toBe(MON); expect(weekFromParam('2026-12-16', THU)).toBe('2026-12-14'); });
  it('nomeia', () => { expect(weekLabel(MON)).toBe('21 a 27 de dezembro'); expect(weekLabel('2026-12-28')).toBe('28 de dez a 3 de jan'); });
});

describe('measureWeek', () => {
  it('usa o dia local da conclusão e ignora reabertas', () => {
    const w = measureWeek(src({ tasks: [task('a', MON, 23), task('b', '2026-12-27', 23), task('c', '2026-12-28', 0), { ...task('d', MON), status: 'todo' }] }), MON, LATER);
    expect(w.values.tarefas).toEqual([1, 0, 0, 0, 0, 0, 1]); expect(w.total.tarefas).toBe(2);
  });
  it('compara só os mesmos dias', () => {
    const s = src({ tasks: [task('a', '2026-12-14'), task('b', '2026-12-20')] });
    expect(measureWeek(s, '2026-12-14', THU, 4).total.tarefas).toBe(1); expect(measureWeek(s, '2026-12-14', THU).total.tarefas).toBe(2);
  });
  it('dias que não chegaram ficam sem valor', () => {
    const w = measureWeek(src({ transactions: [{ ...base, id: 'x', kind: 'saida', title: 'x', cents: 500, day: '2026-12-26', category: 'outros' }] }), MON, THU);
    expect(w.elapsed).toBe(4); expect(w.values.gastos.slice(4)).toEqual([null, null, null]); expect(w.total.gastos).toBe(0);
  });
  it('médias ignoram dias sem registro; entradas não são gasto', () => {
    const w = measureWeek(src({ journal: [{ ...base, id: MON, day: MON, mood: 4, text: '', gratitude: [], tags: [] }, { ...base, id: THU, day: THU, mood: 3, text: '', gratitude: [], tags: [] }], transactions: [{ ...base, id: 'x', kind: 'entrada', title: 'x', cents: 500, day: MON, category: 'extra' }] }), MON, LATER);
    expect(w.total.humor).toBe(3.5); expect(w.total.sono).toBeNull(); expect(w.total.gastos).toBe(0); expect(weekHasData(w, ['humor'])).toBe(true); expect(weekHasData(w, ['gastos', 'tarefas'])).toBe(false);
  });
  it('conta ocorrências de série', () => {
    const w = measureWeek(src({ events: [{ ...base, id: 'e', title: 'Treino', start: '2026-12-01T07:00', end: '2026-12-01T08:00', allDay: false, tone: 'anil', kind: 'treino', recurrence: { freq: 'weekly', interval: 1, byDay: [1, 3] } }] }), MON, LATER);
    expect(w.values.compromissos).toEqual([1, 0, 1, 0, 0, 0, 0]);
  });
});

describe('hábitos', () => {
  it('porcentagem sobre os dias previstos', () => {
    const s = src({ habits: [habit('a', { days: [1, 3] }), habit('b', { days: [1], target: 8 })], habitLogs: [log('a', MON), log('b', MON, 3)] });
    expect(measureWeek(s, MON, LATER).total.habitos).toBeCloseTo(1 / 3);
  });
  it('pendente hoje não é falta; antes de existir e depois de arquivado não conta', () => {
    const f = habitTracker([habit('a'), habit('novo', { createdAt: at(THU) }), habit('velho', { archived: true })], [log('velho', MON)], THU);
    expect(f(THU).due).toHaveLength(0); expect(f('2026-12-23').due.map((h) => h.id)).toEqual(['a']); expect(f(MON).due.map((h) => h.id)).toEqual(['a', 'velho']);
  });
});

describe('textos', () => {
  const w = measureWeek(src({ tasks: [task('a', MON), task('b', MON), task('c', THU)], focus: [{ ...base, id: 'f', day: MON, startedAt: 0, minutes: 95 }] }), MON, LATER);
  it('resume só o que existe', () => {
    expect(headline(w, ALL, false)).toEqual({ main: 'Você concluiu **3 tarefas** e focou por **1h35**.', extra: 'O dia com mais tarefas concluídas foi segunda, com 2.' });
    expect(headline(w, ['foco'], true).main).toBe('Até aqui, você focou por **1h35**.');
    expect(headline(measureWeek(src(), MON, THU), ALL, true)).toEqual({ main: 'A semana ainda está em branco.' });
  });
  it('descreve diferenças', () => {
    expect(fmtDelta('tarefas', 5, 2)).toBe('3 a mais'); expect(fmtDelta('habitos', .5, .51)).toBe('1 ponto a menos'); expect(fmtDelta('humor', 3.5, 3.5)).toBe('Igual'); expect(fmtDelta('sono', 7, null)).toBe('Sem registro antes'); expect(fmtDelta('sono', null, 7)).toBe('');
    expect(fmtMetric('sono', 6.5)).toBe('6h30'); expect(fmtMetric('humor', 3.64)).toBe('3,6 de 5');
  });
  it('acrescenta linha sem repetir', () => { expect(appendLine('', 'a')).toBe('a'); expect(appendLine('a\n', 'b')).toBe('a\nb'); expect(appendLine('a\nb', 'a')).toBe('a\nb'); });
});

it('eixo cobre o maior valor', () => {
  for (const [id, v] of [['tarefas', 3], ['tarefas', 37], ['foco', 130], ['gastos', 165000], ['gastos', 99999999], ['sono', 9.5], ['tarefas', 0]] as const) { const a = axis(id, [v, null]); expect(a.max).toBeGreaterThanOrEqual(v); expect(a.max).toBeGreaterThan(0); expect(a.ticks.length).toBeLessThanOrEqual(6); }
});
it('módulos ocultos somem', () => { expect(visibleMetrics(['tarefas', 'saude']).map((m) => m.id)).not.toContain('sono'); });
it('mapa soma as fontes visíveis e termina na semana atual', () => {
  const s = src({ tasks: [task('a', MON)], habits: [habit('h')], habitLogs: [log('h', MON)] });
  const m = activityMap(s, [], THU); expect(m).toHaveLength(13); expect(m[12][0]).toEqual({ day: MON, count: 2, future: false }); expect(m[12][4].future).toBe(true); expect(activityMap(s, ['habitos'], THU)[12][0].count).toBe(1);
  expect([0, 1, 8].map((n) => heatLevel(n, 8))).toEqual([0, 1, 4]);
});
it('roda junta meta, hábito e atividade', () => {
  const g: Goal = { ...base, id: 'g', title: 'g', area: 'saude', tone: 'folha', milestones: [{ id: '1', text: 'x', done: true }, { id: '2', text: 'y', done: false }], habitIds: ['h'], status: 'ativa' };
  const s = src({ goals: [g], habits: [habit('h', { createdAt: at('2026-12-23') })], habitLogs: [log('h', '2026-12-23')], health: [{ ...base, id: THU, day: THU, moveMin: 20 }] });
  const saude = lifeWheel(s, [], THU).find((a) => a.id === 'saude')!; expect(saude.score).toBeCloseTo((.5 + 1 + .25) / 3); expect(saude.parts).toHaveLength(3);
  expect(lifeWheel(s, ['metas', 'saude'], THU).every((a) => a.score === null)).toBe(true);
});
