import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { Banknote, Car, GraduationCap, HandCoins, HeartPulse, House, Repeat, Shapes, ShoppingBag, ShoppingCart, Ticket, Utensils, type LucideIcon } from 'lucide-react';
import { money } from '@/lib/dates';
import { getDoc, remove, update } from '@/lib/store';
import type { Tone, Transaction, TxCategory } from '@/lib/types';
import { Chip, cx, MoneyInput } from '@/ui';
import { CAT_LABEL } from './calc';

const CAT: Record<TxCategory, { icon: LucideIcon; tone: Tone }> = {
  moradia: { icon: House, tone: 'uva' }, mercado: { icon: ShoppingCart, tone: 'folha' }, 'comer-fora': { icon: Utensils, tone: 'coral' }, transporte: { icon: Car, tone: 'ceu' },
  saude: { icon: HeartPulse, tone: 'rosa' }, lazer: { icon: Ticket, tone: 'sol' }, educacao: { icon: GraduationCap, tone: 'anil' }, assinaturas: { icon: Repeat, tone: 'uva' },
  compras: { icon: ShoppingBag, tone: 'rosa' }, salario: { icon: Banknote, tone: 'folha' }, extra: { icon: HandCoins, tone: 'folha' }, outros: { icon: Shapes, tone: 'pedra' },
};
export const CATS_OUT: TxCategory[] = ['mercado', 'comer-fora', 'transporte', 'moradia', 'compras', 'lazer', 'saude', 'assinaturas', 'educacao', 'outros'];
export const CATS_IN: TxCategory[] = ['salario', 'extra', 'outros'];

export function CatIcon({ category }: { category: TxCategory }) { const { icon: I, tone } = CAT[category]; return <span className={`fin-cat tone-${tone}`} aria-hidden><I size={19} /></span>; }
export function CatChips({ options, value, onChange, className }: { options: TxCategory[]; value?: TxCategory; onChange: (c: TxCategory) => void; className?: string }) {
  return <div className={cx('fin-chips', className)}>{options.map((c) => { const { icon: I, tone } = CAT[c]; return <Chip key={c} tone={tone} active={value === c} onClick={() => onChange(c)}><I size={17} aria-hidden />{CAT_LABEL[c]}</Chip>; })}</div>;
}

/** Valores escondidos ou não, para a tela inteira. */
export const Hidden = createContext(false);
export function useMoney() { const h = useContext(Hidden); return h ? (_: number) => 'R$ ••••' : money; }

/** Dinheiro no estilo maquininha: o cursor fica sempre no fim, senão o dígito entra no lugar errado. */
export function Cash({ big, focus, ...p }: { cents: number; onChange: (c: number) => void; big?: boolean; focus?: boolean; 'aria-label'?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // o <dialog> dá o foco a quem tem o atributo; o autoFocus do React não o escreve no HTML
  useLayoutEffect(() => { if (focus) ref.current?.querySelector('input')?.setAttribute('autofocus', ''); }, []);
  return <span ref={ref} className={big ? 'fin-cash' : undefined}><MoneyInput {...p} autoComplete="off" onSelect={(e) => { const i = e.currentTarget, n = i.value.length; if (i.selectionStart === i.selectionEnd && i.selectionEnd !== n) i.setSelectionRange(n, n); }} /></span>;
}

/** Exclui lançamentos; os que vieram de uma conta do mês devolvem a conta para "a pagar". */
export function removeTx(list: Transaction[]): () => void {
  const undo = remove('transactions', list.map((t) => t.id));
  const flip = (paid: boolean) => list.forEach((t) => {
    const month = t.id.startsWith('bill:') ? t.id.slice(-7) : '', b = t.billId ? getDoc('bills', t.billId) : undefined;
    if (b && month) update('bills', b.id, { paidMonths: [...b.paidMonths.filter((m) => m !== month), ...(paid ? [month] : [])] });
  });
  flip(false); return () => { undo(); flip(true); };
}
