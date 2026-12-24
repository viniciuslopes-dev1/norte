import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { money } from '@/lib/dates';
import { create, remove } from '@/lib/store';
import type { Budget, Transaction, TxCategory } from '@/lib/types';
import { Button, Chip, Empty, Field, FieldGroup, Section, Sheet, toast } from '@/ui';
import { averages, byCategory, CAT_LABEL, pace, type Pace } from './calc';
import { CatChips, CatIcon, CATS_OUT, Cash, useMoney } from './parts';

const TONE = { ok: 'folha', rapido: 'sol', estourou: 'coral' } as const;
/** Barra do gasto com um traço em "hoje": passou do traço, está gastando rápido demais. */
export function PaceBar({ p, label }: { p: Pace; label: string }) {
  return <div className={`fin-pace tone-${TONE[p.state]}`} role="img" aria-label={`${label}: ${Math.round(p.used * 100)}% usado, ${Math.round(p.elapsed * 100)}% do mês passou`}><i style={{ width: `${Math.min(1, p.used) * 100}%` }} />{p.elapsed > 0 && p.elapsed < 1 && <b style={{ left: `${p.elapsed * 100}%` }} />}</div>;
}
export function useBudgets(budgets: Budget[], txs: Transaction[], month: string, today: string) {
  return useMemo(() => { const by = new Map(byCategory(txs).map((c) => [c.category, c.cents])); return budgets.map((b) => { const spent = by.get(b.category) ?? 0; return { b, spent, p: pace(spent, b.cents, month, today) }; }).sort((x, y) => y.p.used - x.p.used); }, [budgets, txs, month, today]);
}
export function Orcamentos({ budgets, all, txs, month, monthName, today }: { budgets: Budget[]; all: Transaction[]; txs: Transaction[]; month: string; monthName: string; today: string }) {
  const m = useMoney(); const [edit, setEdit] = useState<TxCategory | 'novo' | null>(null); const rows = useBudgets(budgets, txs, month, today); const avg = useMemo(() => averages(all, month), [all, month]);
  const limit = budgets.reduce((a, b) => a + b.cents, 0), spent = rows.reduce((a, r) => a + r.spent, 0), p = pace(spent, limit, month, today);
  const free = CATS_OUT.filter((c) => !budgets.some((b) => b.category === c)); const sheet = edit && <BudgetSheet budget={budgets.find((b) => b.category === edit)} free={free} avg={avg} onClose={() => setEdit(null)} />;
  if (!budgets.length) return <><Empty title="Dê um teto para cada gasto" action={<Button onClick={() => setEdit('novo')}>Criar orçamento</Button>}>Escolha uma categoria e quanto quer gastar por mês. O Norte avisa quando o ritmo estiver acima.</Empty>{sheet}</>;
  return <><div className="fin-cols">
    <Section title="Por categoria" action={free.length > 0 && <Button variant="soft" small icon={Plus} onClick={() => setEdit('novo')}>Novo orçamento</Button>}>
      <ul className="items">{rows.map(({ b, spent, p }) => <li key={b.id}><button type="button" className="fin-budget" onClick={() => setEdit(b.category)}>
        <CatIcon category={b.category} /><span className="item-title">{CAT_LABEL[b.category]}</span><span className="num fin-val">{p.left < 0 ? `Passou ${m(-p.left)}` : `Restam ${m(p.left)}`}</span>
        <PaceBar p={p} label={CAT_LABEL[b.category]} />
        <span className="item-sub">{m(spent)} de {m(b.cents)}</span><span className="item-sub fin-note">{p.state === 'rapido' ? 'Acima do ritmo, ' : ''}{p.perDay > 0 && month === today.slice(0, 7) ? `${p.state === 'rapido' ? 'dá' : 'Dá'} ${m(p.perDay)} por dia` : p.state === 'estourou' ? 'Teto ultrapassado' : ''}</span>
      </button></li>)}</ul>
    </Section>
    <div className="fin-sum fin-sum-first"><p>{p.left < 0 ? 'Acima do teto em' : 'Ainda dá para gastar em'} {monthName}</p><strong>{m(Math.abs(p.left))}</strong><PaceBar p={p} label="Todos os orçamentos" /><p className="small muted">{m(spent)} de {m(limit)}{p.elapsed > 0 && p.elapsed < 1 && '. O traço marca quanto do mês já passou.'}</p></div>
  </div>{sheet}</>;
}
function BudgetSheet({ budget, free, avg, onClose }: { budget?: Budget; free: TxCategory[]; avg: Map<TxCategory, number>; onClose: () => void }) {
  const [cat, setCat] = useState<TxCategory | undefined>(budget?.category); const [cents, setCents] = useState(budget?.cents ?? 0); const [error, setError] = useState(''); const a = cat && avg.get(cat);
  const save = () => { if (!cat) return setError('Escolha uma categoria.'); if (!cents) return setError('Digite o teto do mês.'); create('budgets', { id: cat, category: cat, cents }); onClose(); };
  const del = () => { toast(`Orçamento de ${CAT_LABEL[budget!.category]} excluído`, { label: 'Desfazer', run: remove('budgets', budget!.id) }); onClose(); };
  return <Sheet open onClose={onClose} onSubmit={save} title={budget ? `Orçamento de ${CAT_LABEL[budget.category]}` : 'Novo orçamento'} footer={<>{budget && <Button variant="danger" icon={Trash2} onClick={del}>Excluir</Button>}<Button type="submit">Salvar orçamento</Button></>}>
    {!budget && <FieldGroup label="Categoria"><CatChips options={free} value={cat} onChange={(c) => { setCat(c); setError(''); }} /></FieldGroup>}
    <Field label="Teto por mês" error={error}><Cash cents={cents} onChange={(c) => { setCents(c); setError(''); }} /></Field>
    {!!a && <div className="row wrap"><span className="small muted">Sua média recente é {money(a)}.</span><Chip onClick={() => setCents(a)}>Usar a média</Chip></div>}
  </Sheet>;
}
