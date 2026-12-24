import { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toggleTask } from '@/lib/actions';
import { relDay, shiftDay, today } from '@/lib/dates';
import { create, getDoc, remove, update, useCollection, useDoc, useSettings } from '@/lib/store';
import type { Task } from '@/lib/types';
import { Button, Check, IconButton, Sheet, Textarea, cx, toast } from '@/ui';
import { appendLine, mondayOf, nextSteps, overdueTasks, weekLabel, type Week } from './calc';

export const SCORES = ['Difícil', 'Arrastada', 'Ok', 'Boa', 'Ótima'];
/** O sol sobe conforme a nota. */
export function ScoreSun({ score }: { score: number }) {
  return <svg className="rv-sun" viewBox="0 0 44 34" aria-hidden><svg x="0" y="0" width="44" height="27"><circle cx="22" cy={31 - (score - 1) * 5} r="9" /></svg><path d="M4 28.5h36" /></svg>;
}

type StepId = 'wins' | 'stuck' | 'late' | 'next' | 'score';
export function Ritual({ week, measured, onClose }: { week: string; measured: Week; onClose: () => void }) {
  const { hiddenModules: hidden } = useSettings(); const saved = useDoc('reviews', week); const before = useDoc('reviews', shiftDay(week, -7));
  const tasks = useCollection('tasks'), goals = useCollection('goals'); const late = useMemo(() => overdueTasks(tasks), [tasks]);
  const [d, setD] = useState({ wins: saved?.wins ?? '', stuck: saved?.stuck ?? '', next: saved?.next ?? '', score: saved?.score });
  const [i, setI] = useState(0); const [decided, setDecided] = useState<Decided>(); const box = useRef<HTMLDivElement>(null);
  const steps: StepId[] = hidden.includes('tarefas') ? ['wins', 'stuck', 'next', 'score'] : ['wins', 'stuck', 'late', 'next', 'score']; const step = steps[i], last = i === steps.length - 1;

  const draft = useRef(d); draft.current = d;
  const save = () => {
    const v = draft.current, old = getDoc('reviews', week);
    if (old ? old.wins === v.wins && old.stuck === v.stuck && old.next === v.next && old.score === v.score : !v.wins.trim() && !v.stuck.trim() && !v.next.trim() && !v.score) return;
    if (old) update('reviews', week, v); else create('reviews', { id: week, week, ...v });
  };
  // grava enquanto escreve, e uma última vez ao fechar
  useEffect(() => { const t = setTimeout(save, 500); return () => clearTimeout(t); }, [d]);
  useEffect(() => { addEventListener('pagehide', save); return () => { removeEventListener('pagehide', save); save(); }; }, []);
  useEffect(() => { box.current?.querySelector<HTMLElement>('textarea, h3')?.focus(); }, [i]);
  const move = (n: number) => { save(); setDecided(undefined); setI(n); };
  const finish = () => { save(); onClose(); if (getDoc('reviews', week)) toast('Revisão salva'); };

  const add = (k: 'wins' | 'next', ideas: string[]) => { const l = [...new Set(ideas)].filter((x) => !d[k].split('\n').includes(x)).slice(0, 6); return l.length > 0 && <div className="rv-ideas" role="group" aria-label="Sugestões para incluir">{l.map((x) => <button type="button" key={x} onClick={() => setD((v) => ({ ...v, [k]: appendLine(v[k], x) }))}>{x}</button>)}</div>; };
  const text = (k: 'wins' | 'stuck' | 'next', title: string, hint: string, placeholder: string) => <><h3 id="rv-q">{title}</h3><p className="muted">{hint}</p><Textarea aria-labelledby="rv-q" rows={5} value={d[k]} placeholder={placeholder} onChange={(e) => { const v = e.target.value; setD((o) => ({ ...o, [k]: v })); }} /></>;

  return <Sheet open onClose={finish} title={`Semana de ${weekLabel(week)}`} footer={<>{i > 0 && <Button variant="ghost" onClick={() => move(i - 1)}>Voltar</Button>}<Button onClick={() => (last ? finish() : move(i + 1))}>{last ? 'Concluir revisão' : 'Continuar'}</Button></>}>
    <ol className="rv-steps" aria-label={`Passo ${i + 1} de ${steps.length}`}>{steps.map((s, n) => <li key={s}><button type="button" className={cx(n <= i && 'is-on')} aria-current={n === i ? 'step' : undefined} aria-label={`Ir para o passo ${n + 1}`} onClick={() => move(n)}><i /></button></li>)}</ol>
    <div className="rv-step" ref={box} key={step}>
      {step === 'wins' && <>{text('wins', 'O que deu certo?', 'Vale coisa pequena.', 'Terminei a proposta, dormi melhor…')}
        {before?.next.trim() && <div className="rv-was"><strong>Seu foco para esta semana era</strong><p>{before.next.trim()}</p></div>}
        {add('wins', hidden.includes('tarefas') ? [] : measured.details.tarefas.flat())}</>}
      {step === 'stuck' && text('stuck', 'O que travou?', 'Só para enxergar. Escreva o fato e, se souber, o motivo.', 'Reuniões demais na quarta…')}
      {step === 'late' && <><h3 tabIndex={-1}>{late.length ? 'O que fazer com o que atrasou?' : 'Nada atrasado'}</h3><p className="muted">{late.length ? 'Decida agora, uma a uma. O que não importa mais pode sair.' : 'Todas as tarefas com prazo estão em dia. Pode seguir.'}</p>
        {late.length > 0 && <ul className="items rv-late">{late.map((t) => <LateTask key={t.id} t={t} onDone={setDecided} />)}</ul>}
        {/* o aviso global fica fora do <dialog> modal e não recebe toque; o desfazer mora aqui */}
        <div role="status">{decided && <p className="rv-undo"><span>{decided.text}</span><button type="button" onClick={() => { decided.undo(); setDecided(undefined); }}>Desfazer</button></p>}</div></>}
      {step === 'next' && <>{text('next', 'Qual é o foco da próxima semana?', 'Uma ou duas coisas bastam. Elas aparecem aqui na próxima revisão.', 'Entregar o projeto e treinar três vezes')}{add('next', hidden.includes('metas') ? [] : nextSteps(goals))}</>}
      {step === 'score' && <><h3 tabIndex={-1}>Que nota você dá para a semana?</h3><p className="muted">Pela sensação, não pelos números.</p>
        <div className="rv-scores" role="group" aria-label="Nota da semana">{SCORES.map((l, n) => <button type="button" key={l} aria-pressed={d.score === n + 1} onClick={() => setD((v) => ({ ...v, score: v.score === n + 1 ? undefined : n + 1 }))}><ScoreSun score={n + 1} /><b>{n + 1}</b><span>{l}</span></button>)}</div></>}
    </div>
  </Sheet>;
}

type Decided = { text: string; undo: () => void };
function LateTask({ t, onDone }: { t: Task; onDone: (d: Decided) => void }) {
  const plan = (due: string | undefined, text: string) => { const { due: d0, dueTime } = t; update('tasks', t.id, due ? { due } : { due, dueTime: undefined }); onDone({ text, undo: () => update('tasks', t.id, { due: d0, dueTime }) }); };
  return <li><div className="rv-late-top"><Check checked={false} label={`Concluir ${t.title}`} onChange={() => { toggleTask(t.id); onDone({ text: 'Tarefa concluída', undo: () => toggleTask(t.id) }); }} /><div><p className="item-title">{t.title}</p><p className="item-sub">Prazo: {relDay(t.due!).toLowerCase()}</p></div></div>
    <div className="rv-late-do" role="group" aria-label={`Decidir ${t.title}`}>
      <Button small variant="soft" onClick={() => plan(today(), 'Ficou para hoje')}>Hoje</Button>
      <Button small variant="soft" onClick={() => plan(shiftDay(mondayOf(today()), 7), 'Ficou para segunda da próxima semana')}>Próxima semana</Button>
      <Button small variant="soft" onClick={() => plan(undefined, 'Ficou sem data')}>Sem data</Button>
      <IconButton small icon={Trash2} label={`Excluir ${t.title}`} onClick={() => { const undo = remove('tasks', t.id); onDone({ text: 'Tarefa excluída', undo }); }} />
    </div></li>;
}
