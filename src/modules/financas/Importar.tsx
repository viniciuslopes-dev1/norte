import { useMemo, useState } from 'react';
import { fmt, money, plural } from '@/lib/dates';
import { create, getAll, remove } from '@/lib/store';
import type { Transaction } from '@/lib/types';
import { Button, Sheet, toast, Toggle } from '@/ui';
import { onlyNew, parseCSV, toCSV, totals } from './calc';

export type Parsed = ReturnType<typeof parseCSV>;
export async function readCSV(file: File): Promise<Parsed> {
  const buf = await file.arrayBuffer(); let text: string;
  // bancos ainda exportam em Windows-1252
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-1252').decode(buf); }
  const p = parseCSV(text); if (!p.rows.length) throw new Error('Nenhuma linha com data e valor válidos.'); return p;
}
export function exportCSV(txs: Transaction[], name: string) {
  if (!txs.length) return toast('Não há lançamentos para exportar');
  const url = URL.createObjectURL(new Blob([toCSV(txs)], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `norte-financas-${name}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  toast(`${plural(txs.length, 'lançamento exportado', 'lançamentos exportados')}`);
}
export function Importar({ data, onClose }: { data: Parsed; onClose: () => void }) {
  const [flip, setFlip] = useState(false);
  const rows = useMemo(() => { const l = flip ? data.rows.map((r) => { const kind = r.kind === 'entrada' ? 'saida' as const : 'entrada' as const; return { ...r, kind, category: r.category === 'extra' ? 'outros' as const : r.category === 'outros' && kind === 'entrada' ? 'extra' as const : r.category }; }) : data.rows; return onlyNew(l, getAll('transactions')); }, [data, flip]);
  const t = totals(rows), dup = data.rows.length - rows.length;
  const run = () => { const ids = rows.map((r) => create('transactions', r).id); toast(plural(ids.length, 'lançamento importado', 'lançamentos importados'), { label: 'Desfazer', run: () => remove('transactions', ids) }); onClose(); };
  return <Sheet open onClose={onClose} title="Importar CSV" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button disabled={!rows.length} onClick={run}>Importar {rows.length || ''}</Button></>}>
    <p>{rows.length ? `${plural(rows.length, 'lançamento novo', 'lançamentos novos')}: ${money(t.in)} de entradas e ${money(t.out)} de saídas.` : 'Tudo deste arquivo já está lançado.'}</p>
    {(dup > 0 || data.skipped > 0) && <p className="small muted">{[dup > 0 && `${plural(dup, 'linha repetida', 'linhas repetidas')}`, data.skipped > 0 && `${plural(data.skipped, 'linha sem', 'linhas sem')} data ou valor`].filter(Boolean).join(' e ')} fora da importação.</p>}
    {data.signed && <Toggle label="Trocar entradas e saídas" hint="Use para fatura de cartão, em que o gasto vem positivo." checked={flip} onChange={setFlip} />}
    <ul className="items">{rows.slice(0, 5).map((r, i) => <li key={i} className="item"><span className="item-main"><span className="item-title">{r.title}</span><span className="item-sub" style={{ display: 'block' }}>{fmt(r.day, "d 'de' MMM 'de' yyyy")}</span></span><span className={`num fin-val is-${r.kind}`}>{r.kind === 'entrada' && '+ '}{money(r.cents)}</span></li>)}</ul>
    {rows.length > 5 && <p className="small muted">E mais {rows.length - 5}.</p>}
  </Sheet>;
}
