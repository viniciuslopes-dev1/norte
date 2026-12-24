import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { addMonths } from 'date-fns';
import { CalendarSync, ChevronLeft, ChevronRight, Plus, SlidersHorizontal } from 'lucide-react';
import { cap, fmt, parse, shiftDay, toDay, useNow, weekOf } from '@/lib/dates';
import { occurrences } from '@/lib/recurrence';
import { go } from '@/lib/router';
import { getDoc, useSettings } from '@/lib/store';
import type { Day } from '@/lib/types';
import { openEvent } from '@/app/overlay';
import { Button, cx, IconButton, Menu, Page, Segmented, Sheet, toast, Toggle } from '@/ui';
import { DayPlan } from './DayPlan';
import { useSaved, useSwipe, useWide } from './hooks';
import { DayList, ListView } from './Lists';
import { createAt, KINDS, monthGrid, onDay, periodTitle, step, useEntries, type Kind, type ViewId } from './model';
import { MonthDots, MonthWide } from './Month';
import { TimeGrid } from './TimeGrid';
import './agenda.css';
const IcsSheet = lazy(() => import('./IcsSheet'));

const VIEWS: ViewId[] = ['mes', 'semana', 'dia', 'lista'];
const isView = (v: unknown) => VIEWS.includes(v as ViewId);

export default function View({ param }: { param?: string }) {
  const wide = useWide(); const { weekStart } = useSettings(); const T = toDay(useNow());
  const [view, setView] = useSaved<ViewId>('norte:agenda:visao', 'mes', isView);
  const [hidden, setHidden] = useSaved<Kind[]>('norte:agenda:ocultos', [], Array.isArray);
  const [day, setDay] = useState<Day>(T); const [dir, setDir] = useState<1 | -1>(1); const [focusKey, setFocusKey] = useState(0);
  const [span, setSpan] = useState(30); const [filters, setFilters] = useState(false); const [ics, setIcs] = useState(false);

  // agenda/novo, agenda/<dia> e agenda/<idEvento>
  useEffect(() => {
    if (!param) return;
    go('agenda', true);
    if (param === 'novo') { createAt(toDay(new Date())); return; }
    if (/^\d{4}-\d\d-\d\d$/.test(param)) { setDay(param); return; }
    const e = getDoc('events', param); if (!e) { toast('Este compromisso não existe mais'); return; }
    const now = toDay(new Date()); setDay(e.recurrence ? occurrences([e], now, shiftDay(now, 60))[0]?.day ?? e.start.slice(0, 10) : e.start.slice(0, 10));
    openEvent({ id: param });
  }, [param]);

  const month = useMemo(() => monthGrid(day, weekStart).flat(), [day, weekStart]);
  const days = useMemo(() => view === 'dia' ? [day] : view === 'semana' ? (wide ? weekOf(day, weekStart) : [0, 1, 2].map((n) => shiftDay(day, n))) : [day], [view, day, wide, weekStart]);
  const week = useMemo(() => weekOf(day, weekStart), [day, weekStart]);
  // um intervalo só cobre a visão e o calendário lateral
  const from = [month[0], days[0]].sort()[0]; const to = [month[month.length - 1], days[days.length - 1], view === 'lista' ? shiftDay(day, span - 1) : day].sort()[2];
  const entries = useEntries(from, to, hidden);

  const move = (d: 1 | -1) => { setDir(d); setDay(step(view, day, d, wide)); };
  const pick = (d: Day) => { setDir(d < day ? -1 : 1); setDay(d); };
  const openDay = (d: Day) => { pick(d); setView('dia'); };
  const toToday = () => { pick(T); setFocusKey((k) => k + 1); };
  const swipe = useSwipe(move, true);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || (e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable],.menu') || document.querySelector('dialog[open]')) return;
      e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  const title = cap(periodTitle(view, days, wide)); const year = days[0].slice(0, 4);
  const arrows = <div className="ag-arrows"><IconButton icon={ChevronLeft} label="Anterior" onClick={() => move(-1)} /><IconButton icon={ChevronRight} label="Próximo" onClick={() => move(1)} /></div>;
  const seg = <Segmented label="Visão" value={view} onChange={setView} options={[{ value: 'mes', label: 'Mês' }, { value: 'semana', label: wide ? 'Semana' : '3 dias' }, { value: 'dia', label: 'Dia' }, { value: 'lista', label: 'Lista' }]} />;
  const side = wide && (view === 'dia' || view === 'lista') && <aside className="ag-side">
    {view === 'dia' && <DayPlan day={day} entries={entries} />}
    <div className="ag-mini"><div className="ag-mini-head"><h2>{cap(fmt(day, 'MMMM yyyy'))}</h2><IconButton small icon={ChevronLeft} label="Mês anterior" onClick={() => pick(toDay(addMonths(parse(day), -1)))} /><IconButton small icon={ChevronRight} label="Próximo mês" onClick={() => pick(toDay(addMonths(parse(day), 1)))} /></div>
      <MonthDots day={day} today={T} weekStart={weekStart} entries={entries} onPick={pick} /></div>
  </aside>;
  const slide = dir > 0 ? 'ag-next' : 'ag-prev';

  return <Page wide className={cx('ag', (view === 'dia' || view === 'semana' || (view === 'mes' && wide)) && 'ag-fit')}>
    <header className="ag-header">
      <h1 aria-live="polite">{title}{(view === 'mes' || view === 'lista' || year !== T.slice(0, 4)) && <small className="num">{year}</small>}</h1>
      {wide && arrows}
      <Button variant="soft" small className="ag-today" onClick={toToday}>Hoje</Button>
      <div className="ag-tools">
        {wide && seg}
        <IconButton icon={SlidersHorizontal} label={hidden.length ? 'Filtrar (há itens ocultos)' : 'Filtrar'} aria-pressed={hidden.length > 0} onClick={() => setFilters(true)} />
        <Menu small={false} items={[{ label: 'Novo compromisso', icon: Plus, onClick: () => createAt(day) }, { label: 'Importar ou exportar calendário', icon: CalendarSync, onClick: () => setIcs(true) }]} />
        {wide && <Button icon={Plus} aria-label="Novo compromisso" onClick={() => createAt(day)}>Novo</Button>}
      </div>
    </header>
    {!wide && <div className="ag-switch">{seg}{arrows}</div>}

    {view === 'mes' && wide && <MonthWide day={day} today={T} weekStart={weekStart} entries={entries} onDay={openDay} />}
    {view === 'mes' && !wide && <><div className="ag-swipe" ref={swipe}><div key={day.slice(0, 7)} className={slide}><MonthDots day={day} today={T} weekStart={weekStart} entries={entries} onPick={pick} /></div></div><DayList day={day} entries={entries} onOpenDay={() => setView('dia')} /></>}
    {view === 'semana' && <TimeGrid days={days} entries={entries} focusKey={focusKey} onDay={openDay} onSwipe={move} />}
    {view === 'dia' && <>
      {!wide && <><div className="ag-weekstrip">{week.map((d) => <button type="button" key={d} className={cx('ag-dot-day', d === T && 'is-today')} aria-pressed={d === day} aria-label={fmt(d, "EEEE, d 'de' MMMM")} onClick={() => pick(d)}><small>{fmt(d, 'EEEEE')}</small><b className="num">{+d.slice(8)}</b><span>{[...new Set(onDay(entries, d).map((e) => e.tone))].slice(0, 4).map((t) => <i key={t} className={`tone-${t}`} />)}</span></button>)}</div><DayPlan day={day} entries={entries} /></>}
      <div className="ag-split"><TimeGrid days={days} entries={entries} focusKey={focusKey} onSwipe={move} />{side}</div>
    </>}
    {view === 'lista' && <ListView from={day} days={span} today={T} entries={entries} onMore={() => setSpan(span + 30)} aside={side} />}

    <Sheet open={filters} onClose={() => setFilters(false)} title="O que aparece na agenda" footer={<Button onClick={() => setFilters(false)}>Ver agenda</Button>}>
      <div>{KINDS.map((k) => <Toggle key={k.id} label={k.label} checked={!hidden.includes(k.id)} onChange={(on) => setHidden(on ? hidden.filter((x) => x !== k.id) : [...hidden, k.id])} />)}</div>
    </Sheet>
    <Suspense fallback={null}>{ics && <IcsSheet open onClose={() => setIcs(false)} />}</Suspense>
  </Page>;
}
