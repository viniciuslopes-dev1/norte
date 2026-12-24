import { getDaysInMonth } from 'date-fns';
import { useId, useMemo, useState } from 'react';
import { cap, today } from '@/lib/dates';
import { create, update, useCollection } from '@/lib/store';
import { TONES, type Person } from '@/lib/types';
import { Button, Field, FieldGroup, Input, Select, Sheet, Textarea, TitleInput, toast, TonePicker } from '@/ui';
import { cadenceLabel, firstName, joinIdeas, MONTHS, splitIdeas } from './people';

const RELATIONS = ['Família', 'Mãe', 'Pai', 'Irmão', 'Irmã', 'Amigo', 'Amiga', 'Trabalho', 'Vizinhança', 'Faculdade'];
const CADENCES = [7, 14, 30, 60, 90, 180, 365];

export function Editor({ person, onClose }: { person?: Person; onClose: (createdId?: string) => void }) {
  const people = useCollection('people'); const listId = useId(); const b = person?.birthday;
  const [f, setF] = useState(() => ({
    name: person?.name ?? '', tone: person?.tone ?? TONES[people.length % TONES.length].id, relation: person?.relation ?? '', phone: person?.phone ?? '', email: person?.email ?? '',
    d: b ? String(+b.slice(-2)) : '', m: b ? String(+b.slice(-5, -3)) : '', y: b && !b.startsWith('--') ? b.slice(0, 4) : '',
    cadence: person?.cadenceDays ?? 0, last: person?.lastContact ?? '', notes: person?.notes ?? '', gifts: splitIdeas(person?.giftIdeas).join('\n'),
  }));
  const [err, setErr] = useState<{ name?: string; bday?: string; email?: string }>({});
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }));
  const relations = useMemo(() => [...new Set([...people.map((p) => p.relation).filter((r): r is string => !!r), ...RELATIONS])], [people]);
  const maxDay = f.m ? getDaysInMonth(new Date(f.y.length === 4 ? +f.y : 2000, +f.m - 1)) : 31;

  const save = () => {
    const e: typeof err = {}; const T = today(); let birthday: string | undefined;
    if (!f.name.trim()) e.name = 'Escreva o nome.';
    if (f.d || f.m || f.y) {
      const md = `${f.m.padStart(2, '0')}-${f.d.padStart(2, '0')}`;
      if (!f.d || !f.m) e.bday = 'Escolha o dia e o mês.';
      else if (f.y && (!/^\d{4}$/.test(f.y) || +f.y < 1900)) e.bday = 'Use o ano com quatro números ou deixe em branco.';
      else if (+f.d > maxDay) e.bday = `${cap(MONTHS[+f.m - 1])}${f.y ? ` de ${f.y}` : ''} vai até o dia ${maxDay}.`;
      else if (f.y && `${f.y}-${md}` > T) e.bday = 'Esta data ainda não chegou.';
      else birthday = f.y ? `${f.y}-${md}` : `--${md}`;
    }
    if (f.email.trim() && !/^\S+@\S+$/.test(f.email.trim())) e.email = 'Confira o e-mail.';
    setErr(e);
    if (Object.keys(e).length) { requestAnimationFrame(() => document.querySelector('.pes-form [role=alert]')?.scrollIntoView({ block: 'center' })); return; }
    const data = { name: f.name.trim(), tone: f.tone, relation: f.relation.trim() || undefined, birthday, phone: f.phone.trim() || undefined, email: f.email.trim() || undefined, cadenceDays: f.cadence || undefined, lastContact: f.last || undefined, notes: f.notes.trim() || undefined, giftIdeas: joinIdeas(f.gifts.split('\n').map((x) => x.trim()).filter(Boolean)) };
    if (person) { update('people', person.id, data); toast('Alterações salvas'); onClose(); }
    else { const p = create('people', data); toast(`${firstName(p)} está em Pessoas`); onClose(p.id); }
  };

  return <Sheet open onClose={() => onClose()} title={person ? 'Editar pessoa' : 'Nova pessoa'} onSubmit={save} footer={<><Button variant="ghost" onClick={() => onClose()}>Cancelar</Button><Button type="submit">Salvar pessoa</Button></>}>
    <div className="stack pes-form">
      <div><TitleInput value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nome da pessoa" autoFocus={!person} aria-invalid={!!err.name} maxLength={120} />{err.name && <span className="field-error" role="alert">{err.name}</span>}</div>
      <Field label="Relação"><Input value={f.relation} onChange={(e) => set({ relation: e.target.value })} list={listId} placeholder="Família, amiga, trabalho" maxLength={40} /></Field><datalist id={listId}>{relations.map((r) => <option key={r} value={r} />)}</datalist>
      <FieldGroup label="Aniversário" hint={err.bday ? undefined : 'Sem o ano, o Norte lembra do dia e não mostra a idade.'}>
        <div className="pes-bfield">
          <Select aria-label="Dia" value={f.d} onChange={(e) => set({ d: e.target.value })}><option value="">Dia</option>{Array.from({ length: Math.max(maxDay, +f.d) }, (_, i) => <option key={i}>{i + 1}</option>)}</Select>
          <Select aria-label="Mês" value={f.m} onChange={(e) => set({ m: e.target.value })}><option value="">Mês</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{cap(m)}</option>)}</Select>
          <Input aria-label="Ano (opcional)" placeholder="Ano" inputMode="numeric" maxLength={4} value={f.y} onChange={(e) => set({ y: e.target.value.replace(/\D/g, '') })} />
        </div>{err.bday && <span className="field-error" role="alert">{err.bday}</span>}
      </FieldGroup>
      <div className="grid2">
        <Field label="Telefone"><Input type="tel" autoComplete="off" value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="(11) 90000-0000" maxLength={40} /></Field>
        <Field label="E-mail" error={err.email}><Input type="text" inputMode="email" autoCapitalize="none" autoComplete="off" value={f.email} onChange={(e) => set({ email: e.target.value })} maxLength={200} /></Field>
      </div>
      <div className="grid2">
        <Field label="Lembrar de dar um oi"><Select value={f.cadence} onChange={(e) => set({ cadence: +e.target.value })}><option value={0}>Não lembrar</option>{[...new Set([...CADENCES, f.cadence, person?.cadenceDays ?? 0])].filter(Boolean).sort((a, b) => a - b).map((n) => <option key={n} value={n}>{cadenceLabel(n)}</option>)}</Select></Field>
        <Field label="Última conversa"><Input type="date" max={today()} value={f.last} onChange={(e) => set({ last: e.target.value })} /></Field>
      </div>
      <Field label="Ideias de presente" hint="Uma por linha."><Textarea value={f.gifts} onChange={(e) => set({ gifts: e.target.value })} rows={3} /></Field>
      <Field label="Notas"><Textarea value={f.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} /></Field>
      <FieldGroup label="Cor"><TonePicker value={f.tone} onChange={(tone) => set({ tone })} /></FieldGroup>
    </div>
  </Sheet>;
}
