import { Coffee, Cookie, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { fmt, fold, shiftDay } from '@/lib/dates';
import { create, getAll, getDoc, remove, type NewDoc } from '@/lib/store';
import type { Day, Meal, Recipe, Tone } from '@/lib/types';

export type Slot = Meal['slot'];
export interface Dish { recipeId?: string; text?: string }
/** As quatro refeições atravessam o céu do dia: manhã amarela, tarde azul, fim de tarde coral, noite anil. */
export const SLOTS: { id: Slot; label: string; tone: Tone; icon: LucideIcon; hint: string }[] = [
  { id: 'cafe', label: 'Café', tone: 'sol', icon: Coffee, hint: 'Escolher café da manhã' },
  { id: 'almoco', label: 'Almoço', tone: 'ceu', icon: Sun, hint: 'Escolher almoço' },
  { id: 'lanche', label: 'Lanche', tone: 'coral', icon: Cookie, hint: 'Escolher lanche' },
  { id: 'jantar', label: 'Jantar', tone: 'anil', icon: Moon, hint: 'Escolher jantar' },
];
export const slotLabel = (s: Slot) => SLOTS.find((x) => x.id === s)!.label;
export const weekday = (d: Day) => fmt(d, 'EEEE').replace('-feira', '');
export const mealId = (day: Day, slot: Slot) => `${day}:${slot}`;
export const dishName = (m: Dish, recipe?: Recipe) => recipe?.name ?? m.text ?? 'Receita excluída';
export const stepsOf = (r: Recipe) => (r.steps ?? '').split('\n').map((s) => s.trim()).filter(Boolean);

export interface Change { day: Day; slot: Slot; dish: Dish | null }
/** Grava várias refeições de uma vez e devolve o desfazer. */
export function setMeals(changes: Change[]): () => void {
  const before = changes.map((c) => ({ id: mealId(c.day, c.slot), old: getDoc('meals', mealId(c.day, c.slot)) }));
  const put = (day: Day, slot: Slot, d: Dish) => create('meals', { id: mealId(day, slot), day, slot, recipeId: d.recipeId, text: d.recipeId ? undefined : d.text });
  for (const c of changes) if (c.dish) put(c.day, c.slot, c.dish);
  remove('meals', changes.filter((c) => !c.dish).map((c) => mealId(c.day, c.slot)));
  return () => { for (const b of before) if (b.old) put(b.old.day, b.old.slot, b.old); remove('meals', before.filter((b) => !b.old).map((b) => b.id)); };
}
/** Copia a semana anterior só para os espaços vazios. Null quando não há o que copiar. */
export function repeatLastWeek(days: Day[]): { count: number; undo: () => void } | null {
  const taken = new Set(getAll('meals').map((m) => m.id));
  const changes = getAll('meals').filter((m) => days.includes(shiftDay(m.day, 7)) && !taken.has(mealId(shiftDay(m.day, 7), m.slot))).map((m) => ({ day: shiftDay(m.day, 7), slot: m.slot, dish: m }));
  return changes.length ? { count: changes.length, undo: setMeals(changes) } : null;
}
/** Exclui a receita; onde ela estava planejada fica só o nome. */
export function deleteRecipe(r: Recipe): () => void {
  const undoMeals = setMeals(getAll('meals').filter((m) => m.recipeId === r.id).map((m) => ({ day: m.day, slot: m.slot, dish: { text: r.name } })));
  const undo = remove('recipes', r.id);
  return () => { undo(); undoMeals(); };
}
export const addRecipe = (r: NewDoc<'recipes'>) => create('recipes', r);

const NOT_DINNER = /cafe da manha|lanche|sobremesa|bolo|doce/;
/** Sorteia fora do que já está na semana e do que é café, lanche ou sobremesa, se sobrar opção. */
export function drawDinner(recipes: Recipe[], used: Set<string>, last?: string): Recipe | undefined {
  const dinner = recipes.filter((r) => !r.tags.some((t) => NOT_DINNER.test(fold(t))));
  const base = dinner.length ? dinner : recipes; const fresh = base.filter((r) => !used.has(r.id));
  let pool = fresh.length > 1 || (fresh.length && fresh[0].id !== last) ? fresh : base;
  if (pool.length > 1) pool = pool.filter((r) => r.id !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}

const wide = matchMedia('(min-width: 1160px)');
export const useWide = () => useSyncExternalStore((f) => { wide.addEventListener('change', f); return () => wide.removeEventListener('change', f); }, () => wide.matches);
