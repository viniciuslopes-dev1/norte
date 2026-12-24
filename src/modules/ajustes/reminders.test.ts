import { describe, expect, it } from 'vitest';
import { dueReminders, type ReminderSources } from './due';

const at = (s: string) => new Date(`${s}:00`);
const run = (now: string, s: object) => dueReminders({ events: [], tasks: [], habits: [], habitLogs: [], meds: [], medLogs: [], bills: [], people: [], ...s } as ReminderSources, at(now));
const base = { createdAt: 0, updatedAt: 0 };
const ev = { ...base, id: 'e', title: 'Dentista', start: '2026-03-11T16:00', end: '2026-03-11T17:00', allDay: false, tone: 'anil', kind: 'consulta', reminders: [15] };
const all = [0, 1, 2, 3, 4, 5, 6];

describe('eventos', () => {
  it('avisa do horário do lembrete até pouco depois do começo', () => {
    expect(run('2026-03-11T15:44', { events: [ev] })).toEqual([]);
    expect(run('2026-03-11T15:45', { events: [ev] })[0].body).toBe('Começa em 15 min');
    expect(run('2026-03-11T16:05', { events: [ev] })[0].body).toBe('Começou às 16:00');
    expect(run('2026-03-11T16:10', { events: [ev] })).toEqual([]);
  });
  it('com dois avisos vencidos, fica o mais próximo, e as chaves diferem', () => {
    const events = [{ ...ev, reminders: [1440, 15] }];
    const a = run('2026-03-10T16:00', { events }); const b = run('2026-03-11T15:50', { events });
    expect(a).toHaveLength(1); expect(a[0].body).toBe('Amanhã às 16:00');
    expect(b).toHaveLength(1); expect(b[0].key).not.toBe(a[0].key);
  });
  it('mudar o horário gera outra chave', () => {
    const b = { ...ev, start: '2026-03-11T16:02' };
    expect(run('2026-03-11T15:50', { events: [ev] })[0].key).not.toBe(run('2026-03-11T15:50', { events: [b] })[0].key);
  });
  it('série: cada ocorrência avisa, menos as removidas', () => {
    const events = [{ ...ev, recurrence: { freq: 'weekly', interval: 1 }, exceptions: ['2026-03-25'] }];
    expect(run('2026-03-18T15:50', { events })).toHaveLength(1);
    expect(run('2026-03-25T15:50', { events })).toEqual([]);
  });
  it('lembrete de um evento logo após a meia-noite sai na véspera', () => {
    const events = [{ ...ev, start: '2026-03-12T00:05', end: '2026-03-12T01:00' }];
    expect(run('2026-03-11T23:50', { events })).toHaveLength(1);
  });
  it('dia inteiro conta a partir das 9h', () => {
    const events = [{ ...ev, allDay: true, start: '2026-03-11T00:00', end: '2026-03-11T23:59', reminders: [0] }];
    expect(run('2026-03-11T08:59', { events })).toEqual([]);
    expect(run('2026-03-11T20:00', { events })[0].body).toBe('Hoje, o dia todo');
  });
  it('quem criou depois da hora do aviso não é avisado na hora', () => {
    expect(run('2026-03-11T15:50', { events: [{ ...ev, createdAt: +at('2026-03-11T15:49') }] })).toEqual([]);
  });
});
describe('tarefas, hábitos e remédios', () => {
  const task = { ...base, id: 't', title: 'Proposta', status: 'todo', priority: 1, due: '2026-03-11', dueTime: '11:00', tags: [], subtasks: [], order: 1 };
  it('tarefa na hora, por três horas, se não concluída', () => {
    expect(run('2026-03-11T11:00', { tasks: [task] })).toHaveLength(1);
    expect(run('2026-03-11T14:00', { tasks: [task] })).toEqual([]);
    expect(run('2026-03-11T11:00', { tasks: [{ ...task, status: 'done' }] })).toEqual([]);
    expect(run('2026-03-11T11:00', { tasks: [{ ...task, dueTime: undefined }] })).toEqual([]);
  });
  const habit = { ...base, id: 'h', name: 'Água', tone: 'anil', emoji: '', days: [3], target: 8, time: '10:00', order: 1 };
  it('hábito só no dia dele e enquanto não bateu a meta', () => {
    const log = (value: number) => [{ ...base, id: 'h:2026-03-11', habitId: 'h', day: '2026-03-11', value }];
    expect(run('2026-03-11T10:30', { habits: [habit], habitLogs: log(7) })).toHaveLength(1);
    expect(run('2026-03-11T10:30', { habits: [habit], habitLogs: log(8) })).toEqual([]);
    expect(run('2026-03-12T10:30', { habits: [habit] })).toEqual([]);
    expect(run('2026-03-11T10:30', { habits: [{ ...habit, archived: true }] })).toEqual([]);
  });
  const med = { ...base, id: 'm', name: 'Vitamina D', times: ['08:00', '10:00'], days: all, active: true };
  it('remédio: cada horário por si, respeitando fim e pausa', () => {
    expect(run('2026-03-11T10:00', { meds: [med] })).toHaveLength(2);
    expect(run('2026-03-11T10:00', { meds: [med], medLogs: [{ ...base, id: 'm:2026-03-11:08:00', medId: 'm', day: '2026-03-11', time: '08:00' }] })).toHaveLength(1);
    expect(run('2026-03-11T10:00', { meds: [{ ...med, until: '2026-03-10' }] })).toEqual([]);
    expect(run('2026-03-11T10:00', { meds: [{ ...med, active: false }] })).toEqual([]);
  });
});
describe('contas e aniversários', () => {
  const bill = { ...base, id: 'b', name: 'Energia', cents: 1000, dueDay: 31, category: 'moradia', active: true, paidMonths: [] };
  const ana = { ...base, id: 'p', name: 'Ana', tone: 'rosa', birthday: '--04-30' };
  it('saem às 9h do dia, e conta paga não avisa', () => {
    expect(run('2026-04-30T08:59', { bills: [bill], people: [ana] })).toEqual([]);
    expect(run('2026-04-30T09:00', { bills: [bill], people: [ana] })).toHaveLength(2);
    expect(run('2026-04-30T22:00', { bills: [{ ...bill, paidMonths: ['2026-04'] }] })).toEqual([]);
  });
});
