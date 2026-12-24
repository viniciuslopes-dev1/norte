import { useMemo, useState } from 'react';
import { Dices } from 'lucide-react';
import { Button, Chip, FieldGroup, Sheet, toast } from '@/ui';
import { cap, today } from '@/lib/dates';
import { go } from '@/lib/router';
import { useCollection } from '@/lib/store';
import type { Day } from '@/lib/types';
import { drawDinner, mealId, setMeals, weekday } from './model';

export function DrawSheet({ day: first, days, onClose }: { day: Day; days: Day[]; onClose: () => void }) {
  const recipes = useCollection('recipes'); const meals = useCollection('meals'); const [day, setDay] = useState(first);
  const used = useMemo(() => new Set(meals.filter((m) => days.includes(m.day) && m.recipeId).map((m) => m.recipeId!)), [meals, days]);
  const [got, setGot] = useState(() => drawDinner(recipes, used)); const [spin, setSpin] = useState(0);
  const again = () => { setGot(drawDinner(recipes, used, got?.id)); setSpin(spin + 1); };
  const taken = meals.some((m) => m.id === mealId(day, 'jantar')); const options = days.filter((d) => d >= today() || days[6] < today());
  if (!got) return <Sheet open onClose={onClose} title="Sortear jantar" footer={<Button onClick={() => { onClose(); go('cardapio/receitas'); }}>Ver receitas</Button>}><p className="muted">O sorteio usa as suas receitas. Adicione algumas e volte aqui.</p></Sheet>;
  const save = () => { const undo = setMeals([{ day, slot: 'jantar', dish: { recipeId: got.id } }]); toast(`${got.name} no jantar de ${weekday(day)}`, { label: 'Desfazer', run: undo }); onClose(); };
  return <Sheet open onClose={onClose} title="Sortear jantar" footer={<><Button variant="soft" icon={Dices} disabled={recipes.length < 2} onClick={again}>Sortear de novo</Button><Button onClick={save}>{taken ? 'Trocar o jantar' : 'Colocar no jantar'}</Button></>}>
    <div key={spin} className={`cdp-drawn tone-${got.tone}`} aria-live="polite"><strong>{got.name}</strong><span>{[got.minutes && `${got.minutes} min`, got.servings && `serve ${got.servings}`].filter(Boolean).join(', ')}</span></div>
    <FieldGroup label="Para quando"><div className="row wrap">{options.map((d) => <Chip key={d} active={d === day} onClick={() => setDay(d)}>{d === today() ? 'Hoje' : cap(weekday(d))}</Chip>)}</div></FieldGroup>
    <p className="small muted">Receitas com etiqueta de café da manhã, lanche ou sobremesa ficam de fora.</p>
  </Sheet>;
}
