import { useMemo } from 'react';
import { Cake, FileText, Plus } from 'lucide-react';
import { openEvent, openQuick, openTask } from '@/app/overlay';
import { payBill, toggleTask } from '@/lib/actions';
import { diffDays, fmtMin, plural } from '@/lib/dates';
import type { DayItem } from '@/lib/dayItems';
import { go } from '@/lib/router';
import { getDoc, update, useCollection } from '@/lib/store';
import type { Day, Task } from '@/lib/types';
import { Button, Check, cx, IconButton, Section, toast } from '@/ui';
import { DAY_MIN, isOngoing, minutes, openSlots, type planOf } from './plan';

export function openItem(i: DayItem) {
  // a chave do evento guarda o dia em que a ocorrência começou: id@dia/diaExibido
  if (i.kind === 'evento') openEvent({ id: i.refId, day: i.key.split('/')[0].slice(-10) });
  else if (i.kind === 'tarefa') openTask({ id: i.refId });
  else go(i.route);
}

export function payWithUndo(i: DayItem) {
  const month = i.key.slice(-7); payBill(i.refId, month, !i.done);
  if (!i.done) toast(`${i.title} paga`, { label: 'Desfazer', run: () => payBill(i.refId, month, false) });
}
function finishTask(id: string) { toggleTask(id); toast('Tarefa concluída', { label: 'Desfazer', run: () => { if (getDoc('tasks', id)?.status === 'done') toggleTask(id); } }); }
function finishHome(i: DayItem, day: Day) {
  const lastDone = getDoc('homeTasks', i.refId)?.lastDone;
  update('homeTasks', i.refId, { lastDone: day }); toast(`${i.title}: feito`, { label: 'Desfazer', run: () => update('homeTasks', i.refId, { lastDone }) });
}

function Mark({ i, day }: { i: DayItem; day: Day }) {
  if (i.kind === 'tarefa') return <Check checked={!!i.done} tone={i.tone} label={`Concluir ${i.title}`} onChange={() => toggleTask(i.refId)} />;
  if (i.kind === 'conta') return <Check checked={!!i.done} tone={i.tone} label={`Marcar ${i.title} como paga`} onChange={() => payWithUndo(i)} />;
  if (i.kind === 'casa') return <Check checked={false} tone={i.tone} label={`Concluir ${i.title}`} onChange={() => finishHome(i, day)} />;
  if (i.kind === 'evento') return <i className="hj-pill" aria-hidden />;
  const Icon = i.kind === 'aniversario' ? Cake : FileText; return <Icon className="hj-icon" size={20} aria-hidden />;
}

function Row({ i, sub, now, day, timed }: { i: DayItem; sub?: string; now: number; day: Day; timed?: boolean }) {
  const live = isOngoing(i, now); const past = i.kind === 'evento' && !live && !!i.endTime && minutes(i.endTime) <= now;
  return <li className={cx('hj-row', `tone-${i.tone}`, live && 'is-live', past && 'is-past', i.done && 'is-done')}>
    {timed && <span className="hj-time num">{i.time}</span>}
    <span className="hj-mark"><Mark i={i} day={day} /></span>
    <button type="button" className="hj-main" onClick={() => openItem(i)}><span className="item-title">{i.title}</span>{sub && <span className="item-sub">{sub}</span>}</button>
  </li>;
}

export function Timeline({ items, now, day, clock }: { items: DayItem[]; now: number; day: Day; clock: string }) {
  const tasks = useCollection('tasks'), projects = useCollection('projects');
  const subs = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t.id, t])); const names = new Map(projects.map((p) => [p.id, p.name]));
    return new Map(items.map((i) => {
      const t = i.kind === 'tarefa' ? byId.get(i.refId) : undefined;
      const parts = t
        ? [names.get(t.projectId ?? ''), t.estimateMin && fmtMin(t.estimateMin), t.subtasks.length > 0 && `${t.subtasks.filter((s) => s.done).length} de ${plural(t.subtasks.length, 'etapa', 'etapas')}`]
        : [i.time && i.endTime && `até ${i.endTime}`, i.detail];
      return [i.key, parts.filter(Boolean).join(', ')];
    }));
  }, [items, tasks, projects]);
  const timed = items.filter((i) => i.time);
  const allDay = items.filter((i) => !i.time && (i.kind === 'evento' || i.kind === 'aniversario' || i.kind === 'documento'));
  const loose = items.filter((i) => !i.time && !allDay.includes(i)).sort((a, b) => Number(!!a.done) - Number(!!b.done));
  const cut = timed.findIndex((i) => minutes(i.time!) > now); const at = cut < 0 ? timed.length : cut;
  const row = (i: DayItem, withTime = false) => <Row key={i.key} i={i} sub={subs.get(i.key)} now={now} day={day} timed={withTime} />;

  return <Section className="hj-line" title="Seu dia" action={<IconButton icon={Plus} label="Adicionar ao dia" onClick={() => openQuick('add')} />}>
    {!items.length && <OpenDay day={day} now={now} />}
    {allDay.length > 0 && <ul className="hj-allday" aria-label="Dia todo">{allDay.map((i) => row(i))}</ul>}
    {timed.length > 0 && <ol className="hj-rows">
      {timed.slice(0, at).map((i) => row(i, true))}
      <li className="hj-now" aria-label={`Agora, ${clock}`}><span className="hj-time num">{clock}</span><i aria-hidden /></li>
      {timed.slice(at).map((i) => row(i, true))}
    </ol>}
    {loose.length > 0 && <>{(timed.length > 0 || allDay.length > 0) && <h3 className="hj-sub">Sem hora marcada</h3>}<ul className="hj-rows">{loose.map((i) => row(i))}</ul></>}
  </Section>;
}

function OpenDay({ day, now }: { day: Day; now: number }) {
  return <div className="hj-open">
    <p>Escolha um horário para o primeiro compromisso ou anote o que não pode esquecer.</p>
    <ul>{openSlots(day, now).map((s) => <li key={s.start}><button type="button" className={`tone-${s.tone}`} onClick={() => openEvent({ defaults: { start: s.start, end: s.end } })}><span className="num">{s.time}</span><b>{s.label}</b><Plus size={20} aria-hidden /></button></li>)}</ul>
    <div className="row wrap"><Button variant="sun" icon={Plus} onClick={() => openQuick('add')}>Adicionar ao dia</Button><Button variant="ghost" onClick={() => openTask({ defaults: { due: day } })}>Criar tarefa</Button></div>
  </div>;
}

export function Plan({ plan, now }: { plan: ReturnType<typeof planOf>; now: number }) {
  if (!plan.total) return null;
  const pct = (m: number) => `${(m / DAY_MIN) * 100}%`; const free = DAY_MIN - plan.total;
  return <section className="hj-plan" aria-label="Quanto do dia está planejado">
    <strong className="num">{Math.max(1, Math.round((plan.total / DAY_MIN) * 100))}%</strong>
    <div className="grow">
      <p><b>{fmtMin(plan.total)} de 24h com plano</b>{free > 0 && <span className="muted">, {fmtMin(free)} livres</span>}</p>
      <div className="hj-band" aria-hidden>{plan.blocks.map((b) => <i key={b.key} className={`tone-${b.tone}`} style={{ left: pct(b.from), width: pct(b.to - b.from) }} />)}<em style={{ left: pct(now) }} /></div>
      <div className="hj-hours num" aria-hidden>{['0h', '6h', '12h', '18h', '24h'].map((h) => <span key={h}>{h}</span>)}</div>
      {plan.loose > 0 && <p className="small muted">Inclui {fmtMin(plan.loose)} de tarefas sem hora marcada.</p>}
    </div>
  </section>;
}

export function Overdue({ tasks, day }: { tasks: Task[]; day: Day }) {
  if (!tasks.length) return null;
  const bring = (list: Task[]) => {
    list.forEach((t) => update('tasks', t.id, { due: day }));
    toast(list.length === 1 ? 'Tarefa trazida para hoje' : `${list.length} tarefas trazidas para hoje`, { label: 'Desfazer', run: () => list.forEach((t) => update('tasks', t.id, { due: t.due })) });
  };
  const late = (t: Task) => { const n = diffDays(day, t.due!); return n === 1 ? 'Era para ontem' : `Atrasada há ${n} dias`; };
  return <Section title="Ficou para trás" action={tasks.length > 1 && <Button small variant="ghost" onClick={() => bring(tasks)}>Trazer todas</Button>}>
    <ul className="hj-rows">{tasks.slice(0, 4).map((t) => <li key={t.id} className="hj-row">
      <span className="hj-mark"><Check checked={false} tone="coral" label={`Concluir ${t.title}`} onChange={() => finishTask(t.id)} /></span>
      <button type="button" className="hj-main" onClick={() => openTask({ id: t.id })}><span className="item-title">{t.title}</span><span className="item-sub">{late(t)}</span></button>
      <Button small variant="soft" onClick={() => bring([t])} aria-label={`Trazer ${t.title} para hoje`}>Trazer para hoje</Button>
    </li>)}</ul>
    {tasks.length > 4 && <Button small variant="ghost" onClick={() => go('tarefas')}>Ver as {tasks.length} atrasadas</Button>}
  </Section>;
}
