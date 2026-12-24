import { Check as CheckIcon, Pencil, Plus, RotateCcw, Square, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fmt, fmtMin, relDay, shiftDay, WEEKDAYS } from '@/lib/dates';
import { create, getAll, remove, update, useCollection } from '@/lib/store';
import type { Day, Med } from '@/lib/types';
import { Button, Check, cx, Empty, Field, FieldGroup, IconButton, Input, Menu, Sheet, toast, WeekdayPicker } from '@/ui';
import { adherence, dosesOn, groupLogs, isOver, minutes, toggleDose, type Dose } from './health';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const GRACE = 15;
export function useDoses(day: Day, today: Day) {
  const meds = useCollection('meds'); const logs = useCollection('medLogs');
  return useMemo(() => dosesOn(meds, groupLogs(logs), day, today), [meds, logs, day, today]);
}

export function DoseList({ doses, day, today, now }: { doses: Dose[]; day: Day; today: Day; now: string }) {
  const times = [...new Set(doses.map((d) => d.time))];
  return (
    <ul className="sau-doses">{times.map((time) => {
      const late = day === today ? minutes(now) - minutes(time) : 0; const list = doses.filter((d) => d.time === time);
      return (
        <li key={time}>
          <span className="sau-time num">{time}</span>
          <div className="items grow">{list.map((d) => (
            <div key={d.key} className={cx('item', d.taken && 'sau-taken')}>
              <div className="item-main"><div className="item-title">{d.med.name}</div>{d.med.dose && <div className="item-sub">{d.med.dose}</div>}</div>
              {d.taken ? <span className="small muted">Tomado</span> : d.early ? <span className="small muted">Antes do cadastro</span> : late > GRACE ? <span className="tag tone-coral">Atrasado {fmtMin(late)}</span> : late >= 0 && day === today ? <span className="tag tone-sol">Agora</span> : day < today ? <span className="small muted">Não marcado</span> : null}
              <Check checked={d.taken} label={`${d.med.name}, ${time}`} onChange={() => toggleDose(d, day)} />
            </div>))}
          </div>
        </li>);
    })}</ul>
  );
}

export function MedManager({ today, now, onEdit }: { today: Day; now: string; onEdit: (m: Med | 'new') => void }) {
  const meds = useCollection('meds'); const logs = useCollection('medLogs');
  const byMed = useMemo(() => groupLogs(logs), [logs]);
  const current = meds.filter((m) => !isOver(m, today)); const over = meds.filter((m) => isOver(m, today));
  if (!meds.length) return <Empty title="Nenhum remédio por aqui" action={<Button icon={Plus} onClick={() => onEdit('new')}>Cadastrar remédio</Button>}>Cadastre os horários e marque cada dose quando tomar.</Empty>;
  const stop = (m: Med) => { const { active, until } = m; update('meds', m.id, { active: false, until: until && until < today ? until : today }); toast(`${m.name} encerrado`, { label: 'Desfazer', run: () => update('meds', m.id, { active, until }) }); };
  const resume = (m: Med) => { const { active, until } = m; update('meds', m.id, { active: true, until: undefined }); toast(`${m.name} de volta à lista`, { label: 'Desfazer', run: () => update('meds', m.id, { active, until }) }); };
  const del = (m: Med) => { const a = remove('meds', m.id); const b = remove('medLogs', getAll('medLogs').filter((l) => l.medId === m.id).map((l) => l.id)); toast(`${m.name} excluído`, { label: 'Desfazer', run: () => { a(); b(); } }); };
  return <>
    {current.length ? <ul className="items">{current.map((m) => <MedRow key={m.id} med={m} week={adherence(m, byMed, today, now)} menu={<Menu label={`Opções de ${m.name}`} items={[{ label: 'Editar', icon: Pencil, onClick: () => onEdit(m) }, { label: 'Encerrar', icon: Square, onClick: () => stop(m) }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => del(m) }]} />} />)}</ul> : <p className="muted">Nenhum remédio em uso no momento.</p>}
    {over.length > 0 && <div className="sau-over"><h3>Encerrados</h3><ul className="items">{over.map((m) => (
      <li key={m.id} className="item"><div className="item-main"><div className="item-title">{m.name}</div><div className="item-sub">{[m.dose, m.until && `até ${fmt(m.until, "d 'de' MMM 'de' yyyy")}`].filter(Boolean).join(', ')}</div></div>
        <Menu label={`Opções de ${m.name}`} items={[{ label: 'Retomar', icon: RotateCcw, onClick: () => resume(m) }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => del(m) }]} /></li>))}</ul></div>}
  </>;
}

function MedRow({ med, week, menu }: { med: Med; week: ReturnType<typeof adherence>; menu: React.ReactNode }) {
  const days = med.days.length === 7 ? 'Todos os dias' : med.days.map((d) => WEEKDAYS[d]).join(', ');
  return (
    <li className="sau-med">
      <div className="item-main"><div className="item-title">{med.name}{med.dose && <span className="muted">, {med.dose}</span>}</div>
        <div className="item-sub num">{days}, às {new Intl.ListFormat('pt-BR').format(med.times)}</div>
        {med.until && <div className="item-sub">Até {relDay(med.until).toLowerCase()}</div>}
      </div>
      {menu}
      <div className="sau-week">
        <ol aria-label="Últimos 7 dias">{week.days.map((d) => {
          const text = !d.total ? 'sem dose' : `${d.taken} de ${d.total}`;
          return <li key={d.day} title={`${relDay(d.day)}: ${text}`} data-state={!d.total ? 'none' : d.taken === d.total ? 'full' : d.taken ? 'part' : 'miss'}><i aria-hidden>{d.total > 0 && d.taken === d.total ? <CheckIcon size={14} strokeWidth={3.5} /> : d.taken ? d.taken : null}</i><span aria-hidden>{WEEKDAYS[new Date(`${d.day}T12:00`).getDay()][0]}</span><span className="sr">{relDay(d.day)}: {text}</span></li>;
        })}</ol>
        <p><strong className="num">{week.total ? `${week.taken} de ${week.total}` : 'Ainda sem doses'}</strong>{week.total > 0 && <span className="small muted">doses em 7 dias</span>}</p>
      </div>
    </li>
  );
}

export function MedSheet({ med, today, onClose }: { med: Med | null; today: Day; onClose: () => void }) {
  const [name, setName] = useState(med?.name ?? ''); const [dose, setDose] = useState(med?.dose ?? '');
  const [times, setTimes] = useState(med?.times.length ? med.times : ['08:00']); const [days, setDays] = useState(med?.days ?? ALL);
  const [until, setUntil] = useState(med?.until ?? ''); const [error, setError] = useState('');
  const save = () => {
    const ts = [...new Set(times.filter(Boolean))].sort();
    const bad = !name.trim() ? 'Dê um nome ao remédio.' : !ts.length ? 'Escolha pelo menos um horário.' : !days.length ? 'Escolha pelo menos um dia.' : until && until < today ? 'A data final precisa ser de hoje em diante.' : '';
    if (bad) { setError(bad); return; }
    const data = { name: name.trim(), dose: dose.trim() || undefined, times: ts, days, until: until || undefined };
    if (med) update('meds', med.id, data); else create('meds', { ...data, active: true });
    onClose();
  };
  const next = () => { const t = (minutes(times.at(-1) || '08:00') + 720 / Math.max(1, times.length)) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:00`; };
  return (
    <Sheet open onClose={onClose} title={med ? 'Editar remédio' : 'Novo remédio'} onSubmit={save} footer={<Button type="submit">Salvar remédio</Button>}>
      <Field label="Nome"><Input autoFocus={!med} value={name} onChange={(e) => setName(e.target.value)} placeholder="Vitamina D" /></Field>
      <Field label="Dose" hint="Do jeito que está na sua receita ou na embalagem."><Input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="1 cápsula" /></Field>
      <FieldGroup label="Horários">
        <div className="sau-times">{times.map((t, i) => <div key={i} className="row"><Input type="time" aria-label={`Horário ${i + 1}`} value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />{times.length > 1 && <IconButton icon={X} label={`Tirar horário ${i + 1}`} onClick={() => setTimes(times.filter((_, j) => j !== i))} />}</div>)}</div>
        {times.length < 8 && <div><Button variant="soft" small icon={Plus} onClick={() => setTimes([...times, next()])}>Outro horário</Button></div>}
      </FieldGroup>
      <FieldGroup label="Dias"><WeekdayPicker value={days} onChange={setDays} /></FieldGroup>
      <FieldGroup label="Até quando" hint={until ? 'O último dia também conta.' : 'Sem data, continua até você encerrar.'}>
        <div className="row"><Input type="date" aria-label="Último dia" min={today} value={until} onChange={(e) => setUntil(e.target.value)} />{until && <IconButton icon={X} label="Tirar data final" onClick={() => setUntil('')} />}</div>
        <div className="row wrap">{[7, 10, 30].map((n) => <Button key={n} variant="ghost" small onClick={() => setUntil(shiftDay(today, n - 1))}>{n} dias</Button>)}</div>
      </FieldGroup>
      {error && <p className="field-error" role="alert">{error}</p>}
    </Sheet>
  );
}
