import { useMemo } from 'react';
import { Angry, Frown, Laugh, Meh, Minus, Plus, Smile } from 'lucide-react';
import { setHabit } from '@/lib/actions';
import { diffDays, parse, plural, relDay } from '@/lib/dates';
import type { DayItem } from '@/lib/dayItems';
import { go } from '@/lib/router';
import { create, getDoc, remove, update, useCollection, useDoc, useSettings } from '@/lib/store';
import type { Day, Goal, Habit, JournalEntry, Meal } from '@/lib/types';
import { Bar, Button, Check, cx, IconButton, Section, toast } from '@/ui';
import { goalProgress } from './plan';
import { openItem, payWithUndo } from './Timeline';

export function Habits({ day }: { day: Day }) {
  const habits = useCollection('habits'), logs = useCollection('habitLogs');
  const list = useMemo(() => habits.filter((h) => !h.archived && h.days.includes(parse(day).getDay())).sort((a, b) => a.order - b.order), [habits, day]);
  const values = useMemo(() => new Map(logs.filter((l) => l.day === day).map((l) => [l.habitId, l.value])), [logs, day]);
  if (!list.length) return null;
  const done = list.filter((h) => (values.get(h.id) ?? 0) >= h.target).length;
  const tap = (h: Habit) => {
    const v = getDoc('habitLogs', `${h.id}:${day}`)?.value ?? 0;
    if (v < h.target) { navigator.vibrate?.(12); setHabit(h.id, day, v + 1); return; }
    setHabit(h.id, day, 0); if (h.target > 1) toast(`${h.name} zerado`, { label: 'Desfazer', run: () => setHabit(h.id, day, v) });
  };
  return <Section title="Hábitos" action={<Button small variant="ghost" onClick={() => go('habitos')}>{done === list.length ? 'Todos feitos' : `${done} de ${list.length} feitos`}</Button>}>
    <ul className="hj-habits">{list.map((h) => {
      const v = values.get(h.id) ?? 0, ok = v >= h.target, many = h.target > 1; const count = `${v} de ${h.target}${h.unit ? ` ${h.unit}` : ''}`;
      return <li key={h.id}><button type="button" className={cx(`tone-${h.tone}`, ok && 'is-ok')} aria-pressed={ok} aria-label={many ? `${h.name}, ${count}` : h.name} onClick={() => tap(h)}>
        <span className="hj-orb"><svg viewBox="0 0 60 60" aria-hidden><circle cx="30" cy="30" r="27" />{v > 0 && <circle className="on" cx="30" cy="30" r="27" pathLength="1" strokeDasharray={`${Math.min(1, v / h.target)} 1`} />}</svg><span aria-hidden>{h.emoji}</span></span>
        <span className="hj-hname">{h.name}</span>{many && <span className="hj-hcount num">{v} de {h.target}</span>}
      </button></li>;
    })}</ul>
  </Section>;
}

const liters = (ml: number) => (ml < 1000 ? `${ml} ml` : `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`);
export function Water({ day }: { day: Day }) {
  const ml = useDoc('health', day)?.waterMl ?? 0; const goal = useSettings().waterGoalMl;
  const add = (n: number) => {
    const d = getDoc('health', day); const waterMl = Math.max(0, (d?.waterMl ?? 0) + n);
    if (d) update('health', day, { waterMl }); else create('health', { id: day, day, waterMl });
  };
  return <section className="hj-water tone-ceu" aria-label="Água">
    <button type="button" className="hj-water-n" onClick={() => go('saude')}><strong className="num">{liters(ml)}</strong><span>{goal > 0 && ml >= goal ? 'Meta de água batida' : `de ${liters(goal)} de água`}</span></button>
    {ml > 0 && <IconButton icon={Minus} label="Tirar 250 ml" onClick={() => add(-250)} />}
    <button type="button" className="hj-water-add" onClick={() => add(250)}><Plus size={18} aria-hidden />250 ml</button>
    <i aria-hidden><b style={{ width: `${goal > 0 ? Math.min(100, (ml / goal) * 100) : 0}%` }} /></i>
  </section>;
}

const MOODS = [{ v: 1, label: 'Péssimo', icon: Angry }, { v: 2, label: 'Ruim', icon: Frown }, { v: 3, label: 'Mais ou menos', icon: Meh }, { v: 4, label: 'Bem', icon: Smile }, { v: 5, label: 'Ótimo', icon: Laugh }] as const;
const isBlank = (e: JournalEntry) => !e.text && !e.highlight && !e.gratitude.length && !e.tags.length;
export function Mood({ day }: { day: Day }) {
  const entry = useDoc('journal', day); const mood = entry?.mood;
  const pick = (v: JournalEntry['mood']) => {
    const e = getDoc('journal', day);
    if (!e) create('journal', { id: day, day, mood: v, text: '', gratitude: [], tags: [] });
    else if (e.mood !== v) update('journal', day, { mood: v });
    else if (isBlank(e)) remove('journal', day); else update('journal', day, { mood: undefined });
  };
  return <Section title={mood ? `Humor: ${MOODS[mood - 1].label.toLowerCase()}` : 'Como está o dia?'} action={mood && <Button small variant="ghost" onClick={() => go('diario')}>{entry?.text ? 'Abrir diário' : 'Escrever sobre isso'}</Button>}>
    <div className="hj-moods" role="group" aria-label="Humor de hoje">{MOODS.map(({ v, label, icon: I }) => <button type="button" key={v} aria-pressed={mood === v} aria-label={label} title={label} onClick={() => pick(v)}><I size={30} strokeWidth={1.8} aria-hidden /></button>)}</div>
  </Section>;
}

/** Contas e aniversários que se aproximam (os de hoje já estão na linha do dia). */
export function Soon({ items, day }: { items: DayItem[]; day: Day }) {
  if (!items.length) return null;
  return <Section title="Chegando"><ul className="hj-rows">{items.map((i) => {
    const late = i.day < day; const n = diffDays(i.day, day);
    const when = late ? `Venceu ${n === -1 ? 'ontem' : `há ${-n} dias`}` : i.kind === 'conta' ? `Vence ${relDay(i.day).toLowerCase()}` : [relDay(i.day), i.detail && `faz ${i.detail}`].filter(Boolean).join(', ');
    return <li key={i.key} className={`hj-row tone-${i.tone}`}>
      {i.kind === 'conta' ? <span className="hj-mark"><Check checked={false} tone={late ? 'coral' : i.tone} label={`Marcar ${i.title} como paga`} onChange={() => payWithUndo(i)} /></span> : <span className="hj-date num" aria-hidden>{+i.day.slice(8)}</span>}
      <button type="button" className="hj-main" onClick={() => openItem(i)}><span className="item-title">{i.title}</span><span className={cx('item-sub', late && 'is-late')}>{when}</span></button>
      {i.kind === 'conta' && <span className="hj-cost num">{i.detail}</span>}
    </li>;
  })}</ul></Section>;
}

const SLOTS: { id: Meal['slot']; label: string }[] = [{ id: 'cafe', label: 'Café' }, { id: 'almoco', label: 'Almoço' }, { id: 'lanche', label: 'Lanche' }, { id: 'jantar', label: 'Jantar' }];
export function Meals({ day }: { day: Day }) {
  const meals = useCollection('meals'), recipes = useCollection('recipes');
  const list = useMemo(() => SLOTS.flatMap((s) => {
    const m = meals.find((x) => x.id === `${day}:${s.id}`); const r = m?.recipeId ? recipes.find((x) => x.id === m.recipeId) : undefined;
    const name = r?.name ?? m?.text; return name ? [{ ...s, name, minutes: r?.minutes }] : [];
  }), [meals, recipes, day]);
  if (!list.length) return null;
  return <Section title="Na mesa" action={<Button small variant="ghost" onClick={() => go('cardapio')}>Ver cardápio</Button>}>
    <dl className="hj-meals">{list.map((m) => <div key={m.id}><dt>{m.label}</dt><dd>{m.name}{m.minutes && <span className="muted small">, {m.minutes} min</span>}</dd></div>)}</dl>
  </Section>;
}

export function pickGoal(goals: Goal[]) {
  return goals.filter((g) => g.status === 'ativa').sort((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'))[0] as Goal | undefined;
}
export function GoalSpot({ goal, day }: { goal: Goal; day: Day }) {
  const n = goal.deadline ? diffDays(goal.deadline, day) : undefined; const step = goal.milestones.find((m) => !m.done);
  const num = (v: number) => v.toLocaleString('pt-BR');
  const status = [
    goal.target ? `${num(goal.current ?? 0)} de ${num(goal.target)} ${goal.unit ?? ''}`.trim() : goal.milestones.length > 0 && `${goal.milestones.filter((m) => m.done).length} de ${plural(goal.milestones.length, 'etapa', 'etapas')}`,
    n !== undefined && (n > 0 ? `${n === 1 ? 'falta' : 'faltam'} ${plural(n, 'dia', 'dias')}` : n === 0 ? 'o prazo é hoje' : 'o prazo passou'),
  ].filter(Boolean).join(', ');
  return <Section title="Meta em destaque"><button type="button" className={`hj-goal tone-${goal.tone}`} onClick={() => go(`metas/${goal.id}`)}>
    <span className="item-title">{goal.title}</span><Bar value={goalProgress(goal)} tone={goal.tone} label="Progresso da meta" />
    {status && <span className="item-sub">{status}</span>}{step && <span className="item-sub">Próxima etapa: {step.text}</span>}
  </button></Section>;
}
