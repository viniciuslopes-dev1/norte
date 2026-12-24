import { useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, GripVertical, ListTodo, Pause, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { relDay, toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { update, useCollection } from '@/lib/store';
import type { Goal } from '@/lib/types';
import { openTask } from '@/app/overlay';
import { Button, Check, cx, Dot, Field, IconButton, Input, Menu, Page, Section, Sheet, Textarea, toast } from '@/ui';
import { Celebrate } from './Celebrate';
import { AreaField, DeadlineField, HabitsField, NumberField, Stepper, StepsField } from './fields';
import { amount, areaOf, constancy, deadlineText, hasNumber, newStep, paceDetail, paceOf, pct, progressOf, removeGoal, removeStep, reopen, setPaused, setSteps, stepTaskId, stepToTask, toggleStep, type Draft, type Step } from './model';
import { PaceTag } from './PaceTag';
import { Trail } from './Trail';
import { moved, useReorder } from './useReorder';
import { tidy } from './Wizard';

export function Detail({ goal: g }: { goal: Goal }) {
  const T = toDay(useNow()); const [editing, setEditing] = useState(false); const [party, setParty] = useState(false);
  const p = progressOf(g); const pace = paceOf(g, T); const done = g.status === 'concluida'; const total = done ? 1 : p.total;
  const finish = () => { update('goals', g.id, { status: 'concluida', doneAt: Date.now() }); navigator.vibrate?.([20, 60, 30]); setParty(true); };
  return <Page className="mt-detail">
    <div className="mt-bar"><IconButton icon={ArrowLeft} label="Voltar para as metas" onClick={() => go('metas')} />
      <Button variant="ghost" small icon={Pencil} className="end" onClick={() => setEditing(true)}>Editar</Button>
      <Menu items={[
        !done && { label: 'Concluir meta', icon: CheckCircle2, onClick: finish }, done && { label: 'Reabrir meta', icon: RotateCcw, onClick: () => reopen(g) },
        g.status === 'ativa' && { label: 'Pausar meta', icon: Pause, onClick: () => setPaused(g, true) }, g.status === 'pausada' && { label: 'Retomar meta', icon: Play, onClick: () => setPaused(g, false) },
        { label: 'Excluir meta', icon: Trash2, danger: true, onClick: () => removeGoal(g) }]} /></div>
    <div className="mt-cols">
      <div className="mt-side">
        <header className={cx('mt-lead', `tone-${g.tone}`, `is-${g.status}`)}><div className="mt-band">
          <div className="mt-band-text"><h1>{g.title}</h1><p className="mt-meta"><PaceTag pace={pace} /><span>{deadlineText(g, T)}</span></p></div>
          <strong className="mt-pct num">{pct(total)}<small>%</small></strong>
          <Trail big seed={g.id} steps={g.milestones} numeric={hasNumber(g)} progress={total} expected={done ? undefined : pace.expected} />
        </div></header>
        <p className="mt-say">{paceDetail(g, T)}</p>
        {p.steps != null && p.number != null && !done && <p className="muted small mt-split">Etapas {pct(p.steps)}% e número {pct(p.number)}%. Cada parte vale metade.</p>}
        {!done && p.total >= 1 && <Button variant="sun" block icon={CheckCircle2} onClick={finish}>Concluir meta</Button>}
        {pace.state === 'pausada' && <Button variant="soft" block icon={Play} onClick={() => setPaused(g, false)}>Retomar meta</Button>}
        {pace.expected != null && pace.expected > 0.04 && Math.abs(pace.expected - p.total) > 0.06 && <p className="muted small mt-split">A bandeira marca onde o prazo esperava você hoje.</p>}
        {g.why && <figure className="mt-why"><figcaption>Por que importa</figcaption><blockquote>{g.why}</blockquote></figure>}
      </div>
      <div className="mt-main">
        {hasNumber(g) && <Section title="Número"><div className="mt-number"><p><strong className="num">{amount(g.current ?? 0, g.unit)}</strong><span className="muted">de {amount(g.target!, g.unit)}</span></p><Stepper goal={g} /></div></Section>}
        <Steps goal={g} T={T} />
        <Habits goal={g} T={T} onLink={() => setEditing(true)} />
      </div>
    </div>
    {editing && <Edit goal={g} onClose={() => setEditing(false)} />}
    {party && <Celebrate goal={g} onClose={() => setParty(false)} />}
  </Page>;
}

function Steps({ goal: g, T }: { goal: Goal; T: string }) {
  const steps = g.milestones as Step[]; const [text, setText] = useState(''); const [open, setOpen] = useState<Step>(); const tasks = useCollection('tasks');
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]); const move = (a: number, b: number) => setSteps(g.id, (l) => moved(l, a, b)); const { ref, grip, row } = useReorder(steps.length, move);
  const add = () => { if (!text.trim()) return; setSteps(g.id, (l) => [...l, newStep(text.trim())]); setText(''); }; const next = steps.find((s) => !s.done)?.id;
  return <Section title="Etapas" action={steps.length > 0 && <span className="muted small num">{steps.filter((s) => s.done).length} de {steps.length}</span>}>
    {!steps.length && <p className="muted">Que passos levam até lá? O primeiro pode ser bem pequeno.</p>}
    <ul className={cx('mt-steps', `tone-${g.tone}`)} ref={ref}>{steps.map((s, i) => {
      const task = byId.get(stepTaskId(g.id, s.id));
      const sub = s.done ? s.doneOn && `Feita ${/^\d/.test(relDay(s.doneOn)) ? `em ${relDay(s.doneOn)}` : relDay(s.doneOn).toLowerCase()}` : s.due && (s.due < T ? `Atrasada, era para ${relDay(s.due).toLowerCase()}` : `Até ${relDay(s.due).toLowerCase()}`);
      return <li key={s.id} className={cx('mt-step', s.done && 'is-done', s.id === next && 'is-next')} {...row(i)}>
        <Check checked={s.done} tone={g.tone} label={`${s.done ? 'Reabrir' : 'Concluir'} etapa: ${s.text}`} onChange={() => toggleStep(g.id, s.id)} />
        <button type="button" className="mt-step-main" onClick={() => setOpen(s)} aria-label={`Editar etapa ${i + 1}: ${s.text}`}><span className="item-title">{i + 1}. {s.text}</span>{(sub || task) && <span className={cx('item-sub', !s.done && s.due && s.due < T && 'mt-late')}>{[sub, task && !s.done && (task.status === 'done' ? 'Tarefa concluída' : 'Está nas tarefas')].filter(Boolean).join(', ')}</span>}</button>
        <Menu label={`Opções da etapa ${s.text}`} items={[{ label: 'Editar etapa', icon: Pencil, onClick: () => setOpen(s) },
          !s.done && (task ? { label: 'Abrir tarefa', icon: ListTodo, onClick: () => openTask({ id: task.id }) } : { label: 'Transformar em tarefa', icon: ListTodo, onClick: () => stepToTask(g, s) }),
          i > 0 && { label: 'Mover para cima', icon: ArrowUp, onClick: () => move(i, i - 1) }, i < steps.length - 1 && { label: 'Mover para baixo', icon: ArrowDown, onClick: () => move(i, i + 1) },
          { label: 'Excluir etapa', icon: Trash2, danger: true, onClick: () => removeStep(g.id, s) }]} />
        <button type="button" className="mt-grip" aria-label={`Mover etapa ${i + 1}. Use as setas para cima e para baixo`} {...grip(i)}><GripVertical size={18} aria-hidden /></button>
      </li>; })}</ul>
    <form className="row mt-add" onSubmit={(e) => { e.preventDefault(); add(); }}><Input value={text} placeholder="Nova etapa" aria-label="Nova etapa" enterKeyHint="done" onChange={(e) => setText(e.target.value)} /><Button type="submit" variant="soft" icon={Plus} disabled={!text.trim()}>Incluir</Button></form>
    {open && <StepSheet goalId={g.id} step={open} onClose={() => setOpen(undefined)} />}
  </Section>;
}
function StepSheet({ goalId, step, onClose }: { goalId: string; step: Step; onClose: () => void }) {
  const [s, setS] = useState(step); const set = (p: Partial<Step>) => setS({ ...s, ...p });
  const save = () => { if (!s.text.trim()) return; setSteps(goalId, (l) => l.map((x) => (x.id === s.id ? { ...s, text: s.text.trim() } : x))); onClose(); };
  return <Sheet open title="Editar etapa" onClose={onClose} onSubmit={save} footer={<><Button variant="danger" onClick={() => { removeStep(goalId, step); onClose(); }}>Excluir</Button><Button type="submit" disabled={!s.text.trim()}>Salvar etapa</Button></>}>
    <Field label="Etapa"><Input value={s.text} onChange={(e) => set({ text: e.target.value })} /></Field>
    <Field label="Data prevista"><Input type="date" value={s.due ?? ''} onChange={(e) => set({ due: e.target.value || undefined })} /></Field>
    <Field label="Feita em" hint={s.done ? undefined : 'Preencha para marcar como feita.'}><Input type="date" value={s.doneOn ?? ''} onChange={(e) => set({ doneOn: e.target.value || undefined, done: !!e.target.value })} /></Field>
  </Sheet>;
}

function Habits({ goal: g, T, onLink }: { goal: Goal; T: string; onLink: () => void }) {
  const habits = useCollection('habits'); const logs = useCollection('habitLogs');
  const list = useMemo(() => habits.filter((h) => g.habitIds.includes(h.id)).map((h) => ({ h, c: constancy(h, logs, T) })), [habits, logs, g.habitIds, T]);
  return <Section title="Hábitos ligados" action={list.length > 0 && <span className="muted small">Últimos 30 dias</span>}>
    {!list.length && <div className="row wrap"><p className="muted grow">Ligue um hábito para ver aqui a sua constância.</p><Button variant="soft" small onClick={onLink}>Ligar hábito</Button></div>}
    <ul className="mt-habits">{list.map(({ h, c }) => <li key={h.id} className={`tone-${h.tone}`}>
      <div className="row"><Dot tone={h.tone} /><a href={`#habitos/${h.id}`} className="item-title">{h.name}</a><span className="end muted small num">{c.due ? `${c.done} de ${c.due} dias` : 'Sem registros'}</span></div>
      <div className="mt-strip" role="img" aria-label={`${c.done} de ${c.due} dias previstos cumpridos`}>{c.days.map((d) => <i key={d.day} className={`is-${d.state}`} title={relDay(d.day)} />)}</div>
    </li>)}</ul>
  </Section>;
}

function Edit({ goal: g, onClose }: { goal: Goal; onClose: () => void }) {
  const [d, setD] = useState<Draft>(() => ({ title: g.title, why: g.why, area: g.area, tone: g.tone, deadline: g.deadline, milestones: g.milestones, current: g.current, target: g.target, unit: g.unit, habitIds: g.habitIds }));
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p })); const ok = !!d.title.trim();
  const save = () => { if (!ok) return; update('goals', g.id, tidy(d)); toast('Meta salva'); onClose(); };
  return <Sheet open large title="Editar meta" onClose={onClose} onSubmit={save} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={!ok}>Salvar meta</Button></>}>
    <div className="mt-editgrid"><div className="stack">
      <Field label="Meta" error={ok ? undefined : 'Dê um nome para a meta.'}><Input value={d.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="Seu motivo"><Textarea value={d.why ?? ''} rows={2} onChange={(e) => set({ why: e.target.value })} /></Field>
      <AreaField d={d} set={set} /><DeadlineField d={d} set={set} /></div>
      <div className="stack"><StepsField steps={d.milestones} onChange={(milestones) => set({ milestones })} /><NumberField d={d} set={set} /><HabitsField d={d} set={set} /></div></div>
  </Sheet>;
}
