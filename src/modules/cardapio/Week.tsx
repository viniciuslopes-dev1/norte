import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, CopyPlus, Dices, Eraser, Plus, ShoppingBasket } from 'lucide-react';
import { Button, IconButton, Menu, Page, cx, toast } from '@/ui';
import { cap, fmt, parse, plural, shiftDay, today, useNow, weekOf, WEEKDAYS } from '@/lib/dates';
import { useCollection, useSettings } from '@/lib/store';
import type { Day, Meal, Recipe } from '@/lib/types';
import { DrawSheet } from './DrawSheet';
import { MealSheet } from './MealSheet';
import { ShoppingSheet } from './ShoppingSheet';
import { SLOTS, dishName, mealId, repeatLastWeek, setMeals, slotLabel, useWide, weekday, type Slot } from './model';

/** Lembra o dia aberto ao voltar de uma receita, até a virada do dia. */
let kept = { on: '', day: '' };
type Open = { kind: 'meal'; day: Day; slot: Slot } | { kind: 'draw'; day: Day } | { kind: 'shop' } | null;

export function Week({ tabs }: { tabs: ReactNode }) {
  useNow(); const now = today(); const { weekStart } = useSettings(); const wide = useWide();
  const [day, setDayState] = useState<Day>(kept.on === now ? kept.day : now);
  const [open, setOpen] = useState<Open>(null);
  const setDay = (d: Day) => { kept = { on: today(), day: d }; setDayState(d); };
  const meals = useCollection('meals'); const recipes = useCollection('recipes');
  const days = useMemo(() => weekOf(day, weekStart), [day, weekStart]);
  const byId = useMemo(() => new Map(meals.map((m) => [m.id, m])), [meals]);
  const recipeById = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const inWeek = useMemo(() => meals.filter((m) => days.includes(m.day)), [meals, days]);
  const current = days.includes(now);

  const repeat = () => { const r = repeatLastWeek(days); toast(r ? `${plural(r.count, 'refeição copiada', 'refeições copiadas')}` : 'Nada novo para copiar da semana anterior', r ? { label: 'Desfazer', run: r.undo } : undefined); };
  const clear = () => toast('Semana esvaziada', { label: 'Desfazer', run: setMeals(inWeek.map((m) => ({ day: m.day, slot: m.slot, dish: null }))) });
  const drawDay = () => days.find((d) => d >= (current ? now : days[0]) && !byId.has(mealId(d, 'jantar'))) ?? (current ? now : days[0]);
  const title = days[0].slice(0, 7) === days[6].slice(0, 7) ? `${fmt(days[0], 'd')} a ${fmt(days[6], "d 'de' MMMM")}` : `${fmt(days[0], "d 'de' MMM")} a ${fmt(days[6], "d 'de' MMM")}`;
  const edit = (d: Day, slot: Slot) => setOpen({ kind: 'meal', day: d, slot });
  const view = { days, day, now, byId, recipeById, edit };

  return <Page title="Cardápio" wide={wide} className="cdp" actions={<>{wide && tabs}<Menu small={false} items={[
    { label: 'Repetir a semana anterior', icon: CopyPlus, onClick: repeat },
    inWeek.length > 0 && { label: 'Esvaziar esta semana', icon: Eraser, danger: true, onClick: clear }]} /></>}>
    {!wide && <div className="cdp-tabs">{tabs}</div>}
    <div className="cdp-bar">
      <IconButton icon={ChevronLeft} label="Semana anterior" onClick={() => setDay(shiftDay(day, -7))} />
      <h2 aria-live="polite">{title}</h2>
      <IconButton icon={ChevronRight} label="Próxima semana" onClick={() => setDay(shiftDay(day, 7))} />
      {(!current || (!wide && day !== now)) && <Button small variant="soft" onClick={() => setDay(now)}>Hoje</Button>}
      {wide && <div className="cdp-bar-end">
        <Button variant="soft" icon={Dices} onClick={() => setOpen({ kind: 'draw', day: drawDay() })}>Sortear jantar</Button>
        <Button icon={ShoppingBasket} onClick={() => setOpen({ kind: 'shop' })}>Mandar para a lista de compras</Button>
      </div>}
    </div>
    {wide ? <Grid {...view} /> : <DayBands {...view} setDay={setDay} />}
    {inWeek.length === 0 && <p className="cdp-hint">Semana em branco. Escolha uma refeição ou <button type="button" onClick={repeat}>repita a semana anterior</button>.</p>}
    {!wide && <div className="cdp-foot">
      <Button block icon={ShoppingBasket} onClick={() => setOpen({ kind: 'shop' })}>Mandar para a lista de compras</Button>
      <Button block variant="soft" icon={Dices} onClick={() => setOpen({ kind: 'draw', day: byId.has(mealId(day, 'jantar')) ? drawDay() : day })}>Sortear jantar</Button>
    </div>}
    {open?.kind === 'meal' && <MealSheet key={mealId(open.day, open.slot)} day={open.day} slot={open.slot} onClose={() => setOpen(null)} onDraw={() => setOpen({ kind: 'draw', day: open.day })} />}
    {open?.kind === 'draw' && <DrawSheet day={open.day} days={days} onClose={() => setOpen(null)} />}
    {open?.kind === 'shop' && <ShoppingSheet days={days} onClose={() => setOpen(null)} />}
  </Page>;
}

interface ViewProps { days: Day[]; day: Day; now: Day; byId: Map<string, Meal>; recipeById: Map<string, Recipe>; edit: (d: Day, s: Slot) => void }

function DayBands({ days, day, now, byId, recipeById, edit, setDay }: ViewProps & { setDay: (d: Day) => void }) {
  return <>
    <div className="cdp-strip" role="group" aria-label="Dia da semana">{days.map((d) => { const n = SLOTS.filter((s) => byId.has(mealId(d, s.id))); return <button type="button" key={d} aria-pressed={d === day} aria-current={d === now ? 'date' : undefined} aria-label={`${weekday(d)}, ${fmt(d, 'd')}, ${plural(n.length, 'refeição', 'refeições')}`} onClick={() => setDay(d)}>
      <small>{WEEKDAYS[parse(d).getDay()]}</small><b className="num">{fmt(d, 'd')}</b><span aria-hidden>{SLOTS.map((s) => <i key={s.id} className={cx(`tone-${s.tone}`, byId.has(mealId(d, s.id)) && 'on')} />)}</span>
    </button>; })}</div>
    <div className="cdp-bands">{SLOTS.map((s) => { const m = byId.get(mealId(day, s.id)); const r = m?.recipeId ? recipeById.get(m.recipeId) : undefined; return <button type="button" key={s.id} className={cx('cdp-band', `tone-${s.tone}`, m && 'on')} onClick={() => edit(day, s.id)}>
      <span className="cdp-band-slot"><s.icon size={18} aria-hidden />{s.label}</span>
      {m ? <><strong>{dishName(m, r)}</strong>{r?.minutes && <small>{r.minutes} min de preparo</small>}</> : <span className="cdp-band-add"><Plus size={20} aria-hidden />{s.hint}</span>}
    </button>; })}</div>
  </>;
}

function Grid({ days, now, byId, recipeById, edit }: ViewProps) {
  const [from, setFrom] = useState<string | null>(null); const [over, setOver] = useState<string | null>(null);
  const end = () => { setFrom(null); setOver(null); };
  const drop = (e: DragEvent, day: Day, slot: Slot) => {
    e.preventDefault(); const src = from ? byId.get(from) : undefined; const to = byId.get(mealId(day, slot)); end();
    if (!src || src.id === mealId(day, slot)) return;
    const undo = setMeals([{ day, slot, dish: src }, { day: src.day, slot: src.slot, dish: to ?? null }]);
    toast(to ? 'Refeições trocadas' : `Movida para ${slotLabel(slot).toLowerCase()} de ${weekday(day)}`, { label: 'Desfazer', run: undo });
  };
  return <div className="cdp-grid" role="table" aria-label="Refeições da semana">
    <div role="row" className="cdp-row cdp-row-head"><span role="columnheader"><span className="sr">Refeição</span></span>{days.map((d) => <div role="columnheader" key={d} className={cx('cdp-day', d === now && 'is-now')}><span>{cap(weekday(d))}</span><b className="num">{fmt(d, 'd')}</b></div>)}</div>
    {SLOTS.map((s) => <div role="row" className={cx('cdp-row', `tone-${s.tone}`)} key={s.id}>
      <div role="rowheader" className="cdp-slot"><s.icon size={20} aria-hidden />{s.label}</div>
      {days.map((d) => { const id = mealId(d, s.id); const m = byId.get(id); const r = m?.recipeId ? recipeById.get(m.recipeId) : undefined;
        return <div role="cell" key={d} className={cx('cdp-cell', over === id && from !== id && 'is-over')} onDragOver={(e) => { if (from) { e.preventDefault(); if (over !== id) setOver(id); } }} onDrop={(e) => drop(e, d, s.id)}>
          <button type="button" className={cx(m ? 'cdp-meal' : 'cdp-add', d === now && 'is-now', from === id && 'is-drag')} draggable={!!m} aria-label={m ? `${s.label} de ${weekday(d)}: ${dishName(m, r)}` : `${s.hint} de ${weekday(d)}`}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); setTimeout(() => setFrom(id)); }} onDragEnd={end} onClick={() => edit(d, s.id)}>
            {m ? <><strong>{dishName(m, r)}</strong>{r?.minutes && <small>{r.minutes} min</small>}</> : <Plus size={20} aria-hidden />}
          </button>
        </div>; })}
    </div>)}
  </div>;
}
