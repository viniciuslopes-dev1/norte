import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Mic, Square } from 'lucide-react';
import { openEvent, openTask } from '@/app/overlay';
import { cap, fmt, fmtMin, money, relDay, useNow } from '@/lib/dates';
import { describeRecurrence } from '@/lib/recurrence';
import { useSettings } from '@/lib/store';
import { Button, cx, IconButton, toast } from '@/ui';
import { eventOf, habitDays, ready, save, splitTags, targetList, taskOf } from './criar';
import { CAT, EXAMPLES, kindDef, KINDS } from './kinds';
import { parse, type Kind, type Parsed } from './parse';
import { useVoice } from './voice';

const PRIO: Record<number, string> = { 1: 'Urgente', 2: 'Prioridade alta', 4: 'Prioridade baixa' };
const dayText = (d: string) => { const r = relDay(d); return /\d/.test(r) ? cap(fmt(d, "EEE, d 'de' MMM")) : `${r}, ${fmt(d, "d 'de' MMM")}`; };

/** O que a frase virou, em pedaços curtos. */
function facts(p: Parsed): string[] {
  const f: (string | false | undefined)[] = [];
  const when = [p.day && dayText(p.day), p.endDay && `até ${dayText(p.endDay).toLowerCase()}`];
  if (p.kind === 'tarefa' || p.kind === 'compromisso') {
    const e = p.kind === 'compromisso' ? eventOf(p) : undefined;
    f.push(e && !p.day ? 'Hoje' : when.filter(Boolean).join(' '), e ? (e.allDay ? 'Dia inteiro' : `${e.start.slice(11)} às ${e.end.slice(11)}`) : p.time);
    if (p.recurrence) f.push(`${describeRecurrence(p.recurrence)}${p.recurrence.until ? ` até ${fmt(p.recurrence.until, "d 'de' MMM")}` : ''}`);
    if (e) f.push(p.reminder ? `Aviso ${p.reminder >= 60 && p.reminder % 60 === 0 ? `${p.reminder / 60} h` : `${p.reminder} min`} antes` : undefined);
    else { const t = taskOf(p); f.push(t.estimateMin ? `Leva ${fmtMin(t.estimateMin)}` : undefined, PRIO[p.priority]); }
  }
  if (p.kind === 'gasto') f.push(p.flow === 'saida' ? 'Saída' : 'Entrada', CAT[p.category] !== p.title && CAT[p.category], p.day ? dayText(p.day) : 'Hoje', p.account);
  if (p.kind === 'lista') { const t = targetList(p.listName); f.push(t.list ? `Em ${t.name}` : `Nova lista: ${t.name}`); }
  if (p.kind === 'habito') f.push(describeRecurrence({ freq: habitDays(p).length === 7 ? 'daily' : 'weekly', interval: 1, byDay: habitDays(p) }), !!p.target && `${p.target} ${p.unit} por dia`, p.time);
  if (p.kind !== 'lista' && p.kind !== 'gasto' && p.kind !== 'habito') { const t = p.kind === 'tarefa' ? splitTags(p.tags) : { tags: p.tags, project: undefined }; f.push(t.project && `Projeto ${t.project.name}`, ...t.tags.map((x) => `#${x}`)); }
  return f.filter((x): x is string => !!x);
}

function Lit({ text, spans }: { text: string; spans: [number, number][] }) {
  const out: ReactNode[] = []; let at = 0;
  for (const [a, b] of spans) { out.push(text.slice(at, a), <mark key={a}>{text.slice(a, b)}</mark>); at = b; }
  return <>{out}{text.slice(at)}{'\u200b'}</>;
}

export default function Add({ text: initial = '' }: { text?: string }) {
  const [text, setText] = useState(initial); const [force, setForce] = useState<Kind>(); const now = useNow(); const minute = Math.floor(now.getTime() / 60000);
  const { hiddenModules } = useSettings(); const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (initial) { setText(initial); setForce(undefined); } const t = ref.current; requestAnimationFrame(() => t?.setSelectionRange(t.value.length, t.value.length)); }, [initial]);
  const kinds = KINDS.filter((k) => !hiddenModules.includes(k.module));
  const p = useMemo(() => { const r = parse(text, new Date(minute * 60000), force); return hiddenModules.includes(kindDef(r.kind).module) ? parse(text, new Date(minute * 60000), 'tarefa') : r; }, [text, force, minute, hiddenModules]);
  const voice = useVoice(setText); const def = kindDef(p.kind); const ok = ready(p); const typed = !!text.trim();
  const got = useMemo(() => (typed ? facts(p) : []), [p, typed]);

  const submit = () => {
    if (!ok) { ref.current?.focus(); return; }
    if (voice.on) voice.stop();
    const { text: msg, undo } = save(p); navigator.vibrate?.(12); toast(msg, { label: 'Desfazer', run: undo });
    setText(''); setForce(undefined); ref.current?.focus();
  };
  const more = p.kind === 'tarefa' ? () => openTask({ defaults: taskOf(p) }) : p.kind === 'compromisso' ? () => openEvent({ defaults: eventOf(p) }) : undefined;
  const pick = (k: Kind) => { setForce(k); ref.current?.focus(); };
  const hint = p.kind === 'gasto' ? 'Quanto foi? Escreva o valor' : p.kind === 'lista' ? 'Quais itens? Separe por vírgula' : 'Falta dizer o que é';

  return <form className="cap-add" onSubmit={(e) => { e.preventDefault(); submit(); }}>
    <div className="cap-body">
      <div className="cap-field">
        <div className="cap-grow">
          <div className="cap-mirror" aria-hidden><Lit text={text} spans={p.spans} /></div>
          <textarea data-first ref={ref} rows={1} value={text} aria-label="O que você quer adicionar?" placeholder="O que você quer guardar?" enterKeyHint="done" maxLength={1000} autoComplete="off"
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
        </div>
        {voice.supported && <IconButton icon={voice.on ? Square : Mic} label={voice.on ? 'Parar de ouvir' : 'Ditar'} aria-pressed={voice.on} className={cx('cap-mic', voice.on && 'is-on')} onClick={() => { if (voice.on) voice.stop(); else voice.start(text); }} />}
      </div>
      {typed ? <>
        <div className={cx('cap-got', `tone-${def.tone}`)}>
          <span className="cap-got-icon"><def.icon size={22} aria-hidden /></span>
          <div className="grow">
            {p.kind === 'gasto' && !!p.cents && <p className="cap-money num">{p.flow === 'entrada' && '+ '}{money(p.cents)}</p>}
            {p.kind === 'lista' ? <ul className="cap-items">{p.items.map((i, n) => <li key={n}>{i.text}{i.qty && <span>{i.qty}</span>}</li>)}</ul> : <p className="cap-title">{ok || p.kind === 'gasto' && p.title ? p.title : ''}</p>}
            {!ok && <p className="cap-hint">{hint}</p>}
            {p.kind === 'nota' && p.body && <p className="cap-note">{p.body}</p>}
            {got.length > 0 && <ul className="cap-facts">{got.map((x) => <li key={x}>{x}</li>)}</ul>}
          </div>
          <span className="sr" role="status">{ok ? `${def.label}: ${p.title}. ${got.join(', ')}` : ''}</span>
        </div>
        <div className="cap-kinds" role="group" aria-label="Guardar como">{kinds.map((k) => <button type="button" key={k.id} className={`tone-${k.tone}`} aria-pressed={k.id === p.kind} onClick={() => pick(k.id)}><k.icon size={20} aria-hidden />{k.label}</button>)}</div>
      </> : <div className="cap-examples"><p>Escreva do seu jeito. Por exemplo:</p><ul>{EXAMPLES.filter((x) => kinds.some((k) => k.id === x.kind)).map((x) => { const k = kindDef(x.kind); return <li key={x.text}><button type="button" className={`tone-${k.tone}`} onClick={() => { setText(x.text); ref.current?.focus(); }}><k.icon size={20} aria-hidden /><span>{x.text}</span></button></li>; })}</ul></div>}
    </div>
    {typed && <div className="cap-foot">{more && <Button variant="ghost" onClick={more}>Mais opções</Button>}<Button type="submit" variant="sun" disabled={!ok}>{p.kind === 'gasto' ? (p.flow === 'entrada' ? 'Lançar entrada' : 'Lançar gasto') : def.create}</Button></div>}
  </form>;
}
