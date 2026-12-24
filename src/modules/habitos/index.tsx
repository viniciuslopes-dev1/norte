import { useMemo, useState } from 'react';
import { ArrowDownUp, Flame, Plus } from 'lucide-react';
import { Button, cx, Empty, IconButton, Page } from '@/ui';
import { fold, parse, plural, toDay, useNow } from '@/lib/dates';
import type { Day, Habit } from '@/lib/types';
import { addIdea, archive, describeDays, IDEAS, statsOf, streakText, useHabits, useValues } from './data';
import { Mark } from './Controls';
import { Detail } from './Detail';
import { Editor } from './Editor';
import { Reorder } from './Reorder';
import { Week } from './Week';
import type { Stats } from './streak';
import './habitos.css';

export default function View({ param }: { param?: string }) { return param ? <Detail id={param} /> : <Overview />; }

function Overview() {
  const today = toDay(useNow()); const { active, archived } = useHabits(); const valuesOf = useValues(); const [sheet, setSheet] = useState<'new' | 'order'>();
  const stats = useMemo(() => new Map(active.map((h) => [h.id, statsOf(h, valuesOf(h.id), today)])), [active, valuesOf, today]);
  const dow = parse(today).getDay(); const due = active.filter((h) => h.days.includes(dow)); const off = active.filter((h) => !h.days.includes(dow));
  const val = (h: Habit) => valuesOf(h.id).get(today) ?? 0;
  const ideas = useMemo(() => { const has = new Set([...active, ...archived].map((h) => fold(h.name))); return IDEAS.filter((i) => !has.has(fold(i.name))); }, [active, archived]);
  return <Page title="Hábitos" className="hab" actions={active.length > 0 && <>{active.length > 1 && <IconButton icon={ArrowDownUp} label="Reordenar hábitos" onClick={() => setSheet('order')} />}<Button icon={Plus} onClick={() => setSheet('new')}>Novo hábito</Button></>}>
    {active.length ? <div className="hab-main">
      <div>
        <TodayBand done={due.filter((h) => val(h) >= h.target).length} total={due.length} part={due.reduce((n, h) => n + Math.min(1, val(h) / h.target), 0)} />
        <ul className="hab-today" aria-label="Hábitos de hoje">{due.map((h) => <TodayRow key={h.id} h={h} day={today} value={val(h)} stats={stats.get(h.id)!} />)}</ul>
        {due.length > 0 && off.length > 0 && <p className="hab-rest">Hoje é folga de {off.map((h) => h.name).join(', ')}.</p>}
      </div>
      <Week habits={active} valuesOf={valuesOf} stats={stats} today={today} />
    </div> : <Empty title="Que hábito começa hoje?" action={<Button icon={Plus} onClick={() => setSheet('new')}>Criar hábito</Button>}>Crie o seu ou toque numa das ideias abaixo.</Empty>}
    {active.length < 4 && ideas.length > 0 && <section className="section"><div className="section-head"><h2>Ideias para começar</h2></div><ul className="hab-ideas">{ideas.map((i) => <li key={i.name}><button type="button" className={`tone-${i.tone}`} onClick={() => addIdea(i)}><span className="hab-emoji" aria-hidden>{i.emoji}</span><span className="grow"><b><span className="sr">Adicionar </span>{i.name}</b><small>{i.target > 1 ? `${i.target} ${i.unit} por dia` : describeDays(i.days)}</small></span><Plus size={20} aria-hidden /></button></li>)}</ul></section>}
    {archived.length > 0 && <details className="hab-archived"><summary>{plural(archived.length, 'hábito arquivado', 'hábitos arquivados')}</summary><ul>{archived.map((h) => <li key={h.id}><a href={`#habitos/${h.id}`}><span aria-hidden>{h.emoji}</span> {h.name}</a><Button small variant="soft" onClick={() => archive(h, false)}>Voltar à lista</Button></li>)}</ul></details>}
    {sheet === 'new' && <Editor onClose={() => setSheet(undefined)} />}
    {sheet === 'order' && <Reorder habits={active} onClose={() => setSheet(undefined)} />}
  </Page>;
}

/** O sol sobe conforme o dia avança; com tudo pronto, ele toma a faixa inteira. */
function TodayBand({ done, total, part }: { done: number; total: number; part: number }) {
  const all = total > 0 && done === total;
  return <div className={cx('hab-band', all && 'is-all')}>
    <i aria-hidden className="hab-sun" style={{ '--up': total ? part / total : 0 } as React.CSSProperties} />
    <p role="status">{!total ? <><b>Folga</b><span>Nenhum hábito previsto para hoje.</span></> : all ? <><b>Dia completo</b><span>{total === 1 ? 'O hábito de hoje está feito.' : `Os ${total} hábitos de hoje estão feitos.`}</span></> : <><b className="num">{done} de {total}</b><span>{total - done === 1 ? 'Falta 1 hábito hoje' : `Faltam ${total - done} hábitos hoje`}</span></>}</p>
  </div>;
}

function TodayRow({ h, day, value, stats }: { h: Habit; day: Day; value: number; stats: Stats }) {
  return <li className={cx(`tone-${h.tone}`, value >= h.target && 'is-done')}>
    <a href={`#habitos/${h.id}`}><span className="hab-emoji" aria-hidden>{h.emoji}</span><span className="grow"><b>{h.name}</b><small>{h.time && <span>{h.time}</span>}{h.target > 1 && <span>{value} de {h.target} {h.unit}</span>}{stats.current > 1 && <span className="hab-flame"><Flame size={14} aria-hidden />{streakText(h, stats.current)}</span>}{!h.time && h.target === 1 && stats.current <= 1 && <span>{describeDays(h.days)}</span>}</small></span></a>
    <Mark habit={h} day={day} value={value} />
  </li>;
}
