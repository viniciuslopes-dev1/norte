import { Gift, MessageCircle } from 'lucide-react';
import { useMemo } from 'react';
import { fmt, plural } from '@/lib/dates';
import { Button } from '@/ui';
import { firstName, giftTask, initials, MONTHS, waHref, yearPos, type Birthday } from './people';

const MAX = 4;
/** O próximo aniversário em tamanho grande e o ano inteiro embaixo, com o sol em hoje. */
export function YearHero({ bdays, T, month, onMonth }: { bdays: Birthday[]; T: string; month?: number; onMonth: (m?: number) => void }) {
  const byMonth = useMemo(() => { const m: Birthday[][] = Array.from({ length: 12 }, () => []); for (const b of bdays) m[+b.day.slice(5, 7) - 1].push(b); m.forEach((l) => l.sort((a, b) => a.day.slice(5).localeCompare(b.day.slice(5)))); return m; }, [bdays]);
  const next = bdays[0]; const same = next ? bdays.filter((b) => b.inDays === next.inDays) : [];
  const names = same.map((b) => firstName(b.person)); const wa = next?.inDays === 0 ? waHref(next.person.phone, `Feliz aniversário, ${firstName(next.person)}!`) : undefined;
  return <section className="pes-hero" aria-label="Aniversários do ano">
    <div className="pes-next">{next ? <>
      <div><h2>{names.length > 3 ? `${names.slice(0, 2).join(', ')} e mais ${names.length - 2}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0]} {names.length > 1 ? 'fazem aniversário' : next.age ? `faz ${next.age}` : 'faz aniversário'}</h2>
        <p>{fmt(next.day, "EEEE, d 'de' MMMM")}</p></div>
      <p className="pes-big">{next.inDays > 1 ? <><span>em</span> <b className="num">{next.inDays}</b> <span>dias</span></> : <b>{next.inDays ? 'amanhã' : 'hoje'}</b>}</p>
      <div className="pes-hero-act">{wa ? <a className="btn pes-hero-btn" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={19} aria-hidden />Mandar parabéns</a> : <Button className="pes-hero-btn" icon={Gift} onClick={() => giftTask(next.person)}>Lembrar do presente</Button>}</div>
    </> : <div><h2>O ano ainda está sem festa</h2><p>Anote os aniversários e cada pessoa ganha um lugar nesta faixa.</p></div>}</div>
    <div className="pes-year">
      {byMonth.map((l, m) => <button type="button" key={MONTHS[m]} aria-pressed={month === m} aria-label={`${MONTHS[m]}, ${l.length ? plural(l.length, 'aniversário', 'aniversários') : 'nenhum aniversário'}`} title={l.map((b) => `${+b.day.slice(8)}: ${b.person.name}`).join('\n') || undefined} onClick={() => onMonth(month === m ? undefined : m)}>
        <span className="pes-stack">{l.slice(0, l.length > MAX ? MAX - 1 : MAX).map((b) => <i key={b.person.id} className={b === next ? 'is-next' : undefined}>{initials(b.person.name)}</i>)}{l.length > MAX && <i className="is-more">+{l.length - MAX + 1}</i>}</span>
        <span className="pes-month">{MONTHS[m].slice(0, 3)}</span>
      </button>)}
      <span className="pes-sun" style={{ left: `${yearPos(T) * 100}%` }} role="img" aria-label="Hoje" />
    </div>
  </section>;
}
