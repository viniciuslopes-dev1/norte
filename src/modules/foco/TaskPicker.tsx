import { useMemo, useState } from 'react';
import { Check as CheckIcon, Plus } from 'lucide-react';
import { newTask } from '@/lib/actions';
import { fold, relDay, today } from '@/lib/dates';
import { useCollection } from '@/lib/store';
import type { Task } from '@/lib/types';
import { cx, Input, Sheet } from '@/ui';

const rank = (t: Task, d: string) => (t.status === 'doing' ? 0 : t.due && t.due <= d ? 1 : 2) * 10 + t.priority;
export function TaskPicker({ current, onPick, onClose }: { current?: string; onPick: (id: string | undefined) => void; onClose: () => void }) {
  const tasks = useCollection('tasks'); const [q, setQ] = useState(''); const d = today(); const text = q.trim();
  const list = useMemo(() => tasks.filter((t) => t.status !== 'done' && fold(t.title).includes(fold(text))).sort((a, b) => rank(a, d) - rank(b, d) || a.order - b.order).slice(0, 40), [tasks, text, d]);
  const exact = list.find((t) => fold(t.title) === fold(text));
  const pick = (id?: string) => { onPick(id); onClose(); };
  const add = () => pick((exact ?? newTask({ title: text })).id);
  return <Sheet open title="No que você vai focar?" onClose={onClose} onSubmit={() => text && add()}>
    <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar ou criar tarefa" aria-label="Buscar ou criar tarefa" enterKeyHint="done" autoComplete="off" />
    <ul className="foco-pick">
      {text && !exact && <li><button type="submit" className="is-new"><Plus size={20} aria-hidden /><span className="grow">Criar “{text}”</span></button></li>}
      {!text && current && <li><button type="button" onClick={() => pick()}><span className="grow muted">Focar sem tarefa</span></button></li>}
      {list.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === current} className={cx(t.id === current && 'is-on')} onClick={() => pick(t.id)}>
        <span className="grow">{t.title}</span>{t.due && <small className={cx(t.due < d && 'is-late')}>{relDay(t.due)}</small>}{t.id === current && <CheckIcon size={20} aria-hidden />}
      </button></li>)}
    </ul>
    {!text && !list.length && <p className="muted small">Nenhuma tarefa aberta. Escreva acima para criar a primeira.</p>}
  </Sheet>;
}
