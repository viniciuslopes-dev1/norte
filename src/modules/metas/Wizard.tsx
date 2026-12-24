import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { go } from '@/lib/router';
import { create, getAll } from '@/lib/store';
import { Button, cx, Field, IconButton, Input, Page, Textarea, toast } from '@/ui';
import { AreaField, DeadlineField, HabitsField, NumberField, StepsField } from './fields';
import { amount, areaOf, hasNumber, longDay, progressOf, type Draft } from './model';
import { fromTemplate, TEMPLATES } from './templates';
import { Trail } from './Trail';

/** Limpa o rascunho antes de gravar. */
export const tidy = (d: Draft): Draft => ({ ...d, title: d.title.trim(), why: d.why?.trim() || undefined, unit: hasNumber(d) ? d.unit?.trim() || undefined : undefined, target: hasNumber(d) ? d.target : undefined, current: hasNumber(d) ? d.current ?? 0 : undefined, milestones: d.milestones.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text) });
const ASK = ['O que você quer alcançar?', 'Por que isso importa?', 'Quando quer chegar lá?', 'Como é o caminho?', 'O que ajuda no dia a dia?'];

export function Wizard({ template }: { template: string }) {
  const [d, setD] = useState<Draft>(() => fromTemplate(template, getAll('habits'))); const [step, setStep] = useState(0); const [picked, setPicked] = useState(template);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p })); const last = step === ASK.length - 1; const named = !!d.title.trim();
  const save = () => { const g = create('goals', { ...tidy(d), status: 'ativa' }); toast('Meta criada'); go(`metas/${g.id}`, true); };
  const next = () => { if (!named) return; if (last) save(); else { setStep(step + 1); scrollTo(0, 0); } };
  const facts = [areaOf(d.area).label, d.deadline ? `Até ${longDay(d.deadline)}` : 'Sem prazo', hasNumber(d) && amount(d.target!, d.unit)].filter(Boolean);
  return <Page className="mt-wizard">
    <aside className={cx('mt-preview', `tone-${d.tone}`)}>
      <div className="mt-band-text"><p className="mt-preview-title">{d.title.trim() || 'Sua próxima meta'}</p><ul className="mt-facts">{facts.map((f) => <li key={String(f)}>{f}</li>)}</ul></div>
      <Trail big seed="nova" steps={d.milestones} numeric={hasNumber(d)} progress={progressOf(d).total} />
    </aside>
    <form className="mt-form" onSubmit={(e) => { e.preventDefault(); next(); }}>
      <div className="mt-form-top"><IconButton icon={ArrowLeft} label={step ? 'Voltar um passo' : 'Voltar para as metas'} onClick={() => (step ? setStep(step - 1) : go('metas'))} />
        <ol className="mt-dots" aria-label={`Passo ${step + 1} de ${ASK.length}`}>{ASK.map((a, i) => <li key={a} className={cx(i <= step && 'is-on')} />)}</ol><span className="muted small num">{step + 1} de {ASK.length}</span></div>
      <h1 key={step}>{ASK[step]}</h1>
      <div className="stack mt-form-body" key={`b${step}`}>
        {step === 0 && <><Input autoFocus value={d.title} maxLength={120} placeholder="Ex.: aprender a tocar violão" aria-label="Nome da meta" onChange={(e) => set({ title: e.target.value })} />
          <div><p className="mt-label">Ou comece por um modelo</p><Templates active={picked} onPick={(id) => { setPicked(id); setD(fromTemplate(id, getAll('habits'))); }} /></div></>}
        {step === 1 && <><Field label="Seu motivo" hint="Vai ajudar nos dias sem vontade. Se preferir, deixe em branco."><Textarea value={d.why ?? ''} rows={3} onChange={(e) => set({ why: e.target.value })} /></Field><AreaField d={d} set={set} /></>}
        {step === 2 && <DeadlineField d={d} set={set} />}
        {step === 3 && <><StepsField steps={d.milestones} onChange={(milestones) => set({ milestones })} /><NumberField d={d} set={set} /></>}
        {step === 4 && <HabitsField d={d} set={set} />}
      </div>
      <div className="mt-form-foot">{step > 0 && !last && <Button variant="ghost" disabled={!named} onClick={save}>Criar agora</Button>}<Button type="submit" disabled={!named}>{last ? 'Criar meta' : 'Continuar'}</Button></div>
    </form>
  </Page>;
}
export function Templates({ active, onPick }: { active?: string; onPick: (id: string) => void }) {
  return <ul className="mt-templates">{TEMPLATES.map((t) => <li key={t.id}><button type="button" className={`tone-${areaOf(t.area).tone}`} aria-pressed={active === t.id} onClick={() => onPick(t.id)}>
    <span><strong>{t.title}</strong><small>{t.hint}</small></span><Trail seed={t.id} steps={fromTemplate(t.id, []).milestones} numeric={!!t.target} progress={0} height={60} /></button></li>)}</ul>;
}
