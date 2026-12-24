import { useMemo } from 'react';
import { fmt, parse, plural, shiftDay } from '@/lib/dates';
import { useCollection, useSettings } from '@/lib/store';
import type { Day, JournalEntry } from '@/lib/types';
import { Section } from '@/ui';
import { MOOD_LABEL, MoodFace, type Mood } from './Mood';

const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const num = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function Insights({ all, today, onDay }: { all: JournalEntry[]; today: Day; onDay: (d: Day) => void }) {
  return <><Section title="Humor em 30 dias"><Chart {...{ all, today, onDay }} /></Section><Section title="O que anda junto"><Together all={all} today={today} /></Section></>;
}

const W = 340, H = 132, L = 34, X = (i: number) => L + 8 + (i * (W - L - 16)) / 29, Y = (m: number) => 100 - (m - 1) * 21;
function Chart({ all, today, onDay }: { all: JournalEntry[]; today: Day; onDay: (d: Day) => void }) {
  const pts = useMemo(() => { const by = new Map(all.map((e) => [e.day, e.mood])); return Array.from({ length: 30 }, (_, i) => { const day = shiftDay(today, i - 29); return { i, day, mood: by.get(day) }; }).filter((p): p is { i: number; day: Day; mood: Mood } => !!p.mood); }, [all, today]);
  if (pts.length < 3) return <p className="muted small">Marque o humor em pelo menos três dias para ver a linha do mês.</p>;
  const good = pts.filter((p) => p.mood >= 4).length;
  // dias sem registro interrompem a linha em vez de inventar um valor
  const path = pts.map((p, k) => `${k && pts[k - 1].i === p.i - 1 ? 'L' : 'M'}${X(p.i)} ${Y(p.mood)}`).join('');
  const summary = `${plural(pts.length, 'dia marcado', 'dias marcados')}, ${good ? `${good} ${good === 1 ? 'bom ou radiante' : 'bons ou radiantes'}` : 'nenhum bom ou radiante'}.`;
  return <><p className="muted small">{summary}</p><svg className="dia-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Humor nos últimos 30 dias. ${summary}`}>
    {([5, 3, 1] as Mood[]).map((m) => <g key={m}><path d={`M${L} ${Y(m)}H${W}`} className="dia-rule" /><svg x="0" y={Y(m) - 12} width="24" height="24" viewBox="0 0 48 48"><MoodFace mood={m} /></svg></g>)}
    <path d={path} className="dia-line" />
    {pts.map((p) => <g key={p.day} className={`dia-pt dia-m${p.mood}`} onClick={() => onDay(p.day)}><title>{`${fmt(p.day, "d 'de' MMMM")}: ${MOOD_LABEL[p.mood].toLowerCase()}`}</title><rect x={X(p.i) - 5} y="0" width="10" height="110" /><circle cx={X(p.i)} cy={Y(p.mood)} r="4.5" /></g>)}
    {[0, 15, 29].map((i) => <text key={i} x={X(i)} y={H - 4} textAnchor={i === 0 ? 'start' : i === 29 ? 'end' : 'middle'}>{i === 29 ? 'hoje' : fmt(shiftDay(today, i - 29), 'd MMM')}</text>)}
  </svg></>;
}

const MIN = 6, SPAN = 90;
/** Compara a média do humor com e sem cada coisa. Só entra o que tem ao menos seis dias de cada lado. */
function Together({ all, today }: { all: JournalEntry[]; today: Day }) {
  const habits = useCollection('habits'); const logs = useCollection('habitLogs'); const health = useCollection('health'); const { sleepGoalH } = useSettings();
  const rows = useMemo(() => {
    const from = shiftDay(today, -SPAN); const moods = all.filter((e) => e.mood && e.day > from).map((e) => ({ day: e.day, mood: e.mood as number }));
    const out: { id: string; label: string; on: string; off: string; a: number; b: number; n: number }[] = [];
    const add = (id: string, label: string, on: string, off: string, test: (d: Day) => boolean | undefined) => {
      const yes: number[] = [], no: number[] = [];
      for (const m of moods) { const r = test(m.day); if (r === true) yes.push(m.mood); else if (r === false) no.push(m.mood); }
      if (yes.length >= MIN && no.length >= MIN) out.push({ id, label, on, off, a: avg(yes), b: avg(no), n: yes.length + no.length });
    };
    const sleep = new Map(health.filter((h) => h.sleepH).map((h) => [h.day, h.sleepH!]));
    add('sono', 'Sono', `${sleepGoalH.toLocaleString('pt-BR')}h ou mais`, 'menos que isso', (d) => { const s = sleep.get(d); return s == null ? undefined : s >= sleepGoalH; });
    const value = new Map(logs.map((l) => [`${l.habitId}:${l.day}`, l.value])); const start = new Map<string, Day>();
    for (const l of logs) if (l.day < (start.get(l.habitId) ?? '9')) start.set(l.habitId, l.day);
    for (const h of habits) if (!h.archived) add(h.id, h.name, 'nos dias feitos', 'nos outros', (d) => (d < (start.get(h.id) ?? '9') || !h.days.includes(parse(d).getDay()) ? undefined : (value.get(`${h.id}:${d}`) ?? 0) >= h.target));
    return out.sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).slice(0, 3);
  }, [all, habits, logs, health, sleepGoalH, today]);
  if (!rows.length) return <p className="muted small">Com mais dias de humor, sono e hábitos anotados, aparece aqui uma comparação simples entre eles.</p>;
  const pos = (v: number) => `${((v - 1) / 4) * 100}%`;
  return <><div className="items">{rows.map((r) => <div key={r.id} className="dia-with">
    <h3>{r.label}</h3>
    <div className="dia-track" aria-hidden><i className="is-off" style={{ left: pos(r.b) }} /><i style={{ left: pos(r.a) }} /></div>
    <p>{Math.abs(r.a - r.b) < .2 ? <>Humor quase igual: <b>{num(r.a)}</b> {r.on} e <b>{num(r.b)}</b> {r.off}.</> : <>Humor médio <b>{num(r.a)}</b> {r.on} e <b>{num(r.b)}</b> {r.off}.</>} <span className="muted">Em {r.n} dias.</span></p>
  </div>)}</div><p className="dia-note">De 1 a 5, nos últimos {SPAN} dias. São coincidências nos seus registros, não explicação: uma coisa pode não ter relação com a outra.</p></>;
}
