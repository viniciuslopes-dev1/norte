import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { fmt, money, plural } from '@/lib/dates';
import { create, remove, update } from '@/lib/store';
import type { Saving } from '@/lib/types';
import { Bar, Button, Chip, Empty, Field, FieldGroup, Input, Menu, Section, Segmented, Sheet, TitleInput, toast, TonePicker } from '@/ui';
import { savingPlan } from './calc';
import { Cash, useMoney } from './parts';

export function Cofrinhos({ savings, today }: { savings: Saving[]; today: string }) {
  const m = useMoney(); const [edit, setEdit] = useState<Saving | 'novo' | null>(null); const [move, setMove] = useState<{ s: Saving; dir: 1 | -1 } | null>(null);
  const sheets = <>{edit && <SavingSheet saving={edit === 'novo' ? undefined : edit} onClose={() => setEdit(null)} />}{move && <MoveSheet {...move} today={today} onClose={() => setMove(null)} />}</>;
  if (!savings.length) return <><Empty title="Guarde para algo com nome" action={<Button onClick={() => setEdit('novo')}>Criar cofrinho</Button>}>Viagem, reserva, presente. Diga quanto e até quando, e veja quanto separar por mês.</Empty>{sheets}</>;
  return <Section title={<>Guardado: <span className="num">{m(savings.reduce((a, s) => a + s.currentCents, 0))}</span></>} action={<Button variant="soft" small icon={Plus} onClick={() => setEdit('novo')}>Novo cofrinho</Button>}>
    <ul className="fin-savings">{savings.map((s) => { const p = savingPlan(s, today); const pct = Math.floor(Math.min(1, s.currentCents / s.targetCents) * 100); return <li key={s.id} className={`fin-saving tone-${s.tone}`}>
      <div className="row"><h3 className="grow">{s.name}</h3><Menu label={`Opções de ${s.name}`} items={[{ label: 'Editar', icon: Pencil, onClick: () => setEdit(s) }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => toast(`${s.name} excluído`, { label: 'Desfazer', run: remove('savings', s.id) }) }]} /></div>
      <p className="fin-saved"><strong>{m(s.currentCents)}</strong> de {m(s.targetCents)}</p>
      <div className="row"><div className="grow"><Bar value={s.currentCents / s.targetCents} tone={s.tone} label={s.name} /></div><span className="num small">{pct}%</span></div>
      <p className="small">{p.done ? 'Meta alcançada.' : p.late ? `O prazo passou e faltam ${m(p.left)}. Escolha uma nova data.` : p.perMonth ? `Guarde ${m(p.perMonth)} ${p.months > 1 ? `por mês até ${fmt(s.deadline!, "MMMM 'de' yyyy")}` : `até ${fmt(s.deadline!, "d 'de' MMMM")}`}.` : `Faltam ${m(p.left)}, sem prazo.`}</p>
      <div className="row"><Button small onClick={() => setMove({ s, dir: 1 })}>Guardar</Button>{s.currentCents > 0 && <Button small variant="ghost" onClick={() => setMove({ s, dir: -1 })}>Retirar</Button>}</div>
    </li>; })}</ul>{sheets}
  </Section>;
}
function MoveSheet({ s, dir: d0, today, onClose }: { s: Saving; dir: 1 | -1; today: string; onClose: () => void }) {
  const [dir, setDir] = useState(d0); const [cents, setCents] = useState(0); const [error, setError] = useState(''); const p = savingPlan(s, today);
  const quick = [...new Set(dir > 0 ? [p.perMonth, 5000, 10000, 20000] : [s.currentCents])].filter(Boolean);
  const save = () => {
    if (!cents) return setError('Digite o valor.'); if (dir < 0 && cents > s.currentCents) return setError(`Só há ${money(s.currentCents)} neste cofrinho.`);
    const by = (n: number) => update('savings', s.id, (x) => ({ currentCents: Math.max(0, x.currentCents + n) })); by(dir * cents);
    toast(`${money(cents)} ${dir > 0 ? 'guardados' : 'retirados'}`, { label: 'Desfazer', run: () => by(-dir * cents) }); onClose();
  };
  return <Sheet open onClose={onClose} onSubmit={save} title={s.name} footer={<Button type="submit">{dir > 0 ? 'Guardar' : 'Retirar'}</Button>}>
    <Cash big focus cents={cents} onChange={(c) => { setCents(c); setError(''); }} aria-label="Valor" />
    <div className="fin-kind"><Segmented label="Movimento" value={dir} onChange={(x) => { setDir(x); setError(''); }} options={[{ value: 1, label: 'Guardar' }, { value: -1, label: 'Retirar' }]} /></div>
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="fin-chips">{quick.map((c) => <Chip key={c} active={cents === c} onClick={() => { setCents(c); setError(''); }}>{dir < 0 ? `Tudo, ${money(c)}` : c === p.perMonth ? `Parte do mês, ${money(c)}` : money(c)}</Chip>)}</div>
    <p className="small muted">Mexer no cofrinho não muda o saldo do mês.</p>
  </Sheet>;
}
function SavingSheet({ saving, onClose }: { saving?: Saving; onClose: () => void }) {
  const [f, set] = useState({ name: saving?.name ?? '', targetCents: saving?.targetCents ?? 0, currentCents: saving?.currentCents ?? 0, tone: saving?.tone ?? ('ceu' as Saving['tone']), deadline: saving?.deadline ?? '' }); const [error, setError] = useState('');
  const save = () => {
    const d = { ...f, name: f.name.trim(), deadline: f.deadline || undefined }; if (!d.name) return setError('Dê um nome para o cofrinho.'); if (!d.targetCents) return setError('Diga quanto quer juntar.');
    if (saving) update('savings', saving.id, d); else create('savings', d); onClose();
  };
  const plan = f.targetCents && f.deadline ? savingPlan(f, fmt(new Date(), 'yyyy-MM-dd')) : null;
  return <Sheet open onClose={onClose} onSubmit={save} title={saving ? 'Editar cofrinho' : 'Novo cofrinho'} footer={<Button type="submit">Salvar cofrinho</Button>}>
    <TitleInput value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} placeholder="Para que é" maxLength={80} />
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="grid2"><Field label="Quanto juntar"><Cash cents={f.targetCents} onChange={(targetCents) => set({ ...f, targetCents })} /></Field><Field label="Já guardado"><Cash cents={f.currentCents} onChange={(currentCents) => set({ ...f, currentCents })} /></Field></div>
    <Field label="Até quando" hint={plan?.perMonth ? `${money(plan.perMonth)} por mês, durante ${plural(plan.months, 'mês', 'meses')}.` : 'Opcional. Com prazo, o Norte calcula quanto guardar por mês.'}><Input type="date" value={f.deadline} onChange={(e) => set({ ...f, deadline: e.target.value })} /></Field>
    <FieldGroup label="Cor"><TonePicker value={f.tone} onChange={(tone) => set({ ...f, tone })} /></FieldGroup>
  </Sheet>;
}
