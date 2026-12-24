import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { cx, IconButton } from '@/ui';
import { cap, fmt, parse, shiftDay, weekOf, WEEKDAY_LETTERS } from '@/lib/dates';
import { useSettings } from '@/lib/store';
import type { Day, Habit } from '@/lib/types';
import { flip, streakText, valueText } from './data';
import { DaySheet } from './Controls';
import type { DayValues, Stats } from './streak';

const span = (a: Day, b: Day) => (a.slice(0, 7) === b.slice(0, 7) ? `${fmt(a, 'd')} a ${fmt(b, "d 'de' MMMM")}` : `${fmt(a, "d 'de' MMM")} a ${fmt(b, "d 'de' MMM")}`);

/** Rastreador: dias feitos em sequência se unem numa faixa só. */
export function Week({ habits, valuesOf, stats, today }: { habits: Habit[]; valuesOf: (id: string) => DayValues; stats: Map<string, Stats>; today: Day }) {
  const { weekStart } = useSettings(); const [back, setBack] = useState(0); const [open, setOpen] = useState<{ id: string; day: Day }>();
  const days = useMemo(() => weekOf(shiftDay(today, -7 * back), weekStart), [today, back, weekStart]);
  const editing = open && habits.find((h) => h.id === open.id);
  return <section className="hab-week" aria-label="Semana">
    <div className="section-head"><h2>{back === 0 ? 'Esta semana' : back === 1 ? 'Semana passada' : span(days[0], days[6])}</h2><div className="row" style={{ gap: 0 }}><IconButton icon={ChevronLeft} label="Semana anterior" onClick={() => setBack(back + 1)} /><IconButton icon={ChevronRight} label="Próxima semana" disabled={!back} onClick={() => setBack(back - 1)} /></div></div>
    <div className="hab-row hab-row-head" aria-hidden><span className="hab-row-name" />{days.map((d) => <span key={d} className={cx('hab-dow', d === today && 'is-today')}>{WEEKDAY_LETTERS[parse(d).getDay()]}<b className="num">{+d.slice(8)}</b></span>)}<span className="hab-row-streak">Seguidos</span></div>
    {habits.map((h) => {
      const vals = valuesOf(h.id); const s = stats.get(h.id)!; const ok = (d: Day) => (vals.get(d) ?? 0) >= h.target;
      return <div key={h.id} className={`hab-row tone-${h.tone}`} role="group" aria-label={h.name}>
        <a className="hab-row-name" href={`#habitos/${h.id}`}><span aria-hidden>{h.emoji}</span><span>{h.name}</span></a>
        {days.map((d, i) => {
          const v = vals.get(d) ?? 0; const done = ok(d); const planned = h.days.includes(parse(d).getDay());
          return <button type="button" key={d} disabled={d > today} aria-pressed={done} aria-label={`${cap(fmt(d, "EEEE, d 'de' MMMM"))}: ${valueText(h, v)}${planned ? '' : ', dia de folga'}`}
            className={cx('hab-cell', done ? 'is-done' : v > 0 ? 'is-part' : !planned && 'is-off', done && i < 6 && ok(days[i + 1]) && 'to-next', done && i > 0 && ok(days[i - 1]) && 'to-prev')}
            onClick={() => (h.target > 1 ? setOpen({ id: h.id, day: d }) : flip(h, d))}><i>{h.target > 1 && v > 0 ? <span className="num">{v}</span> : done && <Check size={18} strokeWidth={3} aria-hidden />}</i></button>;
        })}
        <span className="hab-row-streak"><b className="num">{s.current}</b><span className="hab-only-m"> {streakText(h, s.current).replace(/^\d+ /, '')}</span><small>recorde {s.best}</small></span>
      </div>;
    })}
    {open && editing && <DaySheet habit={editing} day={open.day} value={valuesOf(open.id).get(open.day) ?? 0} onClose={() => setOpen(undefined)} />}
  </section>;
}
