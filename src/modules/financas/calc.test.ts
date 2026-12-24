import { describe, expect, it } from 'vitest';
import type { Bill, Transaction } from '@/lib/types';
import * as c from './calc';
let k = 0;
const tx = (day: string, cents: number, p: Partial<Transaction> = {}): Transaction => ({ id: `${++k}`, createdAt: k, updatedAt: k, kind: 'saida', title: 'x', category: 'mercado', day, cents, ...p });
const inc = { kind: 'entrada', category: 'salario' } as const;

describe('meses e parcelas', () => {
  it('vira o ano nos dois sentidos', () => { expect(c.shiftMonth('2026-12', 1)).toBe('2027-01'); expect(c.shiftMonth('2026-01', -1)).toBe('2025-12'); expect(c.shiftMonth('2026-03', -15)).toBe('2024-12'); });
  it('soma exata em centavos', () => { for (const [v, n] of [[10000, 3], [1, 2], [99999, 7], [120000, 12]]) { const p = c.split(v, n); expect(p).toHaveLength(n); expect(p.reduce((a, b) => a + b)).toBe(v); } expect(c.split(10000, 3)).toEqual([3334, 3333, 3333]); });
  it('dia 31 não pula mês nem encolhe os seguintes', () => expect(c.installments(300, 4, '2027-12-31').map((p) => p.day)).toEqual(['2027-12-31', '2028-01-31', '2028-02-29', '2028-03-31']));
});
describe('totais', () => {
  const l = [tx('2026-10-05', 1000, inc), tx('2026-11-10', 300), tx('2026-11-28', 500), tx('2026-12-02', 100), tx('2026-12-03', 700, inc)];
  it('compara até o mesmo dia no mês corrente e inteiro no passado', () => { expect(c.compare(l, '2026-12', '2026-12-15')).toEqual({ delta: 900, untilDay: 15 }); expect(c.compare(l, '2026-12', '2027-01-15')).toEqual({ delta: 1400, untilDay: undefined }); expect(c.compare(l, '2026-10', '2026-12-15')).toBeNull(); });
  it('série acumula o que veio antes da janela', () => expect(c.series(l, '2026-12', 2).map((s) => [s.month, s.net, s.sum])).toEqual([['2026-11', -800, 200], ['2026-12', 600, 800]]));
  it('categorias só somam saídas, da maior para a menor', () => expect(c.byCategory([...l, tx('2026-12-01', 5000, { category: 'moradia' })]).map((x) => [x.category, x.cents])).toEqual([['moradia', 5000], ['mercado', 900]]));
  it('eixo cobre os extremos e passa pelo zero', () => { for (const [a, b] of [[0, 710000], [-123456, 98765], [0, 0], [-500, -200]]) { const t = c.ticks(a, b); expect(t[0]).toBeLessThanOrEqual(a); expect(t.at(-1)).toBeGreaterThanOrEqual(b); expect(t.some((x) => x === 0)).toBe(true); expect(t.length).toBeLessThan(8); } });
});
describe('contas, orçamento e cofrinho', () => {
  const b = (p: Partial<Bill>): Bill => ({ id: 'b', name: 'Luz', cents: 100, dueDay: 31, category: 'moradia', active: true, paidMonths: [], updatedAt: 0, createdAt: new Date(2026, 1, 3).getTime(), ...p });
  it('ajusta vencimento e não atrasa antes do cadastro', () => { const [r] = c.billRows([b({})], '2026-02', '2026-03-02'); expect([r.day, r.days, r.paid]).toEqual(['2026-02-28', -2, false]); expect(c.billRows([b({})], '2026-01', '2026-03-02')).toEqual([]); expect(c.billRows([b({ active: false, paidMonths: ['2026-01'] })], '2026-01', '2026-03-02')).toHaveLength(1); });
  it('ritmo do mês', () => { expect(c.pace(10000, 31000, '2026-12', '2026-12-11')).toMatchObject({ left: 21000, perDay: 1000, state: 'ok' }); expect(c.pace(20000, 31000, '2026-12', '2026-12-11').state).toBe('rapido'); expect(c.pace(31001, 31000, '2026-12', '2026-12-11').state).toBe('estourou'); expect(c.pace(30000, 31000, '2026-11', '2026-12-11')).toMatchObject({ state: 'ok', perDay: 0 }); });
  it('quanto por mês até o prazo', () => { const s = { targetCents: 10000, currentCents: 0 }; expect(c.savingPlan({ ...s, deadline: '2027-03-24' }, '2026-12-24')).toMatchObject({ months: 3, perMonth: 3334 }); expect(c.savingPlan({ ...s, deadline: '2026-12-30' }, '2026-12-24').months).toBe(1); expect(c.savingPlan({ ...s, deadline: '2026-12-01' }, '2026-12-24').late).toBe(true); expect(c.savingPlan({ targetCents: 5, currentCents: 9 }, '2026-12-24').done).toBe(true); });
});
describe('CSV', () => {
  it('vai e volta igual', () => {
    const l = [tx('2026-12-01', 123405, { title: 'Pão; "francês"', account: 'Conta' }), tx('2026-12-02', 5, { title: '=soma(1)' }), tx('2026-12-03', 620000, { ...inc, title: 'Salário' })]; const s = c.toCSV(l);
    expect(s.charCodeAt(0)).toBe(0xfeff); expect(s).toContain('1234,05'); expect(s).toContain("'=soma(1)");
    const r = c.parseCSV(s); expect(r.skipped).toBe(0); expect(r.rows).toEqual(l.map(({ kind, title, cents, day, category, account }) => ({ kind, title, cents, day, category, account }))); expect(c.onlyNew(r.rows, l)).toEqual([]);
  });
  it('lê extrato de banco com título, vírgula e sinal', () => { const r = c.parseCSV('Extrato conta 123\nData Lançamento,Histórico,Valor\n03/12/2026,"Padaria, centro",-12.50\n04/12/26,Pix,"1,234.56"\nsaldo,,\n'); expect(r).toMatchObject({ skipped: 1, signed: true }); expect(r.rows.map((x) => [x.day, x.kind, x.cents, x.title])).toEqual([['2026-12-03', 'saida', 1250, 'Padaria, centro'], ['2026-12-04', 'entrada', 123456, 'Pix']]); });
  it('valores e datas', () => { expect(['1.234,56', '1234.5', '-R$ 10', '(10,00)', '1.234', 'abc'].map(c.parseCents)).toEqual([123456, 123450, -1000, -1000, 123400, null]); expect(['31/02/2026', '2026-12-24T10:00', '1/2/2026'].map(c.parseDay)).toEqual([null, '2026-12-24', '2026-02-01']); });
  it('repetidos contam um a um', () => { const a = tx('2026-12-01', 100); expect(c.onlyNew([a, a, a], [a])).toHaveLength(2); });
  it('avisa quando não é um extrato', () => expect(() => c.parseCSV('a;b\n1;2')).toThrow(/Data e Valor/));
});
