import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { fold, parse, shiftDay, today } from '@/lib/dates';
import { describeRecurrence } from '@/lib/recurrence';
import { useCollection } from '@/lib/store';
import type { Day, Recurrence, Tone } from '@/lib/types';
import { Button, Chip, Field, FieldGroup, Input, Select, TonePicker, WeekdayPicker } from '@/ui';
import { newProject, nextMonday } from './model';
import { freshTone } from './Projects';

export function DueField({ due, time, onChange }: { due?: Day; time?: string; onChange: (p: { due?: Day; dueTime?: string }) => void }) {
  const quick = [{ label: 'Hoje', day: today() }, { label: 'Amanhã', day: shiftDay(today(), 1) }, { label: 'Próxima segunda', day: nextMonday() }];
  return <FieldGroup label="Prazo">
    <div className="row wrap">{quick.map((q) => <Chip key={q.label} active={due === q.day} onClick={() => onChange({ due: q.day, dueTime: time })}>{q.label}</Chip>)}{due && <Chip onClick={() => onChange({ due: undefined, dueTime: undefined })}>Tirar prazo<X size={14} aria-hidden /></Chip>}</div>
    <div className="tarefas-pair">
      <Input type="date" aria-label="Dia" value={due ?? ''} onChange={(e) => onChange({ due: e.target.value || undefined, dueTime: e.target.value ? time : undefined })} />
      <Input type="time" aria-label="Hora" value={time ?? ''} onChange={(e) => onChange({ due: due ?? today(), dueTime: e.target.value || undefined })} />
    </div>
  </FieldGroup>;
}

export function ProjectField({ value, onChange }: { value?: string; onChange: (id?: string) => void }) {
  const all = useCollection('projects'); const [creating, setCreating] = useState(false); const [name, setName] = useState(''); const [tone, setTone] = useState<Tone>('anil');
  const list = useMemo(() => all.filter((p) => !p.archived || p.id === value).sort((a, b) => a.order - b.order), [all, value]);
  const make = () => { if (!name.trim()) return; onChange(newProject(name.trim(), tone).id); setCreating(false); setName(''); };
  if (creating) return <FieldGroup label="Novo projeto">
    <Input autoFocus value={name} placeholder="Nome do projeto" aria-label="Nome do projeto" maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); make(); } }} />
    <TonePicker value={tone} onChange={setTone} />
    <div className="row"><Button small variant="soft" disabled={!name.trim()} onClick={make}>Criar projeto</Button><Button small variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button></div>
  </FieldGroup>;
  return <Field label="Projeto"><Select value={value && list.some((p) => p.id === value) ? value : ''} onChange={(e) => { if (e.target.value === '+') { setTone(freshTone()); setCreating(true); } else onChange(e.target.value || undefined); }}>
    <option value="">Sem projeto</option>{list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="+">Criar projeto…</option>
  </Select></Field>;
}

const clean = (s: string) => s.trim().replace(/^#+/, '').trim();
export function TagsField({ value, onChange }: { value: string[]; onChange: (t: string[]) => void }) {
  const tasks = useCollection('tasks'); const [text, setText] = useState('');
  const known = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [tasks]);
  const has = (t: string) => value.some((x) => fold(x) === fold(t));
  const add = (raw: string) => {
    const next = [...value];
    // reaproveita a grafia que já existe: "Cliente" vira "cliente"
    for (const c of raw.split(',').map(clean)) if (c && !next.some((x) => fold(x) === fold(c))) next.push(known.find((k) => fold(k) === fold(c)) ?? c);
    if (next.length > value.length) onChange(next); setText('');
  };
  const hints = known.filter((k) => !has(k) && fold(k).includes(fold(clean(text)))).slice(0, 6);
  return <FieldGroup label="Etiquetas">
    {value.length > 0 && <div className="row wrap">{value.map((t) => <Chip key={t} active aria-label={`Tirar etiqueta ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}>{t}<X size={14} aria-hidden /></Chip>)}</div>}
    <Input value={text} placeholder="Escreva e tecle Enter" aria-label="Nova etiqueta" onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))} onBlur={() => add(text)}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(text); } if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1)); }} />
    {/* mousedown evita que o blur do campo crie a etiqueta pela metade antes do clique */}
    {hints.length > 0 && <div className="row wrap">{hints.map((t) => <Chip key={t} onMouseDown={(e) => e.preventDefault()} onClick={() => add(t)}><Plus size={14} aria-hidden />{t}</Chip>)}</div>}
  </FieldGroup>;
}

const UNIT = { daily: ['dia', 'dias'], weekly: ['semana', 'semanas'], monthly: ['mês', 'meses'], yearly: ['ano', 'anos'] };
export function RepeatField({ value: r, due, onChange }: { value?: Recurrence; due?: Day; onChange: (r?: Recurrence) => void }) {
  return <FieldGroup label="Repetição" hint={r && `${describeRecurrence(r)}. A próxima aparece quando você concluir.`}>
    <Select aria-label="Repetição" value={r?.freq ?? ''} onChange={(e) => { const freq = e.target.value as Recurrence['freq'] | ''; onChange(freq ? { freq, interval: 1, until: r?.until, ...(freq === 'weekly' && { byDay: [parse(due ?? today()).getDay()] }) } : undefined); }}>
      <option value="">Não repete</option><option value="daily">Por dia</option><option value="weekly">Por semana</option><option value="monthly">Por mês</option><option value="yearly">Por ano</option>
    </Select>
    {r && <>
      {r.freq === 'weekly' && <WeekdayPicker value={r.byDay ?? []} onChange={(d) => d.length && onChange({ ...r, byDay: d })} />}
      <div className="tarefas-pair">
        <Field label={`A cada (${UNIT[r.freq][r.interval === 1 ? 0 : 1]})`}><Input type="number" inputMode="numeric" min={1} max={99} value={r.interval || ''} onChange={(e) => onChange({ ...r, interval: Math.min(99, Math.max(0, Math.floor(+e.target.value))) })} onBlur={() => r.interval < 1 && onChange({ ...r, interval: 1 })} /></Field>
        <Field label="Até (opcional)"><Input type="date" min={due} value={r.until ?? ''} onChange={(e) => onChange({ ...r, until: e.target.value || undefined })} /></Field>
      </div>
    </>}
  </FieldGroup>;
}

const PRESETS = [15, 30, 60, 120];
export function EstimateField({ value, onChange }: { value?: number; onChange: (m?: number) => void }) {
  return <FieldGroup label="Estimativa"><div className="tarefas-estimate">
    {PRESETS.map((m) => <Chip key={m} active={value === m} onClick={() => onChange(value === m ? undefined : m)}>{m < 60 ? `${m} min` : `${m / 60}h`}</Chip>)}
    <label><Input type="number" inputMode="numeric" min={1} max={999} aria-label="Estimativa em minutos" value={value ?? ''} onChange={(e) => onChange(Math.min(999, Math.floor(+e.target.value)) || undefined)} />min</label>
  </div></FieldGroup>;
}
