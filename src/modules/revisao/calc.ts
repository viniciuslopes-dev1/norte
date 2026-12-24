/** Contas da revisão semanal. Sem React e sem ler o relógio: `today` entra sempre por parâmetro. */
import { cap, diffDays, fmt, fmtMin, money, parse, plural, shiftDay, toDay, weekOf } from '@/lib/dates';
import { isOverdue } from '@/lib/dayItems';
import { occurrences } from '@/lib/recurrence';
import type { Day, Goal, Habit, HabitLog, Models, Task } from '@/lib/types';

type Used = 'tasks' | 'events' | 'habits' | 'habitLogs' | 'focus' | 'journal' | 'health' | 'transactions' | 'goals' | 'people' | 'homeTasks' | 'media';
export type Src = { [K in Used]: Models[K][] };

export type MetricId = 'tarefas' | 'habitos' | 'foco' | 'compromissos' | 'humor' | 'sono' | 'gastos';
export const METRICS: { id: MetricId; module: string; label: string; short: string; verb: string }[] = [
  { id: 'tarefas', module: 'tarefas', label: 'Tarefas concluídas', short: 'Tarefas', verb: 'Concluiu' },
  { id: 'habitos', module: 'habitos', label: 'Hábitos cumpridos', short: 'Hábitos', verb: 'Cumpriu' },
  { id: 'foco', module: 'foco', label: 'Tempo de foco', short: 'Foco', verb: 'Focou em' },
  { id: 'compromissos', module: 'agenda', label: 'Compromissos', short: 'Compromissos', verb: 'Na agenda' },
  { id: 'humor', module: 'diario', label: 'Humor médio', short: 'Humor', verb: 'No diário' },
  { id: 'sono', module: 'saude', label: 'Sono médio', short: 'Sono', verb: '' },
  { id: 'gastos', module: 'financas', label: 'Gastos', short: 'Gastos', verb: 'Saiu com' },
];
export const visibleMetrics = (hidden: string[]) => METRICS.filter((m) => !hidden.includes(m.module));

export const mondayOf = (d: Day): Day => weekOf(d, 1)[0];
/** Segunda da semana pedida na rota; sem data válida, ou no futuro, vale a semana atual. */
export function weekFromParam(param: string | undefined, today: Day): Day {
  const now = mondayOf(today);
  if (!param || !/^\d{4}-\d\d-\d\d$/.test(param) || isNaN(+parse(param))) return now;
  const m = mondayOf(param); return m > now ? now : m;
}
export function weekLabel(monday: Day): string {
  const end = shiftDay(monday, 6);
  return monday.slice(0, 7) === end.slice(0, 7) ? `${fmt(monday, 'd')} a ${fmt(end, "d 'de' MMMM")}` : `${fmt(monday, "d 'de' MMM")} a ${fmt(end, "d 'de' MMM")}`;
}

const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const mean = (l: number[]) => (l.length ? sum(l) / l.length : null);
const nums = (l: (number | null)[]) => l.filter((v): v is number => v !== null);
const doneDay = (t: Task) => (t.status === 'done' && t.doneAt ? toDay(new Date(t.doneAt)) : '');
const lower = (l: Day[]) => l.reduce((a, b) => (a < b ? a : b));

/** Para cada dia: hábitos previstos e feitos. Um hábito só conta depois de existir e, se arquivado, até o último registro. */
export function habitTracker(habits: Habit[], logs: HabitLog[], today: Day) {
  const value = new Map(logs.map((l) => [`${l.habitId}:${l.day}`, l.value]));
  const seen = new Map<string, Day[]>(); for (const l of logs) { const s = seen.get(l.habitId); if (s) s.push(l.day); else seen.set(l.habitId, [l.day]); }
  const span = habits.map((h) => {
    const s = seen.get(h.id) ?? [];
    return { h, from: lower([toDay(new Date(h.createdAt)), ...s]), to: h.archived ? s.reduce((a, b) => (a > b ? a : b), '') : '9999' };
  });
  return (day: Day, only?: Set<string>) => {
    const due: Habit[] = [], done: Habit[] = []; if (day > today) return { due, done };
    const wd = parse(day).getDay();
    for (const { h, from, to } of span) {
      if (only && !only.has(h.id)) continue;
      if (day < from || day > to || !h.days.includes(wd)) continue;
      const ok = (value.get(`${h.id}:${day}`) ?? 0) >= Math.max(1, h.target);
      // o dia ainda não acabou: hábito pendente hoje não é hábito perdido
      if (ok) done.push(h); if (ok || day < today) due.push(h);
    }
    return { due, done };
  };
}

export interface Week { days: Day[]; /** quantos dias já chegaram (1 a 7) */ elapsed: number; values: Record<MetricId, (number | null)[]>; total: Record<MetricId, number | null>; details: Record<MetricId, string[][]> }
/** Mede a semana dia a dia. `upTo` limita o total aos primeiros dias, para comparar períodos iguais. */
export function measureWeek(s: Src, monday: Day, today: Day, upTo = 7): Week {
  const days = weekOf(monday, 1); const elapsed = Math.max(0, Math.min(7, diffDays(today, monday) + 1)); const at = habitTracker(s.habits, s.habitLogs, today);
  const occ = occurrences(s.events, days[0], days[6]);
  const label = new Map(s.tasks.map((t) => [t.id, t.title]));
  const uniq = (l: (string | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))];
  const perDay = days.map((d) => {
    const tasks = s.tasks.filter((t) => doneDay(t) === d), focus = s.focus.filter((f) => f.day === d), ev = occ.filter((o) => o.day === d);
    const tx = s.transactions.filter((t) => t.kind === 'saida' && t.day === d).sort((a, b) => b.cents - a.cents);
    const j = s.journal.find((e) => e.day === d), h = at(d);
    const v: Record<MetricId, number | null> = {
      tarefas: tasks.length, habitos: h.due.length ? h.done.length / h.due.length : null, foco: sum(focus.map((f) => f.minutes)), compromissos: ev.length,
      humor: j?.mood ?? null, sono: s.health.find((x) => x.day === d)?.sleepH || null, gastos: sum(tx.map((t) => t.cents)),
    };
    const detail: Record<MetricId, string[]> = {
      tarefas: tasks.map((t) => t.title), habitos: h.done.map((x) => x.name), foco: uniq(focus.map((f) => f.label || label.get(f.taskId ?? ''))), compromissos: ev.map((o) => o.event.title),
      humor: uniq([j?.highlight || j?.text.trim().split('\n')[0].slice(0, 120)]), sono: [], gastos: tx.map((t) => t.title),
    };
    return { v, detail, h };
  });
  const ids = METRICS.map((m) => m.id); const n = Math.min(upTo, elapsed); const pick = <T>(f: (id: MetricId) => T) => Object.fromEntries(ids.map((id) => [id, f(id)])) as Record<MetricId, T>;
  const values = pick((id) => perDay.map((p, i) => (i < elapsed ? p.v[id] : null)));
  const total = pick((id): number | null => {
    const l = nums(values[id].slice(0, n));
    if (id === 'humor' || id === 'sono') return mean(l);
    if (id !== 'habitos') return sum(l);
    const due = sum(perDay.slice(0, n).map((p) => p.h.due.length)); return due ? sum(perDay.slice(0, n).map((p) => p.h.done.length)) / due : null;
  });
  return { days, elapsed, values, total, details: pick((id) => perDay.map((p) => p.detail[id])) };
}
export const weekHasData = (w: Week, ids: MetricId[]) => ids.some((id) => !!w.total[id] || w.values[id].some(Boolean));

const dec = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
export function fmtMetric(id: MetricId, v: number | null): string {
  if (v === null) return 'Sem registro';
  switch (id) {
    case 'habitos': return `${Math.round(v * 100)}%`;
    case 'foco': return fmtMin(Math.round(v));
    case 'sono': return fmtMin(Math.round(v * 60));
    case 'humor': return `${dec(v)} de 5`;
    case 'gastos': return money(v);
    default: return String(v);
  }
}
/** Diferença em palavras, sem julgar se é bom ou ruim. */
export function fmtDelta(id: MetricId, now: number | null, before: number | null): string {
  if (now === null) return ''; if (before === null) return 'Sem registro antes';
  const unit = id === 'habitos' ? 100 : id === 'sono' ? 60 : id === 'humor' ? 10 : 1;
  const d = Math.round(now * unit) - Math.round(before * unit); if (!d) return 'Igual';
  const a = Math.abs(d), way = d > 0 ? 'a mais' : 'a menos';
  if (id === 'habitos') return `${plural(a, 'ponto', 'pontos')} ${way}`;
  if (id === 'humor') return `${dec(a / 10)} ${way}`;
  return `${id === 'foco' || id === 'sono' ? fmtMin(a) : id === 'gastos' ? money(a) : a} ${way}`;
}

const joinE = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
/** Resumo em uma frase (trechos entre ** ganham destaque) e um complemento, só com o que foi registrado. */
export function headline(w: Week, ids: MetricId[], current: boolean): { main: string; extra?: string } {
  const t = w.total; const has = (id: MetricId) => ids.includes(id) && !!t[id];
  const facts = [
    has('tarefas') && `concluiu **${plural(t.tarefas!, 'tarefa', 'tarefas')}**`,
    has('foco') && `focou por **${fmtMetric('foco', t.foco)}**`,
    has('habitos') && Math.round(t.habitos! * 100) > 0 && `cumpriu **${fmtMetric('habitos', t.habitos)} dos hábitos**`,
    has('compromissos') && `teve **${plural(t.compromissos!, 'compromisso', 'compromissos')}**`,
    has('sono') && `dormiu em média **${fmtMetric('sono', t.sono)}**`,
    has('gastos') && `registrou **${money(t.gastos!)}** em gastos`,
    has('humor') && `ficou com humor médio de **${fmtMetric('humor', t.humor)}**`,
  ].filter((x): x is string => !!x).slice(0, 3);
  if (!facts.length) return { main: current ? 'A semana ainda está em branco.' : 'Nada foi registrado nesta semana.' };
  const out: { main: string; extra?: string } = { main: `${current ? 'Até aqui, você' : 'Você'} ${joinE(facts)}.` };
  for (const [id, txt] of [['tarefas', 'mais tarefas concluídas'], ['foco', 'mais foco'], ['compromissos', 'mais compromissos']] as const) {
    if (!ids.includes(id)) continue;
    const max = Math.max(0, ...nums(w.values[id])); const best = w.values[id].flatMap((v, i) => (v === max ? [i] : []));
    if (max > (id === 'foco' ? 0 : 1) && best.length === 1) { out.extra = `O dia com ${txt} foi ${dayName(w.days[best[0]])}, com ${fmtMetric(id, max)}.`; break; }
  }
  return out;
}
export const dayName = (d: Day) => fmt(d, 'EEEE').replace('-feira', '');

/** Escala do eixo: máximo redondo e marcas. */
export function axis(id: MetricId, values: (number | null)[]): { max: number; ticks: number[] } {
  if (id === 'humor') return { max: 5, ticks: [1, 2, 3, 4, 5] }; if (id === 'habitos') return { max: 1, ticks: [0, .5, 1] };
  const top = Math.max(...nums(values), id === 'sono' ? 8 : 0);
  const steps = id === 'foco' ? [15, 30, 60, 120, 180, 240, 360] : id === 'sono' ? [2, 4, 6] : id === 'gastos' ? [1, 2, 5].flatMap((m) => [0, 1, 2, 3, 4].map((e) => m * 10 ** e * 1000)).sort((a, b) => a - b) : [1, 2, 5, 10, 20, 50, 100, 200];
  const step = steps.find((s) => s * 4 >= top) ?? Math.ceil(top / 4); const n = Math.max(id === 'sono' || id === 'gastos' ? 2 : 1, Math.ceil(top / step));
  return { max: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}
export const fmtTick = (id: MetricId, v: number) => (id === 'gastos' ? `R$ ${(v / 100).toLocaleString('pt-BR', { notation: 'compact' })}` : id === 'foco' && !v ? '0' : id === 'sono' ? `${v}h` : id === 'humor' ? String(v) : fmtMetric(id, v));

/* ---------- Mapa de atividade ---------- */
export interface MapDay { day: Day; count: number; future: boolean }
/** 13 semanas (segunda a domingo) até a semana atual. Conta tarefas, hábitos cumpridos, sessões de foco e páginas de diário. */
export function activityMap(s: Src, hidden: string[], today: Day, weeks = 13): MapDay[][] {
  const on = (m: string) => !hidden.includes(m); const count = new Map<Day, number>(); const add = (d: Day) => count.set(d, (count.get(d) ?? 0) + 1);
  if (on('tarefas')) for (const t of s.tasks) { const d = doneDay(t); if (d) add(d); }
  if (on('foco')) for (const f of s.focus) add(f.day);
  if (on('diario')) for (const j of s.journal) if (j.mood || j.text.trim()) add(j.day);
  const at = habitTracker(s.habits, s.habitLogs, today); const first = shiftDay(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => weekOf(shiftDay(first, w * 7), 1).map((day) => ({ day, future: day > today, count: day > today ? 0 : (count.get(day) ?? 0) + (on('habitos') ? at(day).done.length : 0) })));
}
/** Faixa de 0 a 4 relativa ao dia mais ativo do período. */
export const heatLevel = (n: number, max: number) => (n <= 0 ? 0 : Math.max(1, Math.ceil((n / Math.max(max, 4)) * 4)));

/* ---------- Roda da vida ---------- */
const AREAS: { id: Goal['area']; label: string }[] = [
  { id: 'saude', label: 'Saúde' }, { id: 'carreira', label: 'Carreira' }, { id: 'financas', label: 'Finanças' }, { id: 'relacoes', label: 'Relações' },
  { id: 'aprendizado', label: 'Aprendizado' }, { id: 'lazer', label: 'Lazer' }, { id: 'casa', label: 'Casa' }, { id: 'outro', label: 'Outros' },
];
export function goalProgress(g: Goal): number {
  const parts: number[] = []; if (g.target) parts.push(Math.min(1, Math.max(0, (g.current ?? 0) / g.target)));
  if (g.milestones.length) parts.push(g.milestones.filter((m) => m.done).length / g.milestones.length); return mean(parts) ?? 0;
}
export interface AreaScore { id: Goal['area']; label: string; score: number | null; parts: string[] }
/** Média do que existir em cada área: avanço das metas ativas, hábitos ligados a elas e semanas com atividade, nos últimos 28 dias. */
export function lifeWheel(s: Src, hidden: string[], today: Day): AreaScore[] {
  const on = (m: string) => !hidden.includes(m); const from = shiftDay(today, -27); const last28 = Array.from({ length: 28 }, (_, i) => shiftDay(from, i));
  const acts: Record<Goal['area'], Day[]> = { saude: [], carreira: [], financas: [], relacoes: [], aprendizado: [], lazer: [], casa: [], outro: [] };
  const byKind = { treino: 'saude', consulta: 'saude', reuniao: 'carreira', aula: 'aprendizado', viagem: 'lazer' } as const;
  if (on('agenda')) for (const o of occurrences(s.events, from, today)) { const a = byKind[o.event.kind as keyof typeof byKind]; if (a) acts[a].push(o.day); }
  if (on('saude')) for (const h of s.health) if (h.moveMin) acts.saude.push(h.day);
  if (on('financas')) for (const t of s.transactions) acts.financas.push(t.day);
  if (on('pessoas')) for (const p of s.people) if (p.lastContact) acts.relacoes.push(p.lastContact);
  if (on('casa')) for (const h of s.homeTasks) if (h.lastDone) acts.casa.push(h.lastDone);
  if (on('biblioteca')) for (const m of s.media) if (m.finishedOn) acts[m.type === 'livro' || m.type === 'curso' || m.type === 'artigo' ? 'aprendizado' : 'lazer'].push(m.finishedOn);
  const at = habitTracker(s.habits, s.habitLogs, today);
  return AREAS.map(({ id, label }) => {
    const scores: number[] = [], parts: string[] = []; const goals = on('metas') ? s.goals.filter((g) => g.area === id && g.status === 'ativa') : [];
    if (goals.length) { const v = mean(goals.map(goalProgress))!; scores.push(v); parts.push(`${goals.length > 1 ? 'metas' : 'meta'} em ${Math.round(v * 100)}%`); }
    const linked = new Set(on('habitos') ? goals.flatMap((g) => g.habitIds) : []);
    if (linked.size) {
      const l = last28.map((d) => at(d, linked)); const due = sum(l.map((x) => x.due.length));
      if (due) { const v = sum(l.map((x) => x.done.length)) / due; scores.push(v); parts.push(`hábitos em ${Math.round(v * 100)}%`); }
    }
    const weeks = new Set(acts[id].filter((d) => d >= from && d <= today).map((d) => Math.floor(diffDays(d, from) / 7))).size;
    if (weeks) { scores.push(weeks / 4); parts.push(`atividade em ${weeks} de 4 semanas`); }
    return { id, label, score: mean(scores), parts };
  }).filter((a) => a.id !== 'outro' || a.score !== null);
}

/* ---------- Apoio ao ritual ---------- */
export const overdueTasks = (tasks: Task[]) => tasks.filter(isOverdue).sort((a, b) => a.due!.localeCompare(b.due!) || a.priority - b.priority);
/** Próxima etapa em aberto de cada meta ativa, como ideia de foco. */
export const nextSteps = (goals: Goal[]) => goals.filter((g) => g.status === 'ativa').flatMap((g) => g.milestones.find((m) => !m.done)?.text ?? []).slice(0, 5);
export const appendLine = (text: string, line: string) => (text.split('\n').some((l) => l.trim() === line) ? text : `${text.trimEnd()}${text.trim() ? '\n' : ''}${line}`);
export const capDay = (d: Day) => cap(fmt(d, "EEEE, d 'de' MMMM"));
