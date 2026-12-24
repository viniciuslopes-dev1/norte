import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { fmt, fmtMin, relDay, shiftDay, toDay, today, WEEKDAYS, parse, weekOf } from '@/lib/dates';
import { getDoc, remove, update, useCollection, useSettings } from '@/lib/store';
import type { FocusSession } from '@/lib/types';
import { cx, IconButton, Menu, toast } from '@/ui';
import { TaskPicker } from './TaskPicker';

const sum = (l: FocusSession[]) => l.reduce((n, f) => n + f.minutes, 0);
export function History() {
  const all = useCollection('focus'); const tasks = useCollection('tasks'); const { weekStart } = useSettings(); const t = today();
  const [week, setWeek] = useState(0); const [sel, setSel] = useState<string | null>(null); const [moving, setMoving] = useState<FocusSession | null>(null);
  const days = useMemo(() => weekOf(shiftDay(t, week * 7), weekStart), [t, week, weekStart]);
  const byDay = useMemo(() => days.map((d) => all.filter((f) => f.day === d).sort((a, b) => b.startedAt - a.startedAt)), [all, days]);
  const titles = useMemo(() => new Map(tasks.map((x) => [x.id, x.title])), [tasks]);
  const nameOf = (f: FocusSession) => (f.taskId && titles.get(f.taskId)) || f.label || 'Sem tarefa';
  const totals = byDay.map(sum); const total = totals.reduce((a, b) => a + b, 0); const max = Math.max(60, ...totals);
  const perTask = useMemo(() => {
    const m = new Map<string, { name: string; min: number }>();
    for (const f of byDay.flat()) { const k = f.taskId ?? f.label ?? ''; const e = m.get(k) ?? { name: nameOf(f), min: 0 }; e.min += f.minutes; m.set(k, e); }
    return [...m].sort((a, b) => b[1].min - a[1].min);
  }, [byDay, titles]);
  const day = sel && days.includes(sel) ? sel : days.includes(t) ? t : days[6]; const list = byDay[days.indexOf(day)];
  const todayMin = useMemo(() => sum(all.filter((f) => f.day === t)), [all, t]);
  const del = (f: FocusSession) => { const undo = remove('focus', f.id); toast('Foco excluído', { label: 'Desfazer', run: undo }); };
  return <section className="foco-hist" aria-label="Histórico de foco">
    <h2 className="foco-today"><strong className="num">{fmtMin(todayMin)}</strong><span>de foco hoje</span></h2>
    <div className="foco-week">
      <div className="row"><p className="grow"><b>{week === 0 ? 'Esta semana' : week === -1 ? 'Semana passada' : `${fmt(days[0], "d 'de' MMM")} a ${fmt(days[6], "d 'de' MMM")}`}</b><span className="muted small num">{total ? `${fmtMin(total)} no total` : 'Nenhum foco registrado'}</span></p>
        <IconButton icon={ChevronLeft} label="Semana anterior" onClick={() => setWeek(week - 1)} /><IconButton icon={ChevronRight} label="Próxima semana" disabled={week === 0} onClick={() => setWeek(week + 1)} /></div>
      <div className="foco-bars">{days.map((d, i) => <button type="button" key={d} aria-pressed={d === day} disabled={d > t} aria-label={`${fmt(d, "EEEE, d 'de' MMMM")}: ${fmtMin(totals[i])}`} onClick={() => setSel(d)}>
        <span className="num">{totals[i] ? fmtMin(totals[i]) : ''}</span><i style={{ height: `${(totals[i] / max) * 100}%` }} /><em>{WEEKDAYS[parse(d).getDay()]}</em></button>)}</div>
    </div>
    {perTask.length > 0 && <div><h3>Por tarefa</h3><ul className="foco-tasks">{perTask.slice(0, 6).map(([k, x]) => <li key={k}><span className={cx('trunc', !k && 'muted')}>{x.name}</span><b className="num">{fmtMin(x.min)}</b><i style={{ width: `${(x.min / perTask[0][1].min) * 100}%` }} /></li>)}</ul></div>}
    <div><h3>{relDay(day)}</h3>{list.length ? <ul className="foco-log">{list.map((f) => <li key={f.id}><time className="num">{fmt(new Date(f.startedAt), 'HH:mm')}</time><span className="grow trunc">{nameOf(f)}</span><span className="num muted">{fmtMin(f.minutes)}</span>
      <Menu label={`Opções do foco das ${fmt(new Date(f.startedAt), 'HH:mm')}`} items={[{ label: 'Trocar tarefa', icon: ArrowLeftRight, onClick: () => setMoving(f) }, { label: 'Excluir foco', icon: Trash2, danger: true, onClick: () => del(f) }]} /></li>)}</ul>
      : <p className="muted">{day === toDay(new Date()) ? 'Comece um foco e ele aparece aqui.' : 'Nada registrado neste dia.'}</p>}</div>
    {moving && <TaskPicker current={moving.taskId} onClose={() => setMoving(null)} onPick={(id) => update('focus', moving.id, { taskId: id, label: id ? getDoc('tasks', id)?.title : undefined })} />}
  </section>;
}
