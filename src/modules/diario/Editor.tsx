import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ChevronLeft, ChevronRight, RefreshCw, Sun, Trash2, X } from 'lucide-react';
import { cap, diffDays, fmt, fold, shiftDay } from '@/lib/dates';
import { useCollection, volatileStorage } from '@/lib/store';
import type { Day } from '@/lib/types';
import { Button, cx, IconButton, toast } from '@/ui';
import { useDraft } from './draft';
import { MOOD_LABEL, MoodFace, MOODS } from './Mood';
import { promptFor } from './prompts';

const ago = (day: Day, today: Day) => { const n = diffDays(today, day); return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : `Há ${n} dias`; };

export function Editor({ day, today, onDay }: { day: Day; today: Day; onDay: (d: Day) => void }) {
  const { entry, value, saving, edit, discard } = useDraft(day); const text = useRef<HTMLTextAreaElement>(null);
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  const status = volatileStorage ? 'Este navegador não está guardando os dados. O texto vale só até fechar.' : saving ? 'Salvando' : entry ? `Salvo às ${fmt(new Date(entry.updatedAt), entry.updatedAt > Date.now() - 864e5 ? 'HH:mm' : "HH:mm 'de' d/MM/yyyy")}` : 'O que você escrever é salvo sozinho';
  const use = (q: string) => {
    // síncrono: o teclado do iPhone só abre se o foco vier dentro do toque
    flushSync(() => edit({ text: `${value.text.trim() ? `${value.text.trimEnd()}\n\n` : ''}${q}\n` }));
    const el = text.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length);
  };
  return <article className="dia-editor">
    <div className={cx('dia-sky', value.mood && `dia-m${value.mood}`)}>
      <div className="dia-nav">
        <IconButton icon={ChevronLeft} label="Dia anterior" onClick={() => onDay(shiftDay(day, -1))} />
        <div><p>{ago(day, today)}</p><h2>{cap(fmt(day, sameYear ? "EEEE, d 'de' MMMM" : "d 'de' MMMM 'de' yyyy").replace('-feira', ''))}</h2></div>
        <IconButton icon={ChevronRight} label="Dia seguinte" disabled={day >= today} onClick={() => onDay(shiftDay(day, 1))} />
      </div>
      <div className="dia-moods" role="group" aria-label={day === today ? 'Como está o seu dia?' : 'Como foi o seu dia?'}>
        {MOODS.map((m) => <button type="button" key={m} aria-pressed={value.mood === m} onClick={() => edit({ mood: value.mood === m ? undefined : m }, true)}><span><MoodFace mood={m} /></span>{MOOD_LABEL[m]}</button>)}
      </div>
    </div>
    {(day === today || !value.text.trim()) && <Prompt day={day} text={value.text} onUse={use} />}
    <div className="dia-text" data-v={value.text}>
      <textarea ref={text} aria-label="Texto do dia" placeholder={day === today ? 'Escreva sobre o seu dia' : 'Escreva o que lembra deste dia'} value={value.text} onChange={(e) => edit({ text: e.target.value })} />
    </div>
    <div className={cx('dia-status', volatileStorage && 'is-warn')}><p>{status}</p>{entry && <IconButton small icon={Trash2} label="Excluir este dia" onClick={() => toast('Registro excluído', { label: 'Desfazer', run: discard() })} />}</div>
    <div className="dia-extra">
      <label className="dia-high"><Sun size={22} aria-hidden /><span className="sr">Destaque do dia</span><input value={value.highlight ?? ''} placeholder="Destaque do dia" maxLength={200} onChange={(e) => edit({ highlight: e.target.value || undefined })} /></label>
      <Gratitude value={value.gratitude} onChange={(gratitude) => edit({ gratitude })} />
      <Tags value={value.tags} onChange={(tags) => edit({ tags }, true)} />
    </div>
  </article>;
}

/* A troca e o "pular" valem só para o dia; ficam na sessão para não voltar a cada visita. */
const PKEY = 'norte:diario:pergunta:';
function Prompt({ day, text, onUse }: { day: Day; text: string; onUse: (q: string) => void }) {
  const [s, setS] = useState<{ skip: number; off: boolean }>(() => { try { return JSON.parse(sessionStorage.getItem(PKEY + day) ?? ''); } catch { return { skip: 0, off: false }; } });
  const set = (n: typeof s) => { setS(n); try { sessionStorage.setItem(PKEY + day, JSON.stringify(n)); } catch { /* sem sessão */ } };
  const q = promptFor(day, s.skip);
  if (s.off || text.includes(q)) return null;
  return <div className="dia-prompt"><p>{q}</p><div className="row"><Button small variant="soft" onClick={() => onUse(q)}>Responder</Button><Button small variant="ghost" onClick={() => set({ ...s, off: true })}>Pular</Button><IconButton small icon={RefreshCw} label="Trocar pergunta" onClick={() => set({ ...s, skip: s.skip + 1 })} /></div></div>;
}

function Gratitude({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const lines = Math.max(3, value.length);
  const set = (i: number, v: string) => { const n = Array.from({ length: lines }, (_, k) => value[k] ?? ''); n[i] = v; while (n.length && !n[n.length - 1]) n.pop(); onChange(n); };
  // linhas puladas só se juntam quando a pessoa sai do bloco, para não mexer no campo em uso
  const tidy = () => { if (value.some((g) => !g.trim())) onChange(value.filter((g) => g.trim())); };
  return <fieldset className="dia-grat" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) tidy(); }}>
    <legend>Três coisas boas</legend>
    {Array.from({ length: lines }, (_, i) => <label key={i}><b className="num" aria-hidden>{i + 1}</b><input aria-label={`Gratidão ${i + 1}`} value={value[i] ?? ''} maxLength={200} placeholder={['Agradeço por', 'E também por', 'E ainda por'][i]} onChange={(e) => set(i, e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.closest('label')?.nextElementSibling?.querySelector('input')?.focus(); } }} /></label>)}
  </fieldset>;
}

function Tags({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const all = useCollection('journal'); const [v, setV] = useState('');
  const known = useMemo(() => { const n = new Map<string, number>(); for (const e of all) for (const t of e.tags ?? []) n.set(t, (n.get(t) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([t]) => t); }, [all]);
  const has = (t: string) => value.some((x) => fold(x) === fold(t));
  const add = (s: string) => {
    const novo = s.split(',').map((t) => t.trim().replace(/^#/, '')).filter((t, i, l) => t && !has(t) && l.findIndex((x) => fold(x) === fold(t)) === i);
    if (novo.length) onChange([...value, ...novo.map((t) => known.find((k) => fold(k) === fold(t)) ?? t)]);
    setV('');
  };
  const hints = known.filter((t) => !has(t) && fold(t).includes(fold(v.trim()))).slice(0, 5);
  return <div className="dia-tags" role="group" aria-label="Etiquetas">
    {value.map((t) => <span key={t} className="dia-tag">{t}<button type="button" aria-label={`Tirar etiqueta ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}><X size={15} aria-hidden /></button></span>)}
    <input value={v} maxLength={60} placeholder={value.length ? 'Outra etiqueta' : 'Etiquetas, como família ou viagem'} aria-label="Nova etiqueta" enterKeyHint="done" onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setV(e.target.value))} onBlur={(e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.('.dia-hints')) add(v); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(v); } else if (e.key === 'Backspace' && !v && value.length) onChange(value.slice(0, -1)); }} />
    {hints.length > 0 && <div className="dia-hints">{hints.map((t) => <button type="button" key={t} onClick={() => add(t)}>{t}</button>)}</div>}
  </div>;
}
