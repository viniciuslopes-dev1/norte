import { ArrowLeft, CalendarPlus, Gift, Mail, MessageCircle, Pencil, Phone, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { openEvent } from '@/app/overlay';
import { cap, fmt, relDay, shiftDay, useNow } from '@/lib/dates';
import { describeRecurrence, occurrences } from '@/lib/recurrence';
import { go } from '@/lib/router';
import { remove, update, useCollection, useDoc } from '@/lib/store';
import type { Person } from '@/lib/types';
import { Button, Empty, IconButton, Input, Menu, Section, toast } from '@/ui';
import { Editor } from './Editor';
import { ago, birthdayLabel, cadenceLabel, countdown, firstName, giftTask, initials, joinIdeas, nextBirthday, overdueBy, prettyPhone, splitIdeas, talkedToday, telHref, waHref } from './people';

export function Detail({ id, T }: { id: string; T: string }) {
  const p = useDoc('people', id); const [editing, setEditing] = useState(false);
  if (!p) return <div><Empty title="Esta pessoa não está mais aqui" action={<Button onClick={() => go('pessoas', true)}>Ver todas as pessoas</Button>}>Ela pode ter sido excluída em outro aparelho.</Empty></div>;
  const b = nextBirthday(p, T); const wa = waHref(p.phone, b?.inDays === 0 ? `Feliz aniversário, ${firstName(p)}!` : undefined);
  const del = () => { const undo = remove('people', p.id); toast(`${firstName(p)} saiu de Pessoas`, { label: 'Desfazer', run: undo }); go('pessoas', true); };
  return <article className={`pes-detail tone-${p.tone}`}>
    <header className="pes-card">
      <div className="pes-card-top"><IconButton icon={ArrowLeft} label="Voltar para Pessoas" onClick={() => go('pessoas')} /><span className="grow" /><IconButton icon={Pencil} label={`Editar ${p.name}`} onClick={() => setEditing(true)} /><Menu items={[{ label: 'Editar', icon: Pencil, onClick: () => setEditing(true) }, { label: 'Excluir pessoa', icon: Trash2, danger: true, onClick: del }]} /></div>
      <div className="pes-card-id"><span className="pes-card-av" aria-hidden>{initials(p.name)}</span><div><h1>{p.name}</h1>{p.relation && <p>{p.relation}</p>}</div></div>
      {b ? <p className="pes-card-bday"><b>{b.age ? `Faz ${b.age} ${countdown(b.inDays)}` : `Aniversário ${countdown(b.inDays)}`}</b><span>{b.age ? birthdayLabel(p.birthday!) : fmt(b.day, "EEEE, d 'de' MMMM")}</span></p> : <button type="button" className="pes-card-add" onClick={() => setEditing(true)}>Anotar aniversário</button>}
    </header>
    <div className="pes-acts">
      <Button icon={CalendarPlus} onClick={() => openEvent({ defaults: { title: `Encontro com ${firstName(p)}`, personIds: [p.id], tone: p.tone, kind: 'evento' } })}>Marcar encontro</Button>
      <Button variant="soft" icon={Gift} onClick={() => giftTask(p)}>Criar tarefa de presente</Button>
    </div>
    <div className="pes-detail-cols">
      <div>
        <Section title="Contato">{p.phone || p.email ? <ul className="pes-list">
          {p.phone && <li className="pes-line"><a href={telHref(p.phone)}><Phone size={20} aria-hidden /><span><b>{prettyPhone(p.phone)}</b><small>Ligar</small></span></a>{wa && <a className="btn btn-soft btn-s" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden />WhatsApp</a>}</li>}
          {p.phone && !wa && <li className="field-hint pes-nodd">Inclua o DDD no telefone para abrir o WhatsApp daqui.</li>}
          {p.email && <li className="pes-line"><a href={`mailto:${encodeURIComponent(p.email).replace('%40', '@')}`}><Mail size={20} aria-hidden /><span><b className="trunc">{p.email}</b><small>Mandar e-mail</small></span></a></li>}
        </ul> : <Invite text="Sem telefone nem e-mail." label="Adicionar contato" onClick={() => setEditing(true)} />}</Section>
        <Section title="Última conversa"><div className="pes-talk"><p><b>{p.lastContact ? cap(ago(p.lastContact, T)) : 'Nenhuma registrada'}</b><small>{p.cadenceDays ? overdueBy(p, T) != null ? `Combinado: ${cadenceLabel(p.cadenceDays).toLowerCase()}. Hora de dar um oi.` : `Próximo oi ${p.lastContact! > T ? 'em breve' : relDay(shiftDay(p.lastContact!, p.cadenceDays)).toLowerCase()}. ${cadenceLabel(p.cadenceDays)}.` : 'Sem lembrete de contato.'}</small></p>
          {p.lastContact !== T && <Button small variant={overdueBy(p, T) != null ? 'sun' : 'soft'} onClick={() => talkedToday(p)}>Falei hoje</Button>}</div></Section>
        <Meetings person={p} T={T} />
      </div>
      <div>
        <Gifts person={p} />
        <Section title="Notas">{p.notes ? <p className="pes-notes">{p.notes}</p> : <Invite text="Nome dos filhos, alergias, aquele assunto para retomar." label="Escrever nota" onClick={() => setEditing(true)} />}</Section>
      </div>
    </div>
    {editing && <Editor person={p} onClose={() => setEditing(false)} />}
  </article>;
}
const Invite = ({ text, label, onClick }: { text: string; label: string; onClick: () => void }) => <p className="muted pes-invite">{text} <button type="button" onClick={onClick}>{label}</button></p>;

function Meetings({ person, T }: { person: Person; T: string }) {
  const events = useCollection('events'); const now = fmt(useNow(), "yyyy-MM-dd'T'HH:mm");
  const mine = useMemo(() => events.filter((e) => e.personIds?.includes(person.id)), [events, person.id]);
  // de uma série, só a próxima vez
  const list = useMemo(() => { const seen = new Set<string>(); return occurrences(mine, T, shiftDay(T, 365)).filter((o) => o.end > now && !seen.has(o.event.id) && seen.add(o.event.id)).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6); }, [mine, T, now]);
  return <Section title="Próximos encontros">{list.length ? <ul className="pes-list">{list.map((o) => <li key={o.key}><button type="button" className="pes-meet" onClick={() => openEvent({ id: o.event.id, day: o.day })}><i className={`tone-${o.event.tone}`} aria-hidden /><span><b className="trunc">{o.event.title}</b><small>{relDay(o.day)}{!o.event.allDay && `, ${o.start.slice(11)}`}{o.event.location && `, ${o.event.location}`}{o.event.recurrence && ` (${describeRecurrence(o.event.recurrence).toLowerCase()})`}</small></span></button></li>)}</ul>
    : <p className="muted">Nada marcado com {firstName(person)}. Que tal um café?</p>}</Section>;
}

function Gifts({ person: p }: { person: Person }) {
  const [text, setText] = useState(''); const ideas = splitIdeas(p.giftIdeas);
  const add = () => { const t = text.trim(); if (!t) return; update('people', p.id, { giftIdeas: joinIdeas([...ideas, t]) }); setText(''); };
  const drop = (i: number) => { const before = p.giftIdeas; update('people', p.id, { giftIdeas: joinIdeas(ideas.filter((_, k) => k !== i)) }); toast('Ideia excluída', { label: 'Desfazer', run: () => update('people', p.id, { giftIdeas: before }) }); };
  return <Section title="Ideias de presente">
    {ideas.length > 0 && <ul className="pes-list">{ideas.map((g, i) => <li key={`${i}${g}`} className="pes-gift"><span className="grow">{g}</span><IconButton small icon={Gift} label={`Criar tarefa: ${g}`} onClick={() => giftTask(p, g)} /><IconButton small icon={X} label={`Excluir ideia: ${g}`} onClick={() => drop(i)} /></li>)}</ul>}
    <form className="pes-gift-add" onSubmit={(e) => { e.preventDefault(); add(); }}><Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Algo que a pessoa comentou" aria-label="Nova ideia de presente" enterKeyHint="done" maxLength={200} /><IconButton type="submit" icon={Plus} label="Guardar ideia" disabled={!text.trim()} /></form>
  </Section>;
}
