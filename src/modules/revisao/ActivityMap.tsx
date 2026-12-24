import { useState } from 'react';
import { WEEKDAY_LETTERS, fmt, plural } from '@/lib/dates';
import { go } from '@/lib/router';
import { Section, cx } from '@/ui';
import { capDay, heatLevel, weekLabel, type MapDay } from './calc';

const acts = (n: number) => plural(n, 'atividade', 'atividades');
/** Cada coluna é uma semana e abre a revisão dela. */
export function ActivityMap({ weeks, selected }: { weeks: MapDay[][]; selected: string }) {
  const [hint, setHint] = useState<string>(); const all = weeks.flat(); const max = Math.max(...all.map((d) => d.count)); const total = all.reduce((a, d) => a + d.count, 0);
  const active = all.filter((d) => d.count).length;
  const month = (w: MapDay[], i: number) => { const m = fmt(w[0].day, 'MMM'); return i === 0 ? (fmt(weeks[1][0].day, 'MMM') === m ? m : '') : fmt(weeks[i - 1][0].day, 'MMM') !== m ? m : ''; };
  return <Section title="Últimos 3 meses">
    <p className="muted small">{total ? `${acts(total)} em ${plural(active, 'dia', 'dias')}: tarefas, hábitos, foco e diário. Toque numa semana para abrir.` : 'Os dias ganham cor quando você conclui tarefas, cumpre hábitos, foca ou escreve no diário.'}</p>
    <div className="rv-map" onPointerLeave={() => setHint(undefined)}>
      <div className="rv-map-days" aria-hidden><span />{[1, 2, 3, 4, 5, 6, 0].map((d, i) => <span key={d}>{i % 2 ? '' : WEEKDAY_LETTERS[d]}</span>)}</div>
      {weeks.map((w, i) => { const id = w[0].day; const n = w.reduce((a, d) => a + d.count, 0); const say = `Semana de ${weekLabel(id)}: ${acts(n)}`;
        return <button type="button" key={id} aria-current={id === selected || undefined} aria-label={say} onFocus={() => setHint(say)} onBlur={() => setHint(undefined)} onClick={() => { go(`revisao/${id}`); scrollTo({ top: 0 }); }}>
          <span className="rv-month">{month(w, i)}</span>
          {w.map((d) => <i key={d.day} className={cx(d.future ? 'rv-future' : `rv-h${heatLevel(d.count, max)}`)} onPointerEnter={() => setHint(d.future ? undefined : `${capDay(d.day)}: ${acts(d.count)}`)} />)}
        </button>; })}
    </div>
    <div className="rv-map-foot"><p className="rv-hint">{hint ?? `Aberta: ${weekLabel(selected)}`}</p><p className="rv-scale" aria-hidden>Menos{[0, 1, 2, 3, 4].map((l) => <i key={l} className={`rv-h${l}`} />)}Mais</p></div>
  </Section>;
}
