import { useState } from 'react';
import { WEEKDAYS, fmt, parse, plural } from '@/lib/dates';
import { cx } from '@/ui';
import { METRICS, axis, capDay, fmtMetric, fmtTick, type MetricId, type Week } from './calc';

interface Props { week: Week; prev: Week; metric: MetricId; ids: MetricId[]; onMetric: (m: MetricId) => void; today: string }
/** Faixa cheia com a semana dia a dia. Barras claras são esta semana; as apagadas, a anterior. */
export function WeekChart(p: Props) {
  const m = METRICS.find((x) => x.id === p.metric)!;
  return <section className="rv-chart" aria-label={`${m.label}, dia a dia`}>
    <div className="rv-chart-head"><h2>{m.label}</h2>
      <p className="rv-legend"><span><i />Esta semana</span><span><i className="rv-old" />Semana anterior</span></p>
    </div>
    <div className="hscroll rv-picks" role="group" aria-label="Medida do gráfico">{p.ids.map((id) => <button type="button" key={id} aria-pressed={id === p.metric} onClick={() => p.onMetric(id)}>{METRICS.find((x) => x.id === id)!.short}</button>)}</div>
    <Plot key={`${p.metric}/${p.week.days[0]}`} {...p} />
  </section>;
}

function Plot({ week, prev, metric, today }: Props) {
  const now = week.values[metric], old = prev.values[metric]; const { max, ticks } = axis(metric, [...now, ...old]);
  const peak = now.reduce<number>((b, v, i) => ((v ?? 0) > (now[b] ?? 0) ? i : b), 0);
  const [sel, setSel] = useState(now[peak] ? peak : Math.max(0, week.elapsed - 1)); const [over, setOver] = useState<number>(); const on = over ?? sel;
  const pct = (v: number) => `${(v / max) * 100}%`; const dots = metric === 'humor'; const m = METRICS.find((x) => x.id === metric)!;
  const say = (v: number | null, i: number) => (i >= week.elapsed ? 'Ainda não chegou' : fmtMetric(metric, v));
  const what = week.details[metric][on];
  return <>
    <div className={cx('rv-plot', dots && 'rv-dots')} onPointerLeave={() => setOver(undefined)}>
      <div className="rv-grid" aria-hidden>{ticks.map((t) => <span key={t} style={{ bottom: pct(t) }}><b className="num">{fmtTick(metric, t).replace('R$ ', '')}</b></span>)}</div>
      {dots && <Lines a={now} b={old} max={max} />}
      <div className="rv-cols">{week.days.map((d, i) => <button type="button" key={d} aria-pressed={i === on} className={cx('rv-col', d === today && 'rv-today')} onClick={() => { setSel(i); setOver(undefined); }} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(i)} onFocus={(e) => e.currentTarget.matches(':focus-visible') && setSel(i)}
        aria-label={`${capDay(d)}: ${say(now[i], i)}. Semana anterior: ${fmtMetric(metric, old[i])}`}>
        <span className="rv-area">
          {!!old[i] && <i className="rv-old" style={{ [dots ? 'bottom' : 'height']: pct(old[i]!) }} />}
          {now[i] ? <i className="rv-now" style={{ [dots ? 'bottom' : 'height']: pct(now[i]!) }} /> : i < week.elapsed && now[i] === 0 && <i className="rv-now rv-zero" />}
          {i === on && !!now[i] && <em className="num" style={{ bottom: pct(now[i]!) }}>{metric === 'gastos' ? fmtTick(metric, now[i]!) : metric === 'humor' ? now[i] : fmtMetric(metric, now[i])}</em>}
        </span>
        <span className="rv-day">{WEEKDAYS[parse(d).getDay()]}<small className="num">{fmt(d, 'd')}</small></span>
      </button>)}</div>
    </div>
    <div className="rv-read" aria-live="polite"><p><strong>{capDay(week.days[on])}</strong><span>{say(now[on], on)}{prev.values[metric][on] !== null && `, contra ${fmtMetric(metric, old[on])} na semana anterior`}</span></p>
      {what.length > 0 && <p className="rv-what">{m.verb}: {what.slice(0, 4).join(', ')}{what.length > 4 && ` e mais ${plural(what.length - 4, 'item', 'itens')}`}</p>}
    </div>
  </>;
}

/** Linha do humor, interrompida nos dias sem registro. */
function Lines({ a, b, max }: { a: (number | null)[]; b: (number | null)[]; max: number }) {
  const path = (l: (number | null)[]) => l.map((v, i) => (v === null ? '' : `${i && l[i - 1] !== null ? 'L' : 'M'}${i + .5} ${100 - (v / max) * 100}`)).join('');
  return <svg className="rv-line" viewBox="0 0 7 100" preserveAspectRatio="none" aria-hidden><path className="rv-line-old" d={path(b)} /><path d={path(a)} /></svg>;
}

/** Os mesmos números em texto, para quem prefere ler ou usa leitor de tela. */
export function WeekTable({ week, ids }: { week: Week; ids: MetricId[] }) {
  return <details className="rv-table"><summary>Ver todos os números, dia a dia</summary><div tabIndex={0} role="region" aria-label="Números da semana"><table>
    <thead><tr><th scope="col">Medida</th>{week.days.map((d) => <th scope="col" key={d}>{WEEKDAYS[parse(d).getDay()]} {fmt(d, 'd')}</th>)}</tr></thead>
    <tbody>{ids.map((id) => <tr key={id}><th scope="row">{METRICS.find((m) => m.id === id)!.short}</th>{week.values[id].map((v, i) => <td className="num" key={i}>{v === null ? <span aria-label="sem registro">–</span> : fmtMetric(id, v)}</td>)}</tr>)}</tbody>
  </table></div></details>;
}
