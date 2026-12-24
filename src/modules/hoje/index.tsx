import { useMemo } from 'react';
import { cap, diffDays, fmt, shiftDay, toDay, useNow } from '@/lib/dates';
import { isOverdue, useDayItems, type DayItem } from '@/lib/dayItems';
import { useCollection, useSettings } from '@/lib/store';
import { DayArc } from '@/ui/DayArc';
import { greeting, nextUp, planOf } from './plan';
import { GoalSpot, Habits, Meals, Mood, pickGoal, Soon, Water } from './Shortcuts';
import { openItem, Overdue, Plan, Timeline } from './Timeline';
import './hoje.css';

const HOME: Partial<Record<DayItem['kind'], string>> = { conta: 'financas', aniversario: 'pessoas', documento: 'casa', casa: 'casa' };

export default function View(_: { param?: string }) {
  const date = useNow(); const day = toDay(date); const now = date.getHours() * 60 + date.getMinutes();
  const { name, hiddenModules } = useSettings(); const shows = (id: string) => !hiddenModules.includes(id);
  const events = useCollection('events'), tasks = useCollection('tasks'), goals = useCollection('goals'), bills = useCollection('bills');
  // começa 31 dias atrás para achar conta deste mês que venceu sem pagamento
  const range = useDayItems(shiftDay(day, -31), shiftDay(day, 14));

  const { items, ahead, soon } = useMemo(() => {
    const visible = range.filter((i) => !hiddenModules.includes(HOME[i.kind] ?? ''));
    const born = new Map(bills.map((b) => [b.id, toDay(new Date(b.createdAt))]));
    return {
      items: visible.filter((i) => i.day === day),
      ahead: visible.filter((i) => i.day === day || i.day === shiftDay(day, 1)),
      soon: visible.filter((i) => (i.kind === 'aniversario' && i.day > day)
        || (i.kind === 'conta' && !i.done && i.day !== day && diffDays(i.day, day) <= 7 && (i.day > day || (i.day.slice(0, 7) === day.slice(0, 7) && i.day >= born.get(i.refId)!)))),
    };
  }, [range, hiddenModules, bills, day]);
  const plan = useMemo(() => planOf(events, tasks, day), [events, tasks, day]);
  const late = useMemo(() => tasks.filter(isOverdue).sort((a, b) => a.priority - b.priority || a.due!.localeCompare(b.due!)), [tasks, day]);
  const goal = useMemo(() => pickGoal(goals), [goals]);
  const next = nextUp(ahead, day, now); const weekday = cap(fmt(day, 'EEEE').replace('-feira', ''));

  return <div className="hj">
    <DayArc items={items} onOpen={openItem}>
      <p className="hj-hi">{greeting(date.getHours())}{name.trim() && `, ${name.trim().split(' ')[0]}`}</p>
      <h1>{weekday}, {fmt(day, "d 'de'")} <span className="hj-short">{fmt(day, 'MMM')}</span><span className="hj-long">{fmt(day, 'MMMM')}</span></h1>
      {next.item ? <button type="button" className="hj-next" onClick={() => openItem(next.item!)}><span>{next.text}</span> <span>{next.when}</span></button> : <p className="hj-next">{next.text}</p>}
    </DayArc>
    <div className="page hj-cols">
      <div><Plan plan={plan} now={now} /><Timeline items={items} now={now} day={day} clock={fmt(date, 'HH:mm')} /><Overdue tasks={late} day={day} /></div>
      <aside aria-label="Atalhos do dia">
        {shows('habitos') && <Habits day={day} />}
        {shows('saude') && <Water day={day} />}
        {shows('diario') && <Mood day={day} />}
        <Soon items={soon} day={day} />
        {shows('cardapio') && <Meals day={day} />}
        {shows('metas') && goal && <GoalSpot goal={goal} day={day} />}
      </aside>
    </div>
  </div>;
}
