import { useState } from 'react';
import { Button, FieldGroup, Segmented, Sheet, toast } from '@/ui';
import { fmt, parse, plural, today, WEEKDAYS } from '@/lib/dates';
import { useCollection } from '@/lib/store';
import type { Day } from '@/lib/types';
import { usePlaceDays } from './MealSheet';
import { SLOTS, dishName, mealId, setMeals, type Dish, type Slot } from './model';

/** Coloca um prato em um ou mais dias; com `from`, copia ou move uma refeição já planejada. */
export function PlaceSheet({ dish, name, from, onClose }: { dish: Dish; name: string; from?: { day: Day; slot: Slot }; onClose: () => void }) {
  const [slot, setSlot] = useState<Slot>(from?.slot ?? 'jantar'); const [picked, setPicked] = useState<Day[]>([]);
  const days = usePlaceDays(from?.day); const meals = useCollection('meals'); const recipes = useCollection('recipes');
  const isSource = (d: Day) => from?.day === d && from.slot === slot;
  const targets = picked.filter((d) => !isSource(d));
  const replaced = targets.flatMap((d) => { const m = meals.find((x) => x.id === mealId(d, slot)); return m ? [dishName(m, recipes.find((r) => r.id === m.recipeId))] : []; });
  const save = (move: boolean) => {
    if (!targets.length) return;
    const undo = setMeals([...targets.map((day) => ({ day, slot, dish })), ...(move && from ? [{ ...from, dish: null }] : [])]);
    toast(move ? 'Refeição movida' : from ? 'Refeição copiada' : `No cardápio em ${plural(targets.length, 'dia', 'dias')}`, { label: 'Desfazer', run: undo }); onClose();
  };
  return <Sheet open onClose={onClose} title={from ? `Copiar ou mover ${name}` : `Planejar ${name}`} footer={<>
    {from && <Button variant="soft" disabled={targets.length !== 1} onClick={() => save(true)}>Mover</Button>}
    <Button disabled={!targets.length} onClick={() => save(false)}>{from ? 'Copiar' : 'Colocar no cardápio'}</Button></>}>
    <FieldGroup label="Refeição"><Segmented label="Refeição" value={slot} onChange={setSlot} options={SLOTS.map((s) => ({ value: s.id, label: s.label }))} /></FieldGroup>
    <FieldGroup label="Dias"><div className="cdp-pick">{days.map((d) => <button type="button" key={d} disabled={isSource(d)} aria-pressed={targets.includes(d)} aria-current={d === today() ? 'date' : undefined} aria-label={fmt(d, "EEEE, d 'de' MMMM")} onClick={() => setPicked(picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d])}>
      <small>{WEEKDAYS[parse(d).getDay()]}</small><b className="num">{fmt(d, 'd')}</b>{meals.some((m) => m.id === mealId(d, slot)) && <i aria-hidden />}</button>)}</div></FieldGroup>
    <p className="small muted" aria-live="polite">{replaced.length ? `Vai substituir: ${replaced.join(', ')}.` : 'O pontinho marca os dias que já têm essa refeição.'}</p>
  </Sheet>;
}
