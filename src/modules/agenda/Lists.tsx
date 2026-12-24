import { useMemo, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { toggleTask } from '@/lib/actions';
import { cap, fmt, relDay, shiftDay } from '@/lib/dates';
import type { Day } from '@/lib/types';
import { Button, Check, cx, Empty, IconButton } from '@/ui';
import { createAt, onDay, openEntry, timeLabel, type Entry } from './model';

export function EntryRow({ e, day }: { e: Entry; day: Day }) {
  const end = e.timed && e.kind === 'evento' && e.from === day ? e.end.slice(11) : undefined;
  return <li className={cx('ag-row', e.done && 'is-done', `tone-${e.tone}`)}>
    {e.kind === 'tarefa' ? <Check checked={!!e.done} tone={e.tone} label={`Concluir ${e.title}`} onChange={() => toggleTask(e.refId)} /> : <i className="ag-pip" aria-hidden />}
    <button type="button" className="ag-row-main" onClick={() => openEntry(e)}>
      <span className="ag-row-time num">{timeLabel(e, day)}{end && <small>{end}</small>}</span>
      <span><span className="item-title">{e.title}</span>{e.detail && <span className="item-sub">{e.detail}</span>}</span>
    </button>
  </li>;
}

/** Lista do dia escolhido, embaixo do mês no celular. */
export function DayList({ day, entries, onOpenDay }: { day: Day; entries: Entry[]; onOpenDay: () => void }) {
  const list = useMemo(() => onDay(entries, day), [entries, day]); const rel = relDay(day); const date = fmt(day, "d 'de' MMMM");
  return <section className="ag-daylist" aria-live="polite">
    <div className="ag-daylist-head"><h2><button type="button" onClick={onOpenDay} aria-label={`Abrir ${date} na visão de dia`}>{/\d/.test(rel) ? cap(fmt(day, 'EEEE')) : rel}<small>{date}</small></button></h2><IconButton icon={Plus} label="Novo compromisso neste dia" className="ag-add" onClick={() => createAt(day)} /></div>
    {list.length ? <ul className="items">{list.map((e) => <EntryRow key={e.key} e={e} day={day} />)}</ul> : <p className="ag-free">Dia livre. Toque no + para marcar algo.</p>}
  </section>;
}

export function ListView({ from, days, today, entries, onMore, aside }: { from: Day; days: number; today: Day; entries: Entry[]; onMore: () => void; aside?: ReactNode }) {
  const groups = useMemo(() => Array.from({ length: days }, (_, i) => shiftDay(from, i)).map((d) => ({ d, list: onDay(entries, d) })).filter((g) => g.list.length), [from, days, entries]);
  const last = shiftDay(from, days - 1);
  return <div className="ag-split">
    <div className="ag-list">
      {groups.map(({ d, list }, i) => <section key={d} className={cx('ag-group', d === today && 'is-today')}>
        {(i === 0 ? d.slice(0, 7) !== from.slice(0, 7) : groups[i - 1].d.slice(0, 7) !== d.slice(0, 7)) && <p className="ag-month-break">{cap(fmt(d, "MMMM 'de' yyyy"))}</p>}
        <h2><b className="num">{+d.slice(8)}</b><span>{/\d/.test(relDay(d)) ? cap(fmt(d, 'EEEE').replace('-feira', '')) : relDay(d)}</span></h2>
        <ul className="items">{list.map((e) => <EntryRow key={e.key} e={e} day={d} />)}</ul>
      </section>)}
      {!groups.length && <Empty title="Nada marcado por aqui" action={<Button icon={Plus} onClick={() => createAt(from)}>Novo compromisso</Button>}>De {fmt(from, "d 'de' MMMM")} a {fmt(last, "d 'de' MMMM")} está tudo livre.</Empty>}
      <Button variant="ghost" block onClick={onMore}>Ver depois de {fmt(last, "d 'de' MMMM")}</Button>
    </div>
    {aside}
  </div>;
}
