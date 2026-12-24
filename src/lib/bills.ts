import { today } from './dates';
import { create, getDoc, remove, update } from './store';
export function payBill(billId: string, month: string, paid: boolean) {
  const b = getDoc('bills', billId); if (!b) return;
  const tx = `bill:${billId}:${month}`;
  update('bills', billId, { paidMonths: paid ? [...new Set([...b.paidMonths, month])] : b.paidMonths.filter((m) => m !== month) });
  if (paid) create('transactions', { id: tx, kind: 'saida', title: b.name, cents: b.cents, day: today(), category: b.category, billId });
  else remove('transactions', tx);
}
