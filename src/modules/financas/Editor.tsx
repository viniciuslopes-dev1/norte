import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { money, plural, today } from '@/lib/dates';
import { create, getAll, uid, update } from '@/lib/store';
import type { Transaction, TxCategory } from '@/lib/types';
import { Button, Field, FieldGroup, Input, Segmented, Select, Sheet, toast } from '@/ui';
import { CAT_LABEL, installments } from './calc';
import { CatChips, CATS_IN, CATS_OUT, Cash, removeTx } from './parts';

/** Parcelas dividem o id: 'parc:<compra>:<n>'. */
const following = (t: Transaction) => { const [p, g, n] = t.id.split(':'); return p === 'parc' ? getAll('transactions').filter((x) => { const [q, h, m] = x.id.split(':'); return q === p && h === g && +m >= +n; }) : []; };

export function Editor({ tx, month, onClose }: { tx?: Transaction; month: string; onClose: () => void }) {
  const accounts = useMemo(() => [...new Set(getAll('transactions').map((t) => t.account).filter(Boolean))] as string[], []);
  const [f, set] = useState(() => ({
    kind: tx?.kind ?? ('saida' as Transaction['kind']), cents: tx?.cents ?? 0, title: tx?.title ?? '', category: tx?.category, n: 1,
    day: tx?.day ?? (month === today().slice(0, 7) ? today() : `${month}-01`), account: tx ? tx.account ?? '' : getAll('transactions').at(-1)?.account ?? '',
  }));
  const [error, setError] = useState(''); const p = (x: Partial<typeof f>) => { set((o) => ({ ...o, ...x })); setError(''); };
  const cats = f.kind === 'saida' ? CATS_OUT : CATS_IN; const later = tx ? following(tx) : [];
  const save = () => {
    if (!f.cents) return setError('Digite o valor.'); if (!f.category) return setError('Escolha uma categoria.'); if (!f.day) return setError('Escolha a data.');
    const base = { kind: f.kind, category: f.category, title: f.title.trim() || CAT_LABEL[f.category], account: f.account.trim() || undefined };
    if (tx) update('transactions', tx.id, { ...base, cents: f.cents, day: f.day });
    else if (f.kind === 'saida' && f.n > 1) {
      const g = uid(), ids = installments(f.cents, f.n, f.day).map((x, i) => create('transactions', { ...base, ...x, id: `parc:${g}:${i + 1}`, title: `${base.title} (${i + 1}/${f.n})` }));
      toast(`${f.n} parcelas lançadas`, { label: 'Desfazer', run: () => removeTx(ids) });
    } else { const t = create('transactions', { ...base, cents: f.cents, day: f.day }); toast(`${f.kind === 'saida' ? 'Saída' : 'Entrada'} de ${money(f.cents)} lançada`, { label: 'Desfazer', run: () => removeTx([t]) }); }
    onClose();
  };
  const del = (list: Transaction[]) => { const undo = removeTx(list); toast(list.length > 1 ? `${list.length} parcelas excluídas` : 'Lançamento excluído', { label: 'Desfazer', run: undo }); onClose(); };
  return <Sheet open onClose={onClose} onSubmit={save} title={tx ? 'Editar lançamento' : 'Novo lançamento'} footer={<>{tx && <Button variant="danger" icon={Trash2} onClick={() => del([tx])}>Excluir</Button>}<Button type="submit">Salvar lançamento</Button></>}>
    <Cash big focus={!tx} cents={f.cents} onChange={(cents) => p({ cents })} aria-label="Valor" />
    <div className="fin-kind"><Segmented label="Tipo" value={f.kind} onChange={(kind) => p({ kind, category: f.category === 'outros' || kind === tx?.kind ? tx?.category ?? f.category : undefined })} options={[{ value: 'saida', label: 'Saída' }, { value: 'entrada', label: 'Entrada' }]} /></div>
    {error && <p className="field-error" role="alert">{error}</p>}
    <FieldGroup label="Categoria"><CatChips options={cats} value={f.category} onChange={(category: TxCategory) => p({ category })} /></FieldGroup>
    <Field label="Descrição"><Input value={f.title} onChange={(e) => p({ title: e.target.value })} placeholder={f.category ? CAT_LABEL[f.category] : 'O que foi'} maxLength={120} /></Field>
    <div className="grid2">
      <Field label="Data"><Input type="date" value={f.day} onChange={(e) => p({ day: e.target.value })} /></Field>
      <Field label="Conta ou cartão"><Input value={f.account} onChange={(e) => p({ account: e.target.value })} list="fin-accounts" placeholder="Opcional" maxLength={40} /><datalist id="fin-accounts">{accounts.map((a) => <option key={a} value={a} />)}</datalist></Field>
    </div>
    {!tx && f.kind === 'saida' && <Field label="Pagamento" hint={f.n > 1 ? 'O valor acima é o total. Cada parcela entra em um mês, a partir da data.' : undefined}>
      <Select value={f.n} onChange={(e) => p({ n: +e.target.value })}><option value={1}>À vista</option>{Array.from({ length: 23 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n}x{f.cents >= n ? ` de ${money(Math.floor(f.cents / n))}` : ''}{f.cents >= n && f.cents % n ? ' (centavos nas primeiras)' : ''}</option>)}</Select>
    </Field>}
    {tx && later.length > 1 && <Button variant="ghost" icon={Trash2} onClick={() => del(later)}>Excluir esta e as próximas ({plural(later.length, 'parcela', 'parcelas')})</Button>}
  </Sheet>;
}
