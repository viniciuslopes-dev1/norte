import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, getDaysInMonth } from 'date-fns';
import { cap, diffDays, fmt, fold, parse, plural, relDay, toDay, WEEKDAY_LETTERS } from '@/lib/dates';
import { useCollection, useSettings } from '@/lib/store';
import type { Day, JournalEntry } from '@/lib/types';
import { Button, cx, IconButton, SearchInput, Section } from '@/ui';
import { Insights } from './Insights';
import { MOOD_LABEL, MoodFace, MOODS } from './Mood';

interface P { day: Day; today: Day; onDay: (d: Day) => void }

export function Lookback({ day, today, onDay }: P) {
  const all = useCollection('journal'); const [q, setQ] = useState(''); const query = useDeferredValue(q.trim());
  return <div className="dia-back">
    <SearchInput value={q} onChange={setQ} placeholder="Buscar no diário" />
    {query ? <Results all={all} query={query} onDay={onDay} /> : <><Calendar {...{ all, day, today, onDay }} /><OnThisDay {...{ all, day, onDay }} /><Insights all={all} today={today} onDay={onDay} /></>}
  </div>;
}

function Calendar({ all, day, today, onDay }: P & { all: JournalEntry[] }) {
  const { weekStart } = useSettings(); const [month, setMonth] = useState(day.slice(0, 7));
  useEffect(() => setMonth(day.slice(0, 7)), [day]);
  const byDay = useMemo(() => new Map(all.map((e) => [e.day, e])), [all]);
  const first = parse(`${month}-01`); const lead = (first.getDay() - weekStart + 7) % 7;
  const move = (n: number) => setMonth(toDay(addMonths(first, n)).slice(0, 7));
  return <section className="dia-cal">
    <div className="dia-cal-head"><IconButton icon={ChevronLeft} label="Mês anterior" onClick={() => move(-1)} /><h2 aria-live="polite">{cap(fmt(first, first.getFullYear() === parse(today).getFullYear() ? 'MMMM' : "MMMM 'de' yyyy"))}</h2><IconButton icon={ChevronRight} label="Próximo mês" disabled={month >= today.slice(0, 7)} onClick={() => move(1)} /></div>
    <div className="dia-grid">
      {WEEKDAY_LETTERS.map((_, i) => <span key={i} className="dia-dow" aria-hidden>{WEEKDAY_LETTERS[(i + weekStart) % 7]}</span>)}
      {Array.from({ length: getDaysInMonth(first) }, (_, i) => {
        const d = `${month}-${String(i + 1).padStart(2, '0')}`; const e = byDay.get(d);
        return <button type="button" key={d} disabled={d > today} style={i ? undefined : { gridColumnStart: lead + 1 }} className={cx('num', e?.mood && `dia-m${e.mood}`, e && !e.mood && 'has-text', d === today && 'is-today')} aria-current={d === day ? 'date' : undefined}
          aria-label={`${fmt(d, "d 'de' MMMM")}${e ? `, ${e.mood ? `humor ${MOOD_LABEL[e.mood].toLowerCase()}` : 'com registro'}` : ''}`} onClick={() => onDay(d)}>{i + 1}</button>;
      })}
    </div>
    <ul className="dia-legend" aria-label="Cores do humor">{MOODS.map((m) => <li key={m}><i className={`dia-m${m}`} />{MOOD_LABEL[m]}</li>)}</ul>
  </section>;
}

const since = (d: Day, day: Day) => {
  const m = (+day.slice(0, 4) - +d.slice(0, 4)) * 12 + +day.slice(5, 7) - +d.slice(5, 7);
  return m % 12 ? `Há ${plural(m, 'mês', 'meses')}` : `Há ${plural(m / 12, 'ano', 'anos')}`;
};
const excerpt = (e: JournalEntry) => e.text.trim() || e.highlight || e.gratitude.filter(Boolean).join(', ') || e.tags.join(', ') || (e.mood ? `Dia ${MOOD_LABEL[e.mood].toLowerCase()}` : '');

/** Mesmo dia do mês nos últimos doze meses e mesma data em qualquer ano anterior. */
function OnThisDay({ all, day, onDay }: Omit<P, 'today'> & { all: JournalEntry[] }) {
  const [more, setMore] = useState(false);
  const list = useMemo(() => all.filter((e) => e.day < day && e.day.slice(8) === day.slice(8) && (e.day.slice(5) === day.slice(5) || diffDays(day, e.day) < 366)).sort((a, b) => b.day.localeCompare(a.day)), [all, day]);
  return <Section title={`Outros dias ${+day.slice(8)}`}>
    {list.length ? <div className="items">{(more ? list : list.slice(0, 3)).map((e) => <Entry key={e.id} e={e} when={`${since(e.day, day)}, em ${fmt(e.day, "MMMM 'de' yyyy")}`} onDay={onDay}>{excerpt(e)}</Entry>)}</div> : <p className="muted small">Aqui voltam os registros desta mesma data em meses e anos anteriores.</p>}
    {list.length > 3 && !more && <Button small variant="ghost" onClick={() => setMore(true)}>Ver mais {list.length - 3}</Button>}
  </Section>;
}

const Entry = ({ e, when, onDay, children }: { e: JournalEntry; when: string; onDay: (d: Day) => void; children: ReactNode }) => <button type="button" className="dia-entry" onClick={() => onDay(e.day)}>{e.mood ? <MoodFace mood={e.mood} size={36} /> : <span className="dia-noface" aria-hidden />}<span><b>{when}</b><span>{children}</span></span></button>;

function Results({ all, query, onDay }: { all: JournalEntry[]; query: string; onDay: (d: Day) => void }) {
  const hits = useMemo(() => {
    const words = fold(query).split(/\s+/);
    return all.filter((e) => { const f = fold([e.text, e.highlight, ...e.gratitude, ...e.tags].join('\n')); return words.every((w) => f.includes(w)); }).sort((a, b) => b.day.localeCompare(a.day));
  }, [all, query]);
  return <section className="dia-results" aria-live="polite">
    <h2>{hits.length ? plural(hits.length, 'dia encontrado', 'dias encontrados') : 'Nada encontrado'}</h2>
    {!hits.length && <p className="muted">Tente uma palavra só, uma etiqueta ou o nome de alguém.</p>}
    <div className="items">{hits.slice(0, 60).map((e) => <Entry key={e.id} e={e} when={relDay(e.day)} onDay={onDay}><Snippet e={e} query={query} /></Entry>)}</div>
    {hits.length > 60 && <p className="muted small">Mostrando os 60 mais recentes.</p>}
  </section>;
}
/** Trecho em volta da primeira palavra encontrada. */
function Snippet({ e, query }: { e: JournalEntry; query: string }) {
  const w = fold(query).split(/\s+/)[0];
  const src = ([e.text, e.highlight, ...e.gratitude, ...e.tags].find((s) => s && fold(s).includes(w)) ?? e.text).normalize('NFC');
  // só vale marcar quando tirar os acentos não mudou o comprimento (emoji e afins podem mudar)
  const f = fold(src); const at = f.length === src.length ? f.indexOf(w) : -1; if (at < 0) return <>{src}</>;
  const from = Math.max(0, at - 40); return <>{from > 0 && '…'}{src.slice(from, at)}<mark>{src.slice(at, at + w.length)}</mark>{src.slice(at + w.length)}</>;
}
