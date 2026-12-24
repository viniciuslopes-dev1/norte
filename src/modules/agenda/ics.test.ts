process.env.TZ = 'America/Sao_Paulo';
import { describe, expect, it, vi } from 'vitest';
import { occurrences } from '@/lib/recurrence';
import type { CalEvent } from '@/lib/types';
import { fold75, fromDay, idFromUid, parseIcs, planImport, readDuration, toIcs } from './ics';
import { planDelete, planSave, type EventData } from './editorSeries';

vi.mock('@/lib/store', () => { let n = 0; return { uid: () => `novo${++n}`, create: vi.fn(), remove: vi.fn(), getDoc: vi.fn() }; });

const ev = (x: Partial<CalEvent> = {}): CalEvent => ({ id: 'a1', createdAt: 1, updatedAt: 1, title: 'Aula', start: '2026-12-22T19:00', end: '2026-12-22T20:30', allDay: false, tone: 'ceu', kind: 'aula', ...x });
const cal = (...l: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:x@google.com', 'SUMMARY:Teste', ...l, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
const one = (...l: string[]) => parseIcs(cal(...l)).events[0];
const days = (e: CalEvent[], a: string, b: string) => occurrences(e, a, b).map((o) => o.day);

describe('exportar', () => {
  it('usa CRLF, hora flutuante e dobra em 75 octetos sem partir caractere', () => {
    const t = toIcs([ev({ title: 'Reunião de avaliação '.repeat(12) + '🌅' })]);
    expect(t.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(t.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    for (const l of t.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75);
    expect(t).not.toContain('\uFFFD');
    expect(t).toContain('\r\nDTSTART:20261222T190000\r\n');
    expect(fold75('x'.repeat(75))).not.toContain('\r\n');
  });
  it('escapa texto', () => expect(toIcs([ev({ title: 'a,b;c\\d', notes: 'l1\nl2' })])).toMatch(/SUMMARY:a\\,b\\;c\\\\d[\s\S]*DESCRIPTION:l1\\nl2/));
  it('dia inteiro termina no dia seguinte (exclusivo)', () => {
    const t = toIcs([ev({ allDay: true, start: '2026-12-30T00:00', end: '2027-01-02T23:59' })]);
    expect(t).toContain('DTSTART;VALUE=DATE:20261230'); expect(t).toContain('DTEND;VALUE=DATE:20270103');
  });
  it('escreve RRULE, EXDATE e VALARM', () => {
    const t = toIcs([ev({ recurrence: { freq: 'weekly', interval: 2, byDay: [2, 4], until: '2027-03-01' }, exceptions: ['2026-12-24'], reminders: [15, 60, 1440, 0] })]);
    expect(t).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20270301T235959;BYDAY=TU,TH;WKST=SU');
    expect(t).toContain('EXDATE:20261224T190000');
    for (const x of ['-PT15M', '-PT1H', '-P1D', 'PT0M']) expect(t).toContain(`TRIGGER:${x}\r\n`);
  });
});

describe('ida e volta', () => {
  const list: CalEvent[] = [
    ev({ location: 'Rua A, 10; fundos', notes: 'traz\\leva\nfim', link: 'https://x.com/a?b=1,2', reminders: [0, 15] }),
    ev({ id: 'b', allDay: true, start: '2026-12-30T00:00', end: '2027-01-02T23:59' }),
    ev({ id: 'c', recurrence: { freq: 'weekly', interval: 2, byDay: [0, 2], until: '2027-05-01' }, exceptions: ['2027-01-03'] }),
    ev({ id: 'd', start: '2027-01-31T10:00', end: '2027-01-31T11:00', recurrence: { freq: 'monthly', interval: 1 } }),
    ev({ id: 'e', start: '2027-01-30T10:00', end: '2027-01-30T11:00', recurrence: { freq: 'monthly', interval: 1 } }),
    ev({ id: 'f', allDay: true, start: '2028-02-29T00:00', end: '2028-02-29T23:59', recurrence: { freq: 'yearly', interval: 1 } }),
    ev({ id: 'g', recurrence: { freq: 'daily', interval: 3, until: '2027-01-10' } }),
  ];
  it('início fora dos dias da regra e link sem https não contam como mudança', () => {
    const l = [ev({ start: '2026-12-24T07:00', end: '2026-12-24T08:00', link: 'meet.google.com/abc', recurrence: { freq: 'weekly', interval: 1, byDay: [1, 5] } })];
    const t = toIcs(l); expect(t).toContain('DTSTART:20261225T070000'); expect(planImport(l, parseIcs(t).events)).toMatchObject({ added: [], changed: [], same: 1 });
  });
  it('volta igual e reimportar não duplica', () => {
    const r = parseIcs(toIcs(list));
    expect(r.simplified).toEqual([]);
    expect(planImport(list, r.events)).toEqual({ added: [], changed: [], same: 7 });
    expect(days(planImport([], r.events).added, '2026-12-01', '2028-12-31')).toEqual(days(list, '2026-12-01', '2028-12-31'));
  });
});

describe('importar', () => {
  it('converte UTC e TZID para a hora local, inclusive virando o dia', () => {
    expect(one('DTSTART:20261225T010000Z', 'DTEND:20261225T020000Z')).toMatchObject({ start: '2026-12-24T22:00', end: '2026-12-24T23:00' });
    expect(one('DTSTART;TZID=America/New_York:20260701T090000', 'DURATION:PT1H30M')).toMatchObject({ start: '2026-07-01T10:00', end: '2026-07-01T11:30' });
    expect(one('DTSTART;TZID="Romance Standard Time":20261224T120000')).toMatchObject({ start: '2026-12-24T08:00', end: '2026-12-24T08:00' });
  });
  it('usa o deslocamento do VTIMEZONE quando o fuso é desconhecido', () => {
    const t = cal('DTSTART;TZID=Minha Zona:20261224T120000').replace('BEGIN:VEVENT', 'BEGIN:VTIMEZONE\r\nTZID:Minha Zona\r\nBEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nTZOFFSETTO:+0100\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\nBEGIN:VEVENT');
    expect(parseIcs(t).events[0].start).toBe('2026-12-24T08:00');
  });
  it('dia inteiro com e sem DTEND', () => {
    expect(one('DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270102')).toMatchObject({ allDay: true, end: '2027-01-01T23:59' });
    expect(one('DTSTART;VALUE=DATE:20261230').end).toBe('2026-12-30T23:59');
    expect(one('DTSTART;VALUE=DATE:20261230', 'DURATION:P2D').end).toBe('2026-12-31T23:59');
  });
  it('desloca os dias da semana junto com o fuso', () => expect(one('DTSTART:20261222T013000Z', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH')).toMatchObject({ start: '2026-12-21T22:30', recurrence: { byDay: [1, 3] } }));
  it('lê COUNT, UNTIL em UTC e EXDATE', () => {
    expect(one('DTSTART:20261222T190000', 'RRULE:FREQ=WEEKLY;COUNT=3').recurrence?.until).toBe('2027-01-05');
    expect(one('DTSTART;TZID=America/Sao_Paulo:20261222T190000', 'RRULE:FREQ=DAILY;UNTIL=20261230T025959Z').recurrence?.until).toBe('2026-12-29');
    expect(one('DTSTART:20261222T190000', 'RRULE:FREQ=DAILY;UNTIL=20261230T100000').recurrence?.until).toBe('2026-12-29');
    expect(one('DTSTART:20261222T190000', 'RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR', 'EXDATE;TZID=America/Sao_Paulo:20261223T190000,20261224T190000')).toMatchObject({ exceptions: ['2026-12-23', '2026-12-24'], recurrence: { freq: 'weekly', byDay: [1, 2, 3, 4, 5] } });
  });
  it('avisa quando a repetição não existe no Norte', () => {
    const r = parseIcs(cal('DTSTART:20261208T190000', 'RRULE:FREQ=MONTHLY;BYDAY=2TU'));
    expect(r.simplified).toEqual(['Teste']); expect(r.events[0].recurrence).toBeUndefined();
  });
  it('ocorrência alterada vira exceção e evento próprio; cancelada some', () => {
    const t = cal('DTSTART:20261222T190000', 'RRULE:FREQ=DAILY;COUNT=4', 'END:VEVENT', 'BEGIN:VEVENT', 'UID:x@google.com', 'RECURRENCE-ID:20261223T190000', 'SUMMARY:Outra hora', 'DTSTART:20261223T210000', 'END:VEVENT', 'BEGIN:VEVENT', 'UID:x@google.com', 'RECURRENCE-ID:20261224T190000', 'STATUS:CANCELLED', 'DTSTART:20261224T190000');
    const { events } = parseIcs(t); expect(events).toHaveLength(2);
    expect(events[0].exceptions).toEqual(['2026-12-23', '2026-12-24']); expect(events[1]).toMatchObject({ title: 'Outra hora', id: `${events[0].id}-2026-12-23` });
  });
  it('lê alarmes, linhas dobradas, escapes e HTML', () => {
    const e = one('DTSTART:20261222T190000', 'LOCATION:Rua A\\, 1', ' 0', 'DESCRIPTION:Oi<br>tudo &amp; bem', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:lixo', 'TRIGGER:-P0DT0H30M0S', 'END:VALARM', 'BEGIN:VALARM', 'TRIGGER;VALUE=DATE-TIME:20261222T210000Z', 'END:VALARM');
    expect(e).toMatchObject({ location: 'Rua A, 10', notes: 'Oi\ntudo & bem', reminders: [30, 60] });
  });
  it('recusa outro arquivo e pula evento sem data', () => {
    expect(() => parseIcs('oi')).toThrow(); expect(parseIcs(cal('DTSTART:lixo'))).toMatchObject({ events: [], skipped: 1 });
  });
  it('id estável, preserva edição local de cor e exceções', () => {
    expect(idFromUid('x@google.com')).toBe(idFromUid('x@google.com')); expect(idFromUid('x@google.com')).not.toBe(idFromUid('y@google.com'));
    const e = one('DTSTART:20261222T190000', 'RRULE:FREQ=DAILY'); const old = { ...planImport([], [e]).added[0], tone: 'rosa' as const, exceptions: ['2026-12-25'], reminders: [10] };
    expect(planImport([old], [e]).same).toBe(1);
    expect(planImport([old], [{ ...e, title: 'Novo' }]).changed[0]).toMatchObject({ title: 'Novo', tone: 'rosa', exceptions: ['2026-12-25'], reminders: [10] });
  });
  it('durações', () => { expect(readDuration('P1W')).toBe(10080); expect(readDuration('-PT1H5M')).toBe(-65); expect(readDuration('x')).toBeNull(); });
  it('filtra por data', () => expect(fromDay([ev(), ev({ recurrence: { freq: 'daily', interval: 1 } }), ev({ recurrence: { freq: 'daily', interval: 1, until: '2026-12-23' } })], '2026-12-26')).toHaveLength(1));
});

describe('séries', () => {
  const s = ev({ recurrence: { freq: 'weekly', interval: 1, byDay: [2] }, exceptions: ['2027-01-05', '2027-01-26'] });
  const at = (e: CalEvent, day: string, x: Partial<EventData> = {}): EventData => { const { id: _i, createdAt: _c, updatedAt: _u, exceptions: _e, ...d } = e; return { ...d, start: day + e.start.slice(10), end: day + e.end.slice(10), ...x }; };
  const run = (e: CalEvent, day: string, f: EventData, scope: 'este' | 'proximos' | 'todos') => planSave(e, day, f, scope).put as CalEvent[];
  const R = ['2026-12-01', '2027-02-05'] as const;
  it('só este', () => {
    const p = run(s, '2027-01-12', at(s, '2027-01-13'), 'este');
    expect(days(p, ...R)).toEqual(['2026-12-22', '2026-12-29', '2027-01-13', '2027-01-19', '2027-02-02']);
    expect(p[1].recurrence).toBeUndefined();
  });
  it('este e os próximos', () => {
    const p = run(s, '2027-01-12', at(s, '2027-01-13', { recurrence: { freq: 'weekly', interval: 1, byDay: [3] } }), 'proximos');
    expect(days(p, ...R)).toEqual(['2026-12-22', '2026-12-29', '2027-01-13', '2027-01-20', '2027-02-03']);
  });
  it('todos: leva início e exceções junto', () => {
    const p = run(s, '2027-01-12', at(s, '2027-01-11', { recurrence: { freq: 'weekly', interval: 1, byDay: [1] } }), 'todos');
    expect(days(p, ...R)).toEqual(['2026-12-21', '2026-12-28', '2027-01-11', '2027-01-18', '2027-02-01']); expect(p[0].id).toBe('a1');
  });
  it('todos sem mudar data não mexe nas datas', () => expect(days(run(s, '2027-01-12', at(s, '2027-01-12', { title: 'X' }), 'todos'), ...R)).toEqual(days([s], ...R)));
  it('dia 31 continua 31 depois do corte em mês curto', () => {
    const m = ev({ start: '2027-01-31T10:00', end: '2027-01-31T11:00', recurrence: { freq: 'monthly', interval: 1 } });
    const p = run(m, '2027-02-28', at(m, '2027-02-28', { title: 'X' }), 'proximos');
    expect(days(p, '2027-01-01', '2027-05-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
    expect(days([p[1]], '2027-01-01', '2027-03-31')).toEqual(['2027-02-28', '2027-03-31']);
  });
  it('excluir', () => {
    expect(days(planDelete(s, '2027-01-12', 'este').put as CalEvent[], ...R)).toEqual(['2026-12-22', '2026-12-29', '2027-01-19', '2027-02-02']);
    expect(days(planDelete(s, '2027-01-12', 'proximos').put as CalEvent[], ...R)).toEqual(['2026-12-22', '2026-12-29']);
    expect(planDelete(s, '2027-01-12', 'todos').del).toEqual(['a1']);
    expect(planDelete(s, '2026-12-22', 'proximos')).toEqual({ put: [], del: ['a1'] });
  });
});
