import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Dumbbell, ExternalLink, GraduationCap, MapPin, Plane, Shapes, Stethoscope, Trash2, Users, type LucideIcon } from 'lucide-react';
import { shiftDay } from '@/lib/dates';
import { matches, occurrences } from '@/lib/recurrence';
import { getDoc, uid, useCollection } from '@/lib/store';
import type { CalEvent } from '@/lib/types';
import { ask, Button, Chip, cx, Field, FieldGroup, Input, Sheet, Textarea, TitleInput, toast, Toggle, TonePicker } from '@/ui';
import { check, KIND_TONE, mapLink, safeLink, setAllDay, setStart, summary, toEvent, toForm, type Form } from './editorForm';
import { PeoplePicker, ReminderPicker, RepeatFields, ScopeSheet, type ScopeAsk } from './editorParts';
import { align, applyChange, firstDay, planDelete, planSave, sameRule, type Change, type Scope } from './editorSeries';
import './editor.css';

const KINDS: { id: CalEvent['kind']; label: string; icon: LucideIcon }[] = [
  { id: 'evento', label: 'Evento', icon: CalendarDays }, { id: 'reuniao', label: 'Reunião', icon: Users }, { id: 'consulta', label: 'Consulta', icon: Stethoscope }, { id: 'aula', label: 'Aula', icon: GraduationCap },
  { id: 'treino', label: 'Treino', icon: Dumbbell }, { id: 'viagem', label: 'Viagem', icon: Plane }, { id: 'outro', label: 'Outro', icon: Shapes },
];

/** Cria ou edita um compromisso. Em série, `day` é a ocorrência aberta. */
export default function EventEditor({ id, defaults, day, onClose }: { id?: string; defaults?: Partial<CalEvent>; day?: string; onClose: () => void }) {
  const [orig] = useState(() => (id ? getDoc('events', id) : undefined));
  // sem `day` válido, a edição vale para a série inteira
  const occ = orig?.recurrence && day && matches(orig.recurrence, orig.start.slice(0, 10), day) ? day : undefined;
  const [initial] = useState(() => toForm(orig ?? defaults ?? {}, occ));
  const [f, setF] = useState<Form>(initial);
  const [tried, setTried] = useState(false); const [scope, setScope] = useState<ScopeAsk | null>(null);
  const toneTouched = useRef(!!orig || !!defaults?.tone); const title = useRef<HTMLDivElement>(null);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const missing = !!id && !orig;

  useEffect(() => { if (missing) { toast('Este compromisso não existe mais.'); onClose(); } }, [missing, onClose]);
  useEffect(() => { if (!id) title.current?.querySelector('input')?.focus(); }, [id]);

  const events = useCollection('events');
  const clash = useMemo(() => {
    if (f.allDay || !f.sd || !f.ed || f.ed < f.sd || !f.st || !f.et) return undefined;
    const a = `${f.sd}T${f.st}`, b = `${f.ed}T${f.et}`;
    return occurrences(events, shiftDay(f.sd, -1), f.sd).find((o) => o.event.id !== id && !o.event.allDay && o.start < b && o.end > a);
  }, [events, f.allDay, f.sd, f.st, f.ed, f.et, id]);
  if (missing) return null;

  const zero = !!orig && !orig.allDay && orig.start === orig.end;
  const errs = check(f, zero); const show = tried ? errs : { end: f.sd && f.ed ? errs.end : undefined, until: f.rec?.until ? errs.until : undefined, title: undefined, start: undefined, link: undefined };
  const dirty = JSON.stringify(f) !== JSON.stringify(initial); const sum = summary(f);

  const close = async () => {
    if (!dirty || await ask({ title: 'Descartar as mudanças?', text: 'O que você preencheu aqui vai se perder.', confirm: 'Descartar', danger: true })) onClose();
  };
  const finish = (c: Change, text: string) => { const undo = applyChange(c); onClose(); toast(text, { label: 'Desfazer', run: undo }); };
  const askScope = (mode: ScopeAsk['mode']) => setScope({ mode, day: occ!, first: firstDay(orig!) === occ, ruleChanged: mode === 'salvar' && !sameRule(initial.rec, f.rec, f.sd) && !movedOnly(initial, f), stops: !f.rec });

  const save = () => {
    setTried(true);
    if (Object.keys(errs).length) { requestAnimationFrame(() => document.querySelector('.evt [role=alert]')?.scrollIntoView({ block: 'center' })); if (errs.title) title.current?.querySelector('input')?.focus(); return; }
    if (orig && !dirty) return onClose();
    if (occ) return askScope('salvar');
    const e = align(toEvent(f));
    finish({ put: [orig ? { ...orig, ...e, exceptions: e.recurrence ? orig.exceptions : undefined } : { ...e, id: uid() }], del: [] }, orig ? 'Mudanças salvas' : 'Compromisso criado');
  };
  const del = () => { if (occ) askScope('excluir'); else finish(planDelete(orig!, f.sd, 'todos'), orig!.recurrence ? 'Série excluída' : 'Compromisso excluído'); };
  const pick = (s: Scope) => {
    if (scope!.mode === 'excluir') finish(planDelete(orig!, occ!, s), s === 'este' ? 'Dia excluído' : s === 'todos' ? 'Série excluída' : 'Este e os próximos foram excluídos');
    else finish(planSave(orig!, occ!, toEvent(f), s), s === 'este' ? 'Mudou só neste dia' : s === 'todos' ? 'Série atualizada' : 'Este e os próximos mudaram');
  };

  const link = safeLink(f.link);
  // ScopeSheet vem antes: ao fechar tudo junto, quem solta a rolagem da página por último é a folha principal
  return <><ScopeSheet ask={scope} onPick={pick} onClose={() => setScope(null)} />
    <Sheet open large onClose={close} onSubmit={save} title={orig ? 'Compromisso' : 'Novo compromisso'}
      footer={<>{orig && <Button variant="ghost" icon={Trash2} onClick={del}>Excluir</Button>}<Button type="submit" className="evt-save">Salvar compromisso</Button></>}>
      <div className="evt">
        <div className={cx('evt-hero', `tone-${f.tone}`)} ref={title}>
          <TitleInput placeholder="Nome do compromisso" autoComplete="off" enterKeyHint="done" value={f.title} aria-invalid={!!show.title} onChange={(e) => set({ title: e.target.value })} />
          {show.title && <span className="evt-hero-error" role="alert">{show.title}</span>}
          {sum && <p><strong>{sum.when}</strong><span>{sum.hours}</span>{sum.repeat && <span>{sum.repeat}</span>}</p>}
        </div>
        <div className="evt-cols">
          <div className="evt-col">
            <FieldGroup label="Tipo"><div className="evt-chips">{KINDS.map((k) => <Chip key={k.id} active={f.kind === k.id} onClick={() => set({ kind: k.id, ...(toneTouched.current ? {} : { tone: KIND_TONE[k.id] }) })}><k.icon size={16} aria-hidden />{k.label}</Chip>)}</div></FieldGroup>
            <div className="evt-when">
              <Toggle label="Dia inteiro" checked={f.allDay} onChange={(v) => setF((x) => setAllDay(x, v))} />
              <FieldGroup label="Começa"><div className="evt-dt">
                <Input type="date" aria-label="Dia em que começa" value={f.sd} onChange={(e) => { const v = e.target.value; setF((x) => setStart(x, v, x.st)); }} />
                {!f.allDay && <Input type="time" aria-label="Hora em que começa" value={f.st} onChange={(e) => { const v = e.target.value; setF((x) => setStart(x, x.sd, v)); }} />}
              </div>{show.start && <span className="field-error" role="alert">{show.start}</span>}</FieldGroup>
              <FieldGroup label="Termina"><div className="evt-dt">
                <Input type="date" aria-label="Dia em que termina" min={f.sd} value={f.ed} aria-invalid={!!show.end} onChange={(e) => set({ ed: e.target.value })} />
                {!f.allDay && <Input type="time" aria-label="Hora em que termina" value={f.et} aria-invalid={!!show.end} onChange={(e) => set({ et: e.target.value })} />}
              </div>
                {show.end && <span className="field-error" role="alert">{show.end}</span>}
                {show.end && !f.allDay && f.sd === f.ed && f.et && f.et < f.st && <span><Button small variant="soft" onClick={() => set({ ed: shiftDay(f.sd, 1) })}>Terminar no dia seguinte</Button></span>}
              </FieldGroup>
              {clash && <p className="evt-clash">No mesmo horário: <b>{clash.event.title}</b>, das {clash.start.slice(11)} às {clash.end.slice(11)}.</p>}
            </div>
            <RepeatFields rec={f.rec} start={f.sd} error={show.until} onChange={(rec) => set({ rec })} />
          </div>
          <div className="evt-col">
            <ReminderPicker value={f.reminders} allDay={f.allDay} onChange={(reminders) => set({ reminders })} />
            <div className="evt-place"><Field label="Local"><Input value={f.location} autoComplete="off" placeholder="Endereço ou nome do lugar" onChange={(e) => set({ location: e.target.value })} /></Field>
              {f.location.trim() && <a href={mapLink(f.location)} target="_blank" rel="noopener noreferrer"><MapPin size={17} aria-hidden />Ver no mapa</a>}</div>
            <div className="evt-place"><Field label="Link" error={show.link}><Input type="text" inputMode="url" autoCapitalize="none" autoComplete="off" placeholder="Chamada de vídeo, ingresso, site" value={f.link} onChange={(e) => set({ link: e.target.value })} /></Field>
              {link && <a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden />Abrir link</a>}</div>
            <PeoplePicker value={f.personIds} onChange={(personIds) => set({ personIds })} />
            <FieldGroup label="Cor"><TonePicker value={f.tone} onChange={(tone) => { toneTouched.current = true; set({ tone }); }} /></FieldGroup>
            <Field label="Notas"><Textarea rows={3} value={f.notes} placeholder="O que levar, assuntos, endereço completo" onChange={(e) => set({ notes: e.target.value })} /></Field>
          </div>
        </div>
      </div>
    </Sheet></>;
}
/** A regra só mudou porque a data andou (terça virou quarta): continua valendo perguntar por "só este dia". */
function movedOnly(a: Form, b: Form) { return !!a.rec && a.sd !== b.sd && sameRule(setStart(a, b.sd, b.st).rec, b.rec, b.sd); }
