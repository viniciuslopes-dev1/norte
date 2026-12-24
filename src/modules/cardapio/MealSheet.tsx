import { useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, Dices, Trash2 } from 'lucide-react';
import { Button, Dot, Sheet, SearchInput, toast } from '@/ui';
import { fold, shiftDay, today, weekOf } from '@/lib/dates';
import { go } from '@/lib/router';
import { useCollection, useDoc, useSettings } from '@/lib/store';
import type { Day } from '@/lib/types';
import { PlaceSheet } from './PlaceSheet';
import { dishName, mealId, setMeals, slotLabel, weekday, type Dish, type Slot } from './model';

export function MealSheet({ day, slot, onClose, onDraw }: { day: Day; slot: Slot; onClose: () => void; onDraw: () => void }) {
  const meal = useDoc('meals', mealId(day, slot)); const recipes = useCollection('recipes');
  const [q, setQ] = useState(''); const [placing, setPlacing] = useState(false);
  const text = q.trim(); const recipe = recipes.find((r) => r.id === meal?.recipeId);
  const found = useMemo(() => { const k = fold(text); return recipes.filter((r) => fold([r.name, ...r.tags].join(' ')).includes(k)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); }, [recipes, text]);
  const put = (dish: Dish) => { const undo = setMeals([{ day, slot, dish }]); if (meal) toast('Refeição trocada', { label: 'Desfazer', run: undo }); onClose(); };
  const enter = () => { if (text) { const same = found.find((r) => fold(r.name) === fold(text)); put(same ? { recipeId: same.id } : { text }); } };
  if (placing && meal) return <PlaceSheet dish={meal} name={dishName(meal, recipe)} from={meal} onClose={onClose} />;
  return <Sheet open onClose={onClose} title={`${slotLabel(slot)} de ${weekday(day)}`} onSubmit={enter}>
    {meal && <div className="cdp-now"><strong>{dishName(meal, recipe)}</strong><div>
      {recipe && <Button small variant="soft" icon={BookOpen} onClick={() => { onClose(); go(`cardapio/${recipe.id}`); }}>Ver receita</Button>}
      <Button small variant="soft" icon={ArrowLeftRight} onClick={() => setPlacing(true)}>Copiar ou mover</Button>
      <Button small variant="danger" icon={Trash2} onClick={() => { toast('Refeição tirada', { label: 'Desfazer', run: setMeals([{ day, slot, dish: null }]) }); onClose(); }}>Tirar</Button>
    </div></div>}
    <SearchInput value={q} onChange={setQ} placeholder={meal ? 'Trocar por outra coisa' : 'Escreva o prato ou busque receita'} />
    {text && <Button type="submit" variant="soft" className="cdp-free"><span className="trunc">Usar “{text}”</span></Button>}
    {slot === 'jantar' && !text && recipes.length > 0 && <Button variant="soft" icon={Dices} onClick={onDraw}>Sortear uma receita</Button>}
    {found.length > 0 && <div className="items">{found.map((r) => <button type="button" className="item" key={r.id} onClick={() => put({ recipeId: r.id })}><Dot tone={r.tone} /><span className="item-main item-title">{r.name}</span>{r.minutes && <span className="small muted num">{r.minutes} min</span>}</button>)}</div>}
    {!recipes.length && <p className="muted small">Você ainda não tem receitas. <button type="button" className="cdp-link" onClick={() => { onClose(); go('cardapio/receitas'); }}>Ver sugestões</button></p>}
  </Sheet>;
}

/** Dias que faz sentido oferecer: esta semana e a próxima, mais a semana de origem. */
export function usePlaceDays(from?: Day): Day[] {
  const { weekStart } = useSettings();
  return useMemo(() => { const a = weekOf(from ?? today(), weekStart); return [...a, ...a.map((d) => shiftDay(d, 7))]; }, [from, weekStart]);
}
