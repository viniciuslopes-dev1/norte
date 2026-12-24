import { useContext, useMemo, useState, type ReactNode } from 'react';
import { cap, fmt, plural } from '@/lib/dates';
import type { Transaction, TxCategory } from '@/lib/types';
import { Button, cx, Empty, Section } from '@/ui';
import { byCategory, CAT_LABEL, monthOf, series, shiftMonth, ticks } from './calc';
import { CatIcon, Hidden, useMoney } from './parts';

const short = (m: string) => fmt(`${m}-01`, 'MMM').replace('.', '');
const axis = (c: number) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(c / 100);

export function Relatorio({ all, txs, month, monthName, onCategory, onNew }: { all: Transaction[]; txs: Transaction[]; month: string; monthName: string; onCategory: (c: TxCategory) => void; onNew: () => void }) {
  if (!all.length) return <Empty title="O relatório nasce do uso" action={<Button onClick={onNew}>Lançar agora</Button>}>Com os primeiros lançamentos, aqui aparece para onde foi o dinheiro e como o saldo evolui.</Empty>;
  return <div className="fin-cols fin-cols-even"><Categorias {...{ all, txs, month, monthName, onCategory }} /><Evolucao key={month} all={all} month={month} /></div>;
}

function Categorias({ all, txs, month, monthName, onCategory }: { all: Transaction[]; txs: Transaction[]; month: string; monthName: string; onCategory: (c: TxCategory) => void }) {
  const m = useMoney(); const [open, setOpen] = useState<TxCategory>(); const prev = shiftMonth(month, -1);
  const rows = useMemo(() => byCategory(txs), [txs]); const before = useMemo(() => new Map(byCategory(all.filter((t) => monthOf(t.day) === prev)).map((c) => [c.category, c.cents])), [all, prev]);
  const total = rows.reduce((a, r) => a + r.cents, 0);
  return <Section title={`Para onde foi em ${monthName}`}>{!rows.length ? <p className="muted">Nenhuma saída neste mês.</p> : <ul className="fin-bars">{rows.map((r) => { const d = r.cents - (before.get(r.category) ?? 0); return <li key={r.category}>
    <button type="button" aria-expanded={open === r.category} onClick={() => setOpen(open === r.category ? undefined : r.category)}><CatIcon category={r.category} /><span className="fin-bars-name">{CAT_LABEL[r.category]}</span><span className="num fin-val">{m(r.cents)}</span><i aria-hidden style={{ width: `${(r.cents / rows[0].cents) * 100}%` }} /></button>
    {open === r.category && <div className="fin-more"><p>{(r.cents / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% das saídas, em {plural(r.count, 'lançamento', 'lançamentos')}. {d === 0 ? `Igual a ${fmt(`${prev}-01`, 'MMMM')}.` : `${m(Math.abs(d))} ${d > 0 ? 'a mais' : 'a menos'} que em ${fmt(`${prev}-01`, 'MMMM')}.`}</p><Button small variant="soft" onClick={() => onCategory(r.category)}>Ver lançamentos</Button></div>}
  </li>; })}</ul>}</Section>;
}

/** Dois gráficos, uma escala cada, e uma única leitura: o mês tocado vale para ambos. */
function Evolucao({ all, month }: { all: Transaction[]; month: string }) {
  const m = useMoney(), hidden = useContext(Hidden); const data = useMemo(() => series(all, month), [all, month]); const [i, setI] = useState(data.length - 1); const s = data[i];
  const bars = useMemo(() => ticks(0, Math.max(...data.map((d) => Math.max(d.in, d.out)))), [data]), line = useMemo(() => ticks(Math.min(...data.map((d) => d.sum)), Math.max(...data.map((d) => d.sum))), [data]);
  const pos = (v: number, t: number[]) => ((v - t[0]) / (t.at(-1)! - t[0])) * 100; const x = (k: number) => ((k + .5) / data.length) * 100;
  const pts = data.map((d, k) => `${x(k)},${100 - pos(d.sum, line)}`);
  const plot = (t: number[], inner: ReactNode, name: string) => <div className="fin-plot" role="group" aria-label={name}>
    {t.map((v) => <div key={v} className={cx('fin-grid', v === 0 && 'is-zero')} style={{ bottom: `${pos(v, t)}%` }} aria-hidden><span className="num">{hidden ? '••' : axis(v)}</span></div>)}
    <div className="fin-marks">{inner}<div className="fin-hits">{data.map((d, k) => <button key={d.month} type="button" aria-pressed={k === i} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setI(k); }} onFocus={() => setI(k)} onClick={() => setI(k)} aria-label={`${cap(fmt(`${d.month}-01`, "MMMM 'de' yyyy"))}: entradas ${m(d.in)}, saídas ${m(d.out)}, acumulado ${m(d.sum)}`} />)}</div></div>
  </div>;
  const months = <div className="fin-months" aria-hidden>{data.map((d, k) => <span key={d.month} className={k === i ? 'on' : undefined}>{short(d.month)}</span>)}</div>;
  return <div>
    <Section title="Entradas e saídas em 6 meses">
      <dl className="fin-read" aria-live="polite"><div className="fin-read-m">{cap(fmt(`${s.month}-01`, "MMMM 'de' yyyy"))}</div><div><dt><i className="k-in" />Entradas</dt><dd className="num">{m(s.in)}</dd></div><div><dt><i className="k-out" />Saídas</dt><dd className="num">{m(s.out)}</dd></div><div><dt>Saldo</dt><dd className="num">{m(s.net)}</dd></div></dl>
      {plot(bars, data.map((d, k) => <div key={d.month} className={cx('fin-pair', k === i && 'on')}><i className="k-in" style={{ height: `${pos(d.in, bars)}%` }} /><i className="k-out" style={{ height: `${pos(d.out, bars)}%` }} /></div>), 'Entradas e saídas por mês')}{months}
    </Section>
    <Section title="Saldo acumulado" action={<strong className="num fin-acc">{m(s.sum)}</strong>}>
      {plot(line, <><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><polygon points={`${x(0)},${100 - pos(0, line)} ${pts.join(' ')} ${x(data.length - 1)},${100 - pos(0, line)}`} /><polyline points={pts.join(' ')} vectorEffect="non-scaling-stroke" /></svg><span className="fin-cross" style={{ left: `${x(i)}%` }} /><span className="fin-dot" style={{ left: `${x(i)}%`, bottom: `${pos(s.sum, line)}%` }} /></>, 'Saldo acumulado por mês')}{months}
      <p className="small muted">Soma de tudo que você já lançou até o fim de cada mês.</p>
    </Section>
    <details className="fin-table"><summary>Ver em tabela</summary><div><table className="num"><thead><tr><th scope="col">Mês</th><th scope="col">Entradas</th><th scope="col">Saídas</th><th scope="col">Acumulado</th></tr></thead><tbody>{data.map((d) => <tr key={d.month}><th scope="row">{cap(short(d.month))}</th><td>{m(d.in)}</td><td>{m(d.out)}</td><td>{m(d.sum)}</td></tr>)}</tbody></table></div></details>
  </div>;
}
