import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { fmt, parse, shiftDay, toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { remove, useCollection, useDoc, useSettings } from '@/lib/store';
import type { Review } from '@/lib/types';
import { Button, Empty, IconButton, Menu, Page, Section, cx, toast } from '@/ui';
import { ActivityMap } from './ActivityMap';
import { activityMap, fmtDelta, fmtMetric, headline, lifeWheel, measureWeek, mondayOf, visibleMetrics, weekFromParam, weekHasData, weekLabel, type MetricId, type Src } from './calc';
import { LifeWheel } from './LifeWheel';
import { Ritual, SCORES, ScoreSun } from './Ritual';
import { WeekChart, WeekTable } from './WeekChart';
import './revisao.css';

function useSrc(): Src {
  const tasks = useCollection('tasks'), events = useCollection('events'), habits = useCollection('habits'), habitLogs = useCollection('habitLogs'), focus = useCollection('focus'), journal = useCollection('journal'), health = useCollection('health'), transactions = useCollection('transactions'), goals = useCollection('goals'), people = useCollection('people'), homeTasks = useCollection('homeTasks'), media = useCollection('media');
  return useMemo(() => ({ tasks, events, habits, habitLogs, focus, journal, health, transactions, goals, people, homeTasks, media }), [tasks, events, habits, habitLogs, focus, journal, health, transactions, goals, people, homeTasks, media]);
}
const open = (monday: string) => go(`revisao/${monday}`);

export default function View({ param }: { param?: string }) {
  const src = useSrc(); const today = toDay(useNow()); const { hiddenModules: hidden } = useSettings(); const reviews = useCollection('reviews');
  const monday = weekFromParam(param, today), current = monday === mondayOf(today), lastMonday = shiftDay(monday, -7);
  const review = useDoc('reviews', monday), lastReview = useDoc('reviews', lastMonday);
  const metrics = useMemo(() => visibleMetrics(hidden), [hidden]); const ids = useMemo(() => metrics.map((m) => m.id), [metrics]);
  const week = useMemo(() => measureWeek(src, monday, today), [src, monday, today]); const prev = useMemo(() => measureWeek(src, lastMonday, today, week.elapsed), [src, lastMonday, today, week.elapsed]);
  const map = useMemo(() => activityMap(src, hidden, today), [src, hidden, today]); const wheel = useMemo(() => lifeWheel(src, hidden, today), [src, hidden, today]);
  const [picked, setPicked] = useState<MetricId>(); const [ritual, setRitual] = useState(false); const chart = useRef<HTMLDivElement>(null);
  const metric = picked && ids.includes(picked) ? picked : ids.find((id) => week.values[id].some(Boolean)) ?? ids[0];
  const head = headline(week, ids, current); const hasNow = weekHasData(week, ids), hasPrev = weekHasData(prev, ids);
  // nos primeiros dias da semana, lembra da que acabou de terminar
  const pending = current && week.elapsed <= 3 && !lastReview && hasPrev;

  return <Page title="Revisão" className="rv" actions={<>
    {!current && <Button small variant="soft" onClick={() => go('revisao')}>Esta semana</Button>}
    <IconButton icon={ChevronLeft} label="Semana anterior" onClick={() => open(lastMonday)} />
    <IconButton icon={ChevronRight} label="Próxima semana" disabled={current} onClick={() => open(shiftDay(monday, 7))} /></>}>

    <div className="rv-hero"><p className="rv-when">{current ? 'Esta semana' : 'Semana'}, {weekLabel(monday)}</p>
      <h2 className="rv-headline">{head.main.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t))}</h2>
      {head.extra && <p className="muted">{head.extra}</p>}
      <div className="rv-cta"><Button variant={review ? 'soft' : 'sun'} onClick={() => setRitual(true)}>{review ? 'Retomar revisão' : 'Começar revisão'}</Button>{!review && <span className="muted small">Cinco passos curtos, salvos enquanto você escreve</span>}</div>
      {pending && <button type="button" className="rv-link" onClick={() => open(lastMonday)}>Revisar a semana passada, que ficou sem revisão</button>}
    </div>

    {hasNow || hasPrev ? <><div className="rv-board">
      <div ref={chart} className="rv-chart-slot"><WeekChart {...{ week, prev, metric, ids, today }} onMetric={setPicked} /></div>
      <div className="rv-ledger"><ul>{metrics.map((m) => <li key={m.id}><button type="button" aria-pressed={m.id === metric} onClick={() => { setPicked(m.id); chart.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }}>
        <span>{m.label}</span><b className={cx('num', week.total[m.id] === null && 'is-none')}>{fmtMetric(m.id, week.total[m.id])}</b><small>{fmtDelta(m.id, week.total[m.id], prev.total[m.id])}</small></button></li>)}</ul>
        <p className="rv-note">{current && week.elapsed < 7 ? (week.elapsed === 1 ? 'Diferença para a segunda-feira passada.' : `Diferença para os mesmos dias da semana anterior, de segunda a ${fmt(today, 'EEEE').replace('-feira', '')}.`) : 'Diferença para a semana anterior.'}</p></div>
    </div><WeekTable week={week} ids={ids} /></>
      : <Empty title="Os gráficos nascem do seu dia a dia" action={<Button variant="soft" onClick={() => go('tarefas')}>Abrir tarefas</Button>}>Conclua tarefas, marque hábitos ou registre compromissos, e a semana aparece aqui, dia a dia.</Empty>}

    {review && <ReviewText r={review} onEdit={() => setRitual(true)} />}
    <div className="rv-duo">{wheel.some((a) => a.score !== null) && <LifeWheel areas={wheel} />}<div><ActivityMap weeks={map} selected={monday} /><History list={reviews} current={monday} /></div></div>
    {ritual && <Ritual key={monday} week={monday} measured={week} onClose={() => setRitual(false)} />}
  </Page>;
}

function ReviewText({ r, onEdit }: { r: Review; onEdit: () => void }) {
  const parts = ([['O que deu certo', r.wins], ['O que travou', r.stuck], ['Foco da semana seguinte', r.next]] as const).filter(([, t]) => t.trim());
  return <Section className="rv-review" title="Sua revisão" action={<Menu label="Opções da revisão" items={[{ label: 'Editar revisão', icon: Pencil, onClick: onEdit }, { label: 'Excluir revisão', icon: Trash2, danger: true, onClick: () => { const undo = remove('reviews', r.id); toast('Revisão excluída', { label: 'Desfazer', run: undo }); } }]} />}>
    <div className="rv-review-grid">{r.score && <div className="rv-grade"><ScoreSun score={r.score} /><p><b>{r.score}</b> de 5</p><p>{SCORES[r.score - 1]}</p></div>}{parts.map(([t, body]) => <div key={t}><h3>{t}</h3><p>{body.trim()}</p></div>)}</div>
  </Section>;
}

function History({ list, current }: { list: Review[]; current: string }) {
  const [all, setAll] = useState(false); const sorted = useMemo(() => [...list].sort((a, b) => b.week.localeCompare(a.week)), [list]);
  return <Section title="Histórico de revisões" action={sorted.length > 5 && <Button small variant="ghost" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Ver todas (${sorted.length})`}</Button>}>
    {sorted.length ? <ul className="items">{(all ? sorted : sorted.slice(0, 5)).map((r) => { const line = [r.wins, r.next, r.stuck].map((t) => t.trim().split('\n')[0]).find(Boolean); const y = parse(r.week).getFullYear();
      return <li key={r.id}><button type="button" className="item rv-past" aria-current={r.week === current || undefined} onClick={() => { open(r.week); scrollTo({ top: 0 }); }}>{r.score ? <ScoreSun score={r.score} /> : <span className="rv-nosun" />}<span className="item-main"><span className="item-title">{weekLabel(r.week)}{y !== new Date().getFullYear() && ` de ${y}`}</span>{line && <span className="item-sub trunc">{line}</span>}</span>{r.score && <span className="small muted">{SCORES[r.score - 1]}</span>}</button></li>; })}</ul>
      : <p className="muted">Quando você fizer a primeira revisão, ela fica guardada aqui para reler depois.</p>}
  </Section>;
}
