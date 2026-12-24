import { useMemo, useState } from 'react';
import { Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { payBill } from '@/lib/actions';
import { fmt, plural } from '@/lib/dates';
import { create, getDoc, remove, update } from '@/lib/store';
import type { Bill } from '@/lib/types';
import { Bar, Button, Check, cx, Empty, Field, FieldGroup, Menu, Section, Select, Sheet, TitleInput, toast, Toggle } from '@/ui';
import { billRows, shiftMonth, type BillRow } from './calc';
import { CatChips, CATS_OUT, Cash, useMoney } from './parts';

export function toggleBill({ bill, month, paid }: BillRow) {
  const id = `bill:${bill.id}:${month}`, old = getDoc('transactions', id); payBill(bill.id, month, !paid);
  // ao reabrir, guarda o lançamento: a pessoa pode ter corrigido o valor nele
  toast(paid ? `${bill.name} voltou para a pagar` : `${bill.name} paga e lançada`, { label: 'Desfazer', run: () => { payBill(bill.id, month, paid); if (old) create('transactions', old); } });
}
function when({ days, paid, day }: BillRow) {
  if (paid) return 'Paga'; if (!days) return 'Vence hoje'; if (days === 1) return 'Vence amanhã';
  return days < 0 ? `Venceu há ${plural(-days, 'dia', 'dias')}` : days < 8 ? `Vence em ${days} dias` : `Vence em ${fmt(day, "d 'de' MMM")}`;
}
export function BillItem({ row, onEdit, showMonth }: { row: BillRow; onEdit?: (b: Bill) => void; showMonth?: boolean }) {
  const m = useMoney(), { bill, paid, days } = row;
  const del = () => toast(`${bill.name} excluída`, { label: 'Desfazer', run: remove('bills', bill.id) });
  return <li className={cx('item', 'fin-bill', paid && 'is-done', !paid && days < 0 && 'is-late')}>
    <Check checked={paid} onChange={() => toggleBill(row)} label={paid ? `Marcar ${bill.name} como não paga` : `Marcar ${bill.name} como paga`} />
    <div className="item-main"><div className="item-title">{bill.name}{showMonth && ` de ${fmt(`${row.month}-01`, 'MMMM')}`}</div><div className="item-sub">{when(row)}</div></div>
    <span className="num fin-val">{m(bill.cents)}</span>
    {onEdit && <Menu label={`Opções de ${bill.name}`} items={[{ label: 'Editar', icon: Pencil, onClick: () => onEdit(bill) }, { label: bill.active ? 'Pausar' : 'Reativar', icon: bill.active ? Pause : Play, onClick: () => update('bills', bill.id, { active: !bill.active }) }, { label: 'Excluir', icon: Trash2, danger: true, onClick: del }]} />}
  </li>;
}

export function Contas({ bills, month, monthName, today }: { bills: Bill[]; month: string; monthName: string; today: string }) {
  const m = useMoney(); const [edit, setEdit] = useState<Bill | 'nova' | null>(null);
  const rows = useMemo(() => billRows(bills, month, today), [bills, month, today]);
  const late = useMemo(() => billRows(bills, shiftMonth(month, -1), today).filter((r) => !r.paid && r.days < 0), [bills, month, today]);
  const open = rows.filter((r) => !r.paid), paid = rows.filter((r) => r.paid), paused = bills.filter((b) => !b.active);
  const sum = (l: BillRow[]) => l.reduce((a, r) => a + r.bill.cents, 0); const total = sum(rows), due = sum(open);
  const sheet = edit && <BillSheet bill={edit === 'nova' ? undefined : edit} onClose={() => setEdit(null)} />;
  if (!bills.length) return <><Empty title="Nenhuma conta para vigiar" action={<Button onClick={() => setEdit('nova')}>Cadastrar conta</Button>}>Aluguel, luz, internet. Cadastre uma vez e veja todo mês o que falta pagar.</Empty>{sheet}</>;
  return <><div className="fin-cols">
    <div>
      {late.length > 0 && <Section title="Ficou do mês passado"><ul className="items">{late.map((r) => <BillItem key={r.bill.id} row={r} onEdit={setEdit} showMonth />)}</ul></Section>}
      <Section title="A pagar" action={<Button variant="soft" small icon={Plus} onClick={() => setEdit('nova')}>Nova conta</Button>}>
        {open.length ? <ul className="items">{open.map((r) => <BillItem key={r.bill.id} row={r} onEdit={setEdit} />)}</ul> : <p className="muted">{paid.length ? `Tudo pago em ${monthName}.` : `Nenhuma conta em ${monthName}.`}</p>}
      </Section>
    </div>
    <div>
      {total > 0 && <div className="fin-sum"><p>{due ? 'Falta pagar' : 'Contas quitadas'}</p><strong>{m(due || total)}</strong><Bar tone="folha" value={1 - due / total} label="Contas pagas" /><p className="small muted">{plural(paid.length, 'conta paga', 'contas pagas')} de {rows.length}, total de {m(total)}</p></div>}
      {paid.length > 0 && <Section title="Pagas"><ul className="items">{paid.map((r) => <BillItem key={r.bill.id} row={r} onEdit={setEdit} />)}</ul></Section>}
      {paused.length > 0 && <Section title="Pausadas"><ul className="items">{paused.map((b) => <li key={b.id} className="item"><button type="button" className="item-main item-title" onClick={() => setEdit(b)}>{b.name}</button><Button variant="soft" small onClick={() => update('bills', b.id, { active: true })}>Reativar</Button></li>)}</ul></Section>}
    </div>
  </div>{sheet}</>;
}

function BillSheet({ bill, onClose }: { bill?: Bill; onClose: () => void }) {
  const [f, set] = useState({ name: bill?.name ?? '', cents: bill?.cents ?? 0, dueDay: bill?.dueDay ?? 10, category: bill?.category ?? ('moradia' as Bill['category']), active: bill?.active ?? true }); const [error, setError] = useState('');
  const save = () => {
    const d = { ...f, name: f.name.trim() }; if (!d.name) return setError('Dê um nome para a conta.'); if (!d.cents) return setError('Digite o valor.');
    if (bill) update('bills', bill.id, d); else create('bills', { ...d, paidMonths: [] }); onClose();
  };
  return <Sheet open onClose={onClose} onSubmit={save} title={bill ? 'Editar conta' : 'Nova conta'} footer={<Button type="submit">Salvar conta</Button>}>
    <TitleInput value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} placeholder="Nome da conta" maxLength={80} />
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="grid2">
      <Field label="Valor" hint="Se variar, ajuste no lançamento depois de pagar."><Cash cents={f.cents} onChange={(cents) => set({ ...f, cents })} /></Field>
      <Field label="Vence todo dia"><Select value={f.dueDay} onChange={(e) => set({ ...f, dueDay: +e.target.value })}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select></Field>
    </div>
    <FieldGroup label="Categoria"><CatChips options={CATS_OUT} value={f.category} onChange={(category) => set({ ...f, category })} /></FieldGroup>
    {bill && <Toggle label="Conta ativa" hint="Pausada, ela some dos próximos meses." checked={f.active} onChange={(active) => set({ ...f, active })} />}
  </Sheet>;
}
