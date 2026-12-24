import { Footprints, Moon, NotebookPen, Scale, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { diffDays, fmtMin, plural } from '@/lib/dates';
import { useSettings } from '@/lib/store';
import type { Day, HealthDay, Tone } from '@/lib/types';
import { Bar, Button, Field, Input, Segmented, Sheet, Textarea, toast } from '@/ui';
import { dec, horas, num, quilos, saveDay, saveWithUndo, sleepBetween } from './health';

type Kind = 'sleep' | 'move' | 'weight' | 'notes';
export function Body({ day, doc, health }: { day: Day; doc?: HealthDay; health: HealthDay[] }) {
  const { sleepGoalH } = useSettings(); const [open, setOpen] = useState<Kind | null>(null);
  const { sleepH, moveMin, weightKg, notes } = doc ?? {};
  const prev = health.reduce<HealthDay | undefined>((a, h) => (h.weightKg != null && h.day < day && (!a || h.day > a.day) ? h : a), undefined);
  const addMove = (n: number) => { const undo = saveWithUndo(day, { moveMin: Math.min(1440, (moveMin ?? 0) + n) }); toast(`${n} min de movimento somados`, { label: 'Desfazer', run: undo }); };
  return (
    <div className="sau-body">
      <Line icon={Moon} tone="uva" name="Sono" value={sleepH != null ? horas(sleepH) : null} empty="Como foi a noite?" note={sleepH != null ? `Meta de ${horas(sleepGoalH)}` : undefined}
        action={<Button variant="soft" small onClick={() => setOpen('sleep')}>{sleepH != null ? 'Editar' : 'Registrar sono'}</Button>}>
        {sleepH != null && <Bar tone="uva" value={sleepH / sleepGoalH} label="Sono em relação à meta" />}
      </Line>
      <Line icon={Footprints} tone="folha" name="Movimento" value={moveMin != null ? fmtMin(moveMin) : null} empty="Caminhada, treino, dança"
        action={<><Button variant="soft" small aria-label="Somar 15 minutos de movimento" onClick={() => addMove(15)}>+15</Button><Button variant="soft" small aria-label="Somar 30 minutos de movimento" onClick={() => addMove(30)}>+30</Button><Button variant="ghost" small onClick={() => setOpen('move')}>{moveMin != null ? 'Editar' : 'Outro'}</Button></>} />
      <Line icon={Scale} tone="anil" name="Peso" value={weightKg != null ? quilos(weightKg) : null} empty="Só se fizer sentido para você"
        note={prev ? `${quilos(prev.weightKg!)} há ${plural(diffDays(day, prev.day), 'dia', 'dias')}` : undefined}
        action={<Button variant="soft" small onClick={() => setOpen('weight')}>{weightKg != null ? 'Editar' : 'Registrar peso'}</Button>} />
      <Line icon={NotebookPen} tone="pedra" name="Anotação" value={null} empty={notes || 'Sintomas, treino, o que quiser lembrar'} filled={!!notes}
        action={<Button variant="soft" small onClick={() => setOpen('notes')}>{notes ? 'Editar' : 'Escrever'}</Button>} />
      {open === 'sleep' && <SleepSheet day={day} value={sleepH} onClose={() => setOpen(null)} />}
      {open === 'move' && <NumberSheet day={day} field="moveMin" value={moveMin} title="Movimento" label="Minutos no dia" min={0} max={1440} integer onClose={() => setOpen(null)} />}
      {open === 'weight' && <NumberSheet day={day} field="weightKg" value={weightKg} suggestion={prev?.weightKg} title="Peso" label="Peso em kg" min={1} max={500} onClose={() => setOpen(null)} />}
      {open === 'notes' && <NotesSheet day={day} value={notes} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Line({ icon: I, tone, name, value, empty, note, filled, action, children }: { icon: LucideIcon; tone: Tone; name: string; value: string | null; empty: string; note?: string; filled?: boolean; action: ReactNode; children?: ReactNode }) {
  return (
    <div className={`sau-line tone-${tone}`}>
      <h3><I size={18} aria-hidden />{name}</h3>
      <div className="sau-line-val">{value != null ? <strong>{value}</strong> : <span className={filled ? 'sau-note' : 'muted'}>{empty}</span>}{note && <span className="small muted">{note}</span>}</div>
      <div className="sau-line-act">{action}</div>
      {children}
    </div>
  );
}

function clear(day: Day, field: 'sleepH' | 'moveMin' | 'weightKg' | 'notes', onClose: () => void) {
  const undo = saveWithUndo(day, { [field]: undefined }); toast('Registro apagado', { label: 'Desfazer', run: undo }); onClose();
}

function SleepSheet({ day, value, onClose }: { day: Day; value?: number; onClose: () => void }) {
  const [mode, setMode] = useState<'hora' | 'total'>(value != null ? 'total' : 'hora');
  const [bed, setBed] = useState('23:00'); const [wake, setWake] = useState('07:00');
  const [h, setH] = useState(value != null ? String(Math.floor(Math.round(value * 60) / 60)) : ''); const [m, setM] = useState(value != null ? String(Math.round(value * 60) % 60) : '');
  const [error, setError] = useState('');
  const between = bed && wake ? sleepBetween(bed, wake) : 0;
  const save = () => {
    const mins = num(m || '0'); const v = mode === 'hora' ? between : num(h || '0') + mins / 60;
    if (!(v > 0 && v <= 24 && mins >= 0 && mins < 60)) { setError(mode === 'hora' ? 'Informe dois horários diferentes.' : 'Informe um tempo de até 24 horas.'); return; }
    saveDay(day, { sleepH: Math.round(v * 60) / 60 }); onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Sono" onSubmit={save} footer={<>{value != null && <Button variant="ghost" onClick={() => clear(day, 'sleepH', onClose)}>Apagar</Button>}<Button type="submit">Salvar sono</Button></>}>
      <Segmented label="Como registrar" value={mode} onChange={(v) => { setMode(v); setError(''); }} options={[{ value: 'hora', label: 'Pelos horários' }, { value: 'total', label: 'Tempo total' }]} />
      {mode === 'hora' ? <>
        <div className="grid2"><Field label="Deitei às"><Input type="time" value={bed} onChange={(e) => setBed(e.target.value)} /></Field><Field label="Acordei às"><Input type="time" value={wake} onChange={(e) => setWake(e.target.value)} /></Field></div>
        <p className="sau-sleep-sum tone-uva" aria-live="polite"><strong>{between ? horas(between) : '0 min'}</strong> de sono</p>
      </> : <div className="grid2"><Field label="Horas"><Input inputMode="numeric" value={h} onChange={(e) => setH(e.target.value)} placeholder="7" /></Field><Field label="Minutos"><Input inputMode="numeric" value={m} onChange={(e) => setM(e.target.value)} placeholder="30" /></Field></div>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <p className="field-hint">Conta para o dia em que você acordou.</p>
    </Sheet>
  );
}

function NumberSheet({ day, field, value, suggestion, title, label, min, max, integer, onClose }: { day: Day; field: 'moveMin' | 'weightKg'; value?: number; suggestion?: number; title: string; label: string; min: number; max: number; integer?: boolean; onClose: () => void }) {
  const [text, setText] = useState(value != null ? dec(value, 2) : ''); const [error, setError] = useState('');
  const save = () => {
    const v = num(text); if (!(v >= min && v <= max)) { setError(`Digite um número entre ${min} e ${max}.`); return; }
    saveDay(day, { [field]: integer ? Math.round(v) : Math.round(v * 100) / 100 }); onClose();
  };
  return (
    <Sheet open onClose={onClose} title={title} onSubmit={save} footer={<>{value != null && <Button variant="ghost" onClick={() => clear(day, field, onClose)}>Apagar</Button>}<Button type="submit">Salvar</Button></>}>
      <Field label={label} error={error}><Input autoFocus inputMode={integer ? 'numeric' : 'decimal'} value={text} onChange={(e) => setText(e.target.value)} placeholder={suggestion != null ? dec(suggestion) : integer ? '40' : '70,5'} /></Field>
    </Sheet>
  );
}

function NotesSheet({ day, value, onClose }: { day: Day; value?: string; onClose: () => void }) {
  const [text, setText] = useState(value ?? '');
  return (
    <Sheet open onClose={onClose} title="Anotação do dia" onSubmit={() => { saveDay(day, { notes: text.trim() || undefined }); onClose(); }} footer={<>{value && <Button variant="ghost" onClick={() => clear(day, 'notes', onClose)}>Apagar</Button>}<Button type="submit">Salvar anotação</Button></>}>
      <Field label="O que você quer lembrar"><Textarea autoFocus rows={5} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    </Sheet>
  );
}
