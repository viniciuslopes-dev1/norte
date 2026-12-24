import { useState, type KeyboardEvent } from 'react';
import { GripVertical, Minus, Plus, X } from 'lucide-react';
import { fmt, shiftDay, today } from '@/lib/dates';
import { useCollection, update } from '@/lib/store';
import type { Goal } from '@/lib/types';
import { Button, Chip, cx, Dot, Field, FieldGroup, IconButton, Input, TonePicker } from '@/ui';
import { AREAS, areaOf, amount, bump, newStep, parseNum, plain, type Draft, type Step } from './model';
import { moved, useReorder } from './useReorder';

export interface DraftProps { d: Draft; set: (p: Partial<Draft>) => void }

export function AreaField({ d, set }: DraftProps) {
  // a cor acompanha a área até a pessoa escolher outra
  const pick = (a: Draft['area']) => set({ area: a, tone: d.tone === areaOf(d.area).tone ? areaOf(a).tone : d.tone });
  return <>
    <FieldGroup label="Área da vida"><div className="row wrap">{AREAS.map((a) => <Chip key={a.id} tone={a.tone} active={d.area === a.id} onClick={() => pick(a.id)}>{a.label}</Chip>)}</div></FieldGroup>
    <FieldGroup label="Cor"><TonePicker value={d.tone} onChange={(tone) => set({ tone })} /></FieldGroup>
  </>;
}
export function DeadlineField({ d, set }: DraftProps) {
  const T = today(); const opts: [string, string][] = [['1 mês', shiftDay(T, 30)], ['3 meses', shiftDay(T, 90)], ['6 meses', shiftDay(T, 180)], ['1 ano', shiftDay(T, 365)]];
  return <div className="stack">
    <FieldGroup label="Prazo"><div className="row wrap">{opts.map(([l, v]) => <Chip key={l} active={d.deadline === v} onClick={() => set({ deadline: v })}>{l}</Chip>)}<Chip active={!d.deadline} onClick={() => set({ deadline: undefined })}>Sem prazo</Chip></div></FieldGroup>
    <Field label="Data de chegada" hint={d.deadline ? fmt(d.deadline, "EEEE, d 'de' MMMM 'de' yyyy") : 'O prazo serve para mostrar o ritmo. Dá para mudar depois.'}><Input type="date" value={d.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || undefined })} /></Field>
  </div>;
}
export function StepsField({ steps, onChange }: { steps: Step[]; onChange: (s: Step[]) => void }) {
  const [text, setText] = useState(''); const { ref, grip, row } = useReorder(steps.length, (a, b) => onChange(moved(steps, a, b)));
  const add = () => { if (!text.trim()) return; onChange([...steps, newStep(text.trim())]); setText(''); };
  const onEnter = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  return <FieldGroup label="Etapas" hint={steps.length > 1 ? 'Arraste pela alça para mudar a ordem.' : 'Cada etapa vira um patamar da subida.'}>
    <ul className="mt-edit" ref={ref}>{steps.map((s, i) => <li key={s.id} {...row(i)}>
      <button type="button" className="mt-grip" aria-label={`Mover etapa ${i + 1}. Use as setas para cima e para baixo`} {...grip(i)}><GripVertical size={18} aria-hidden /></button>
      <input className="mt-edit-text" value={s.text} aria-label={`Etapa ${i + 1}`} onChange={(e) => onChange(steps.map((x) => (x.id === s.id ? { ...x, text: e.target.value } : x)))} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      <IconButton small icon={X} label={`Tirar a etapa ${s.text}`} onClick={() => onChange(steps.filter((x) => x.id !== s.id))} />
    </li>)}</ul>
    <div className="row"><Input value={text} placeholder={steps.length ? 'Próxima etapa' : 'Primeira etapa'} aria-label="Nova etapa" onChange={(e) => setText(e.target.value)} onKeyDown={onEnter} onBlur={add} /><Button variant="soft" icon={Plus} onClick={add}>Incluir</Button></div>
  </FieldGroup>;
}
/** Campo numérico em pt-BR que aceita vírgula. */
function NumInput({ value, onChange, ...p }: { value?: number; onChange: (n?: number) => void; placeholder?: string }) {
  const [txt, setTxt] = useState<string | null>(null);
  return <Input inputMode="decimal" {...p} value={txt ?? (value == null ? '' : plain(value))} onChange={(e) => { setTxt(e.target.value); onChange(parseNum(e.target.value)); }} onBlur={() => setTxt(null)} />;
}
const UNITS = ['km', 'livros', 'reais', 'horas', 'dias', 'kg'];
export function NumberField({ d, set }: DraftProps) {
  const [on, setOn] = useState(d.target != null);
  if (!on) return <div><Button variant="soft" small icon={Plus} onClick={() => { setOn(true); set({ current: d.current ?? 0 }); }}>Acompanhar por um número</Button><p className="field-hint mt-gap">Bom para quilômetros, livros ou dinheiro guardado.</p></div>;
  return <div className="stack">
    <div className="grid2"><Field label="Chegar em"><NumInput value={d.target} placeholder="12" onChange={(target) => set({ target })} /></Field><Field label="Já tenho"><NumInput value={d.current} placeholder="0" onChange={(current) => set({ current })} /></Field></div>
    <Field label="Unidade"><Input value={d.unit ?? ''} placeholder="livros" maxLength={16} onChange={(e) => set({ unit: e.target.value })} /></Field>
    <div className="row wrap">{UNITS.map((u) => <Chip key={u} active={d.unit === u} onClick={() => set({ unit: u })}>{u}</Chip>)}</div>
    <div className="row wrap"><p className="field-hint grow">{d.milestones.length ? 'Com etapas e número, cada um vale metade do progresso.' : 'O sol sobe conforme você atualiza o número.'}</p><Button variant="ghost" small onClick={() => { setOn(false); set({ target: undefined, current: undefined, unit: undefined }); }}>Tirar o número</Button></div>
  </div>;
}
export function HabitsField({ d, set }: DraftProps) {
  const all = useCollection('habits'); const habits = all.filter((h) => !h.archived || d.habitIds.includes(h.id)).sort((a, b) => a.order - b.order);
  if (!habits.length) return <FieldGroup label="Hábitos que ajudam"><p className="muted small">Você ainda não tem hábitos. Quando criar, ligue aqui para ver a constância junto da meta.</p></FieldGroup>;
  return <FieldGroup label="Hábitos que ajudam" hint="A constância dos últimos 30 dias aparece na meta.">
    <div className="row wrap">{habits.map((h) => { const on = d.habitIds.includes(h.id); return <Chip key={h.id} tone={h.tone} active={on} onClick={() => set({ habitIds: on ? d.habitIds.filter((x) => x !== h.id) : [...d.habitIds, h.id] })}><Dot tone={h.tone} />{h.name}</Chip>; })}</div>
  </FieldGroup>;
}
/** Atualização rápida do número, direto na meta. */
export function Stepper({ goal, className }: { goal: Goal; className?: string }) {
  const [txt, setTxt] = useState<string | null>(null); const cur = goal.current ?? 0; const by = bump(goal.target!);
  const save = (n: number) => update('goals', goal.id, { current: Math.max(0, Math.round(n * 100) / 100) });
  return <div className={cx('mt-stepper', className)} role="group" aria-label="Atualizar o número">
    <IconButton icon={Minus} label={`Tirar ${amount(by, goal.unit)}`} disabled={cur <= 0} onClick={() => save(cur - by)} />
    <input inputMode="decimal" aria-label={`Valor atual${goal.unit ? ` em ${goal.unit}` : ''}`} value={txt ?? plain(cur)} onFocus={(e) => { setTxt(plain(cur)); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }} onChange={(e) => setTxt(e.target.value)}
      onBlur={() => { const n = parseNum(txt ?? ''); if (n != null && n !== cur) save(n); setTxt(null); }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    <IconButton icon={Plus} label={`Somar ${amount(by, goal.unit)}`} onClick={() => save(cur + by)} />
  </div>;
}
