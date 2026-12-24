import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Eye, EyeOff, FileDown, FileUp, Plus } from 'lucide-react';
import { fmt, toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { useCollection } from '@/lib/store';
import type { Transaction, TxCategory } from '@/lib/types';
import { Button, IconButton, Menu, Page, Section, Segmented, toast } from '@/ui';
import { billRows, CAT_LABEL, compare, monthOf, shiftMonth, totals } from './calc';
import { Cofrinhos } from './Cofrinhos';
import { BillItem, Contas } from './Contas';
import { Editor } from './Editor';
import { exportCSV, Importar, readCSV, type Parsed } from './Importar';
import { Lancamentos } from './Lancamentos';
import { Orcamentos, PaceBar, useBudgets } from './Orcamentos';
import { Hidden, useMoney } from './parts';
import { Relatorio } from './Relatorio';
import './financas.css';

const TABS = [{ value: 'lancamentos', label: 'Lançamentos' }, { value: 'contas', label: 'Contas' }, { value: 'orcamentos', label: 'Orçamentos' }, { value: 'cofrinhos', label: 'Cofrinhos' }, { value: 'relatorio', label: 'Relatório' }];
const KEY = 'norte:financas:ocultar'; const readHidden = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const nameOf = (m: string, now: string) => fmt(`${m}-01`, m.slice(0, 4) === now.slice(0, 4) ? 'MMMM' : "MMMM 'de' yyyy");

export default function View({ param }: { param?: string }) {
  const today = toDay(useNow()); const all = useCollection('transactions'), bills = useCollection('bills'), budgets = useCollection('budgets'), savings = useCollection('savings');
  const [month, setMonth] = useState(monthOf(today)); const [hidden, setHidden] = useState(readHidden); const [cat, setCat] = useState<TxCategory>();
  const [editing, setEditing] = useState<Transaction | 'novo' | null>(null); const [csv, setCsv] = useState<Parsed>(); const file = useRef<HTMLInputElement>(null), tabs = useRef<HTMLDivElement>(null);
  const txs = useMemo(() => all.filter((t) => monthOf(t.day) === month), [all, month]); const monthName = nameOf(month, today);
  const tab = TABS.some((t) => t.value === param) ? param! : 'lancamentos'; const sheet = editing ?? (param === 'novo' ? 'novo' : null);
  const close = () => { setEditing(null); if (param === 'novo') go('financas', true); }; const add = () => setEditing('novo');
  const hide = () => { setHidden(!hidden); try { localStorage.setItem(KEY, hidden ? '0' : '1'); } catch { /* só nesta visita */ } };
  useEffect(() => { const s = tabs.current?.querySelector('.seg'), b = s?.querySelector<HTMLElement>('[aria-pressed=true]'); if (s && b) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; }, [tab]);
  return <Hidden.Provider value={hidden}><Page className="fin" title="Finanças" actions={<>
    <IconButton icon={hidden ? EyeOff : Eye} label={hidden ? 'Mostrar valores' : 'Ocultar valores'} aria-pressed={hidden} onClick={hide} />
    <Menu small={false} items={[{ label: 'Importar CSV', icon: FileUp, onClick: () => file.current?.click() }, { label: 'Exportar este mês', icon: FileDown, onClick: () => exportCSV(txs, month) }, { label: 'Exportar tudo', icon: Download, onClick: () => exportCSV(all, 'tudo') }]} />
    <Button icon={Plus} onClick={add}>Lançar</Button></>}>
    <input ref={file} type="file" accept=".csv,text/csv,text/plain" hidden aria-label="Arquivo CSV" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readCSV(f).then(setCsv, (x: Error) => toast(x.message)); }} />
    <Hero all={all} txs={txs} month={month} today={today} monthName={monthName} setMonth={setMonth} />
    <div className="fin-tabs" ref={tabs}><Segmented label="Seção" options={TABS} value={tab} onChange={(t) => go(`financas/${t}`, true)} /></div>
    {tab === 'lancamentos' && <div className="fin-cols"><div><Lancamentos {...{ all, txs, monthName, cat, setCat }} onNew={add} onEdit={setEditing} /></div><Aside {...{ txs, month, today, bills, budgets }} /></div>}
    {tab === 'contas' && <Contas {...{ bills, month, monthName, today }} />}
    {tab === 'orcamentos' && <Orcamentos {...{ budgets, all, txs, month, monthName, today }} />}
    {tab === 'cofrinhos' && <Cofrinhos savings={savings} today={today} />}
    {tab === 'relatorio' && <Relatorio {...{ all, txs, month, monthName }} onNew={add} onCategory={(c) => { setCat(c); go('financas/lancamentos', true); }} />}
    {sheet && <Editor key={sheet === 'novo' ? 'novo' : sheet.id} tx={sheet === 'novo' ? undefined : sheet} month={month} onClose={close} />}
    {csv && <Importar data={csv} onClose={() => setCsv(undefined)} />}
  </Page></Hidden.Provider>;
}

function Hero({ all, txs, month, today, monthName, setMonth }: { all: Transaction[]; txs: Transaction[]; month: string; today: string; monthName: string; setMonth: (m: string) => void }) {
  const m = useMoney(); const t = useMemo(() => totals(txs), [txs]); const cmp = useMemo(() => compare(all, month, today), [all, month, today]);
  const ahead = month === monthOf(today) ? totals(txs.filter((x) => x.day > today)) : null; const prev = nameOf(shiftMonth(month, -1), month); const used = t.in ? t.out / t.in : t.out ? 1 : 0;
  return <section className={`fin-hero tone-${t.net < 0 ? 'coral' : 'folha'}`} aria-label={`Resumo de ${monthName}`}>
    <div className="fin-nav"><IconButton icon={ChevronLeft} label="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))} /><h2 aria-live="polite">{monthName}</h2><IconButton icon={ChevronRight} label="Próximo mês" onClick={() => setMonth(shiftMonth(month, 1))} />{month !== monthOf(today) && <button type="button" className="fin-now" onClick={() => setMonth(monthOf(today))}>Mês atual</button>}</div>
    <div className="fin-net"><p>Saldo do mês</p><strong>{m(t.net)}</strong>
      {cmp && <p>{cmp.untilDay ? `Até o dia ${cmp.untilDay}, ` : ''}{cmp.delta === 0 ? `igual a ${prev}` : `${m(Math.abs(cmp.delta))} a ${cmp.delta > 0 ? 'mais' : 'menos'} que em ${prev}`}</p>}
      {ahead && (ahead.in > 0 || ahead.out > 0) && <p>Já conta {[ahead.in && `${m(ahead.in)} a receber`, ahead.out && `${m(ahead.out)} a sair`].filter(Boolean).join(' e ')} até o fim do mês</p>}</div>
    <div className="fin-flow"><dl><div><dt>Entradas</dt><dd>{m(t.in)}</dd></div><div><dt>Saídas</dt><dd>{m(t.out)}</dd></div></dl>
      <div className="fin-used" aria-hidden><i style={{ width: `${Math.min(1, used) * 100}%` }} /></div><p>{t.in ? `Saiu ${Math.round(used * 100)}% do que entrou` : t.out ? 'Ainda não entrou nada neste mês' : 'Nenhum lançamento ainda'}</p></div>
  </section>;
}

/** Só no computador: o que pede atenção, ao lado dos lançamentos. */
function Aside({ txs, month, today, bills, budgets }: { txs: Transaction[]; month: string; today: string; bills: Parameters<typeof billRows>[0]; budgets: Parameters<typeof useBudgets>[0] }) {
  const m = useMoney(); const due = useMemo(() => billRows(bills, month, today).filter((r) => !r.paid).slice(0, 5), [bills, month, today]); const rows = useBudgets(budgets, txs, month, today).slice(0, 4);
  const see = (t: string, label: string) => <Button variant="ghost" small onClick={() => go(`financas/${t}`, true)}>{label}</Button>;
  return <aside className="fin-aside">
    <Section title="A pagar" action={see('contas', bills.length ? 'Ver contas' : 'Cadastrar')}>{due.length ? <ul className="items">{due.map((r) => <BillItem key={r.bill.id} row={r} />)}</ul> : <p className="muted small">{bills.length ? 'Nada pendente neste mês.' : 'Cadastre luz, aluguel e internet para não perder o vencimento.'}</p>}</Section>
    <Section title="Orçamentos" action={see('orcamentos', budgets.length ? 'Ver todos' : 'Criar')}>{rows.length ? <ul className="fin-mini">{rows.map(({ b, p }) => <li key={b.id}><span>{CAT_LABEL[b.category]}</span><span className="num">{p.left < 0 ? `Passou ${m(-p.left)}` : `Restam ${m(p.left)}`}</span><PaceBar p={p} label={CAT_LABEL[b.category]} /></li>)}</ul> : <p className="muted small">Defina um teto por categoria e acompanhe o ritmo do mês.</p>}</Section>
  </aside>;
}
