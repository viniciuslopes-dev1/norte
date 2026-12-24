import { MessageCircle, Plus, Upload, UserPlus } from 'lucide-react';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { fmt, fold, plural, toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { useCollection } from '@/lib/store';
import type { Person } from '@/lib/types';
import { Button, Chip, cx, Empty, IconButton, Page, SearchInput, Section, Tag } from '@/ui';
import { Detail } from './Detail';
import { Editor } from './Editor';
import { ImportSheet } from './ImportSheet';
import { cadenceLabel, countdown, firstName, initials, lastTalk, MONTHS, overdueBy, prettyPhone, birthdayLabel, talkedToday, upcoming, waHref } from './people';
import { YearHero } from './YearHero';
import './pessoas.css';

export const Avatar = ({ person, className }: { person: Pick<Person, 'name' | 'tone'>; className?: string }) => <span className={cx('pes-av', `tone-${person.tone}`, className)} aria-hidden>{initials(person.name)}</span>;

export default function View({ param }: { param?: string }) {
  const people = useCollection('people'); const T = toDay(useNow()); const [importing, setImporting] = useState(false);
  const id = param && param !== 'nova' ? param : undefined;
  const imp = () => setImporting(true);
  return <>
    {id ? <Page className="pes-split"><aside aria-label="Contatos"><Contacts people={people} current={id} /></aside><Detail key={id} id={id} T={T} /></Page> : <Home people={people} T={T} onImport={imp} />}
    {param === 'nova' && <Editor onClose={(created) => go(created ? `pessoas/${created}` : 'pessoas', true)} />}
    {importing && <ImportSheet people={people} onClose={() => setImporting(false)} />}
  </>;
}

function Home({ people, T, onImport }: { people: Person[]; T: string; onImport: () => void }) {
  const [month, setMonth] = useState<number>();
  const bdays = useMemo(() => upcoming(people, T), [people, T]);
  const late = useMemo(() => people.map((p) => ({ p, n: overdueBy(p, T) })).filter((x): x is { p: Person; n: number } => x.n != null).sort((a, b) => b.n - a.n), [people, T]);
  if (!people.length) return <Page title="Pessoas"><Empty title="Quem importa para você" action={<div className="pes-empty-actions"><Button icon={UserPlus} onClick={() => go('pessoas/nova')}>Adicionar pessoa</Button><Button variant="soft" icon={Upload} onClick={onImport}>Importar contatos</Button></div>}>Guarde aniversários, ideias de presente e quando foi a última conversa. Dá para trazer os contatos do celular.</Empty></Page>;
  const shown = month == null ? bdays.slice(0, 6) : bdays.filter((b) => +b.day.slice(5, 7) - 1 === month).sort((a, b) => a.day.slice(5).localeCompare(b.day.slice(5)));
  return <Page title="Pessoas" actions={<><IconButton icon={Upload} label="Importar contatos" onClick={onImport} /><Button icon={Plus} onClick={() => go('pessoas/nova')}>Nova pessoa</Button></>}>
    <YearHero bdays={bdays} T={T} month={month} onMonth={setMonth} />
    <div className="pes-cols">
      <div className="pes-side">
        <Section title={month == null ? 'Próximos aniversários' : `Aniversários de ${MONTHS[month]}`} action={month != null && <Button variant="ghost" small onClick={() => setMonth(undefined)}>Ver próximos</Button>}>
          {shown.length ? <ul className="pes-list">{shown.map((b) => <li key={b.person.id}><a className="pes-bday" href={`#pessoas/${b.person.id}`}>
            <span className="pes-date"><b className="num">{+b.day.slice(8)}</b>{fmt(b.day, 'MMM')}</span>
            <span className="grow"><b className="trunc">{b.person.name}</b><small>{b.age ? `Faz ${plural(b.age, 'ano', 'anos')}, ` : ''}{fmt(b.day, 'EEEE')}</small></span>
            <span className={cx('pes-count', b.inDays <= 7 && 'is-near')}>{countdown(b.inDays)}</span>
          </a></li>)}</ul> : <p className="muted">{month == null ? 'Abra uma pessoa e anote o dia do aniversário. Ele aparece aqui, na agenda e na faixa do ano.' : 'Ninguém faz aniversário neste mês, por enquanto.'}</p>}
        </Section>
        {late.length > 0 && <Section title="Hora de dar um oi" className="pes-late"><ul className="pes-list">{late.map(({ p }) => { const wa = waHref(p.phone); return <li key={p.id} className="pes-hi">
          <a href={`#pessoas/${p.id}`}><Avatar person={p} /><span className="grow"><b className="trunc">{p.name}</b><small>{lastTalk(p, T)}. {cadenceLabel(p.cadenceDays!)}.</small></span></a>
          <div>{wa && <a className="iconbtn" href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${p.name}`} title="WhatsApp"><MessageCircle size={20} aria-hidden /></a>}<Button small variant="soft" aria-label={`Falei hoje com ${firstName(p)}`} onClick={() => talkedToday(p)}>Falei hoje</Button></div>
        </li>; })}</ul></Section>}
      </div>
      <Section title="Contatos" action={<span className="muted small">{plural(people.length, 'pessoa', 'pessoas')}</span>} className="pes-main"><Contacts people={people} /></Section>
    </div>
  </Page>;
}

function Contacts({ people, current }: { people: Person[]; current?: string }) {
  const [q, setQ] = useState(''); const [rel, setRel] = useState('');
  const relations = useMemo(() => { const m = new Map<string, number>(); for (const p of people) if (p.relation) m.set(p.relation, (m.get(p.relation) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([r]) => r); }, [people]);
  const active = relations.includes(rel) ? rel : '';
  const groups = useMemo(() => {
    const f = fold(q.trim()); const digits = /^[\d\s()+-]+$/.test(q) ? q.replace(/\D/g, '') : '';
    const hit = (p: Person) => (!active || p.relation === active) && (!f || fold([p.name, p.relation, p.email, p.notes, p.giftIdeas].filter(Boolean).join(' ')).includes(f) || (!!digits && !!p.phone?.replace(/\D/g, '').includes(digits)));
    const out: { letter: string; list: Person[] }[] = [];
    for (const p of people.filter(hit).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))) {
      const c = fold(p.name.trim())[0]?.toUpperCase() ?? '#'; const letter = /[A-Z]/.test(c) ? c : '#';
      if (out[out.length - 1]?.letter === letter) out[out.length - 1].list.push(p); else out.push({ letter, list: [p] });
    }
    return out;
  }, [people, q, active]);
  let body: ReactNode = groups.map((g) => <div key={g.letter} className="pes-group" role="group" aria-label={`Letra ${g.letter}`}><span className="pes-letter" aria-hidden>{g.letter}</span><ul className="pes-list">{g.list.map((p) => <ContactRow key={p.id} person={p} current={p.id === current} />)}</ul></div>);
  if (!groups.length) body = <p className="muted pes-none">{q ? `Ninguém encontrado para “${q}”.` : 'Ninguém por aqui.'} <button type="button" onClick={() => { setQ(''); setRel(''); }}>Limpar busca</button></p>;
  return <div className="pes-contacts">
    <SearchInput value={q} onChange={setQ} placeholder="Buscar pessoa" />
    {relations.length > 1 && <div className="hscroll pes-rels" role="group" aria-label="Filtrar por relação"><Chip active={!active} onClick={() => setRel('')}>Todos</Chip>{relations.map((r) => <Chip key={r} active={active === r} onClick={() => setRel(active === r ? '' : r)}>{r}</Chip>)}</div>}
    {body}
  </div>;
}
const ContactRow = memo(({ person: p, current }: { person: Person; current: boolean }) => <li><a className="pes-row" href={`#pessoas/${p.id}`} aria-current={current ? 'true' : undefined}>
  <Avatar person={p} /><span className="grow"><b className="trunc">{p.name}</b><small className="trunc">{p.birthday ? birthdayLabel(p.birthday) : p.phone ? prettyPhone(p.phone) : p.email ?? 'Sem aniversário anotado'}</small></span>{p.relation && <Tag tone={p.tone}>{p.relation}</Tag>}
</a></li>);
