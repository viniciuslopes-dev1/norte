import { useMemo, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { fmt, fmtMin, plural, shiftDay } from '@/lib/dates';
import { go } from '@/lib/router';
import { useSettings } from '@/lib/store';
import { Button, cx, Segmented, Section, Sheet } from '@/ui';
import { BADGES, Emblem, type Badge } from './emblemas';
import { Loja } from './Loja';
import { levelAt, LEVELS, nf, ORIGINS, sum, useSois, type Sois } from './sois';
import { Coin, Sky } from './Sky';
import './conquistas.css';

export default function View({ param }: { param?: string }) {
  const s = useSois();
  return param === 'loja' ? <Loja s={s} /> : <Progress s={s} />;
}

function Progress({ s }: { s: Sois }) {
  const [levels, setLevels] = useState(false); const { level } = s;
  return <div className="cq">
    <header className="cq-hero">
      <Sky progress={level.progress} next={{ n: level.n + 1, at: level.to }} />
      <div className="cq-hero-top"><h1>Conquistas</h1></div>
      <div className="cq-level">
        <p>Nível {level.n}</p>
        <h2>{level.name}</h2>
        <p>{s.total ? `Faltam ${nf(level.missing)} sóis para o nível ${level.n + 1}` : 'Conclua uma tarefa ou cumpra um hábito e o sol começa a subir'}</p>
        <button type="button" className="cq-link" onClick={() => setLevels(true)}>Ver todos os níveis</button>
      </div>
    </header>
    <div className="page cq-page">
      <div className="cq-purse"><Coin size={34} /><p><strong className="num">{nf(s.balance)}</strong> {s.balance === 1 ? 'sol' : 'sóis'} para gastar</p><Button variant="sun" icon={ShoppingBag} onClick={() => go('conquistas/loja')}>Abrir loja</Button></div>
      <div className="cq-cols"><Statement s={s} /><div><Streak s={s} /><Near s={s} /></div></div>
      <Badges s={s} />
    </div>
    <Sheet open={levels} onClose={() => setLevels(false)} title="Níveis">
      <ol className="cq-levels">{LEVELS.map((name, i) => <li key={name} className={cx(i + 1 < level.n && 'is-past', i + 1 === level.n && 'is-now')} aria-current={i + 1 === level.n ? 'step' : undefined}><i aria-hidden /><b className="num">{i + 1}</b><span>{name}</span><small className="num">{nf(levelAt(i + 1))} sóis</small></li>)}</ol>
      <p className="muted small">Depois do nível {LEVELS.length}, a contagem segue com o mesmo nome.</p>
    </Sheet>
  </div>;
}

type Span = 'hoje' | 'semana' | 'tudo';
function Statement({ s }: { s: Sois }) {
  const [span, setSpan] = useState<Span>('semana');
  const by = useMemo(() => ({ hoje: s.gains.filter((g) => g.day === s.today), semana: s.gains.filter((g) => g.day && g.day >= s.week[0] && g.day <= s.week[6]), tudo: s.gains }), [s]);
  const rows = ORIGINS.map((o) => { const g = by[span].filter((x) => x.origin === o.id); return { ...o, points: sum(g), count: g.reduce((a, x) => a + x.count, 0) }; }).sort((a, b) => b.points - a.points);
  return <Section title="Sóis ganhos" className="cq-statement">
    <dl className="cq-big"><div><dt>Hoje</dt><dd className="num">{nf(sum(by.hoje))}</dd></div><div><dt>Nesta semana</dt><dd className="num">{nf(sum(by.semana))}</dd></div><div><dt>Desde o início</dt><dd className="num">{nf(s.total)}</dd></div></dl>
    <Segmented<Span> label="Período do extrato" value={span} onChange={setSpan} options={[{ value: 'hoje', label: 'Hoje' }, { value: 'semana', label: 'Semana' }, { value: 'tudo', label: 'Tudo' }]} />
    <ul className="cq-rows">{rows.map((r) => <li key={r.id} className={r.points ? undefined : 'is-zero'}><span>{r.label}<small>{r.rule}</small></span>{r.count > 0 && <small className="num">{r.id === 'foco' ? fmtMin(r.count) : `${nf(r.count)} ×`}</small>}<b className="num">{r.points ? `+${nf(r.points)}` : '0'}</b></li>)}</ul>
  </Section>;
}

function Streak({ s }: { s: Sois }) {
  const { weekStart } = useSettings();
  const days = Array.from({ length: 35 }, (_, i) => shiftDay(s.week[6], i - 34));
  const letters = weekStart ? ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] : ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  return <Section title="Dias ativos" className="cq-streak">
    <p className="cq-count"><strong className="num">{s.current}</strong><span>{s.current === 1 ? 'dia seguido' : 'dias seguidos'}<small>{s.best > s.current ? `Sua melhor sequência tem ${plural(s.best, 'dia', 'dias')}` : s.best ? 'É a sua melhor sequência até aqui' : 'Qualquer registro que renda sóis conta como dia ativo'}</small></span></p>
    <div className="cq-cal" role="img" aria-label={`${plural(days.filter((d) => s.active.has(d)).length, 'dia ativo', 'dias ativos')} nas últimas cinco semanas`}>
      {letters.map((l, i) => <b key={i}>{l}</b>)}
      {days.map((d) => <i key={d} title={fmt(d, "d 'de' MMMM")} className={cx(s.active.has(d) && 'is-on', d === s.today && 'is-today', d > s.today && 'is-future')} />)}
    </div>
    <p className="muted small">{s.active.has(s.today) ? 'Hoje já conta.' : s.current ? 'Hoje ainda está em aberto, sem pressa.' : 'Quando quiser, um registro começa uma nova sequência.'} {s.active.size > 0 && `No total, ${plural(s.active.size, 'dia ativo', 'dias ativos')}.`}</p>
  </Section>;
}

const show = (b: Badge, v: number) => (b.unit ? `${fmtMin(Math.min(v, b.goal))} de ${fmtMin(b.goal)}` : `${nf(Math.min(v, b.goal))} de ${nf(b.goal)}`);
const ranked = (s: Sois) => BADGES.map((b) => ({ b, v: b.value(s) })).map((x) => ({ ...x, p: Math.min(1, x.v / x.b.goal) })).sort((a, b) => b.p - a.p);
/** Só no computador, onde sobra coluna ao lado do extrato. */
function Near({ s }: { s: Sois }) {
  const list = useMemo(() => ranked(s).filter((x) => x.p < 1).slice(0, 3), [s]);
  return list.length > 0 && <Section title="Emblemas mais próximos" className="cq-near"><ul>{list.map(({ b, v }) => <li key={b.id}><Emblem badge={b} value={v} /><p><b>{b.name}</b>{b.how}<small className="num">{show(b, v)}</small></p></li>)}</ul></Section>;
}
function Badges({ s }: { s: Sois }) {
  const [open, setOpen] = useState<string>(); const list = useMemo(() => ranked(s), [s]);
  const won = list.filter((x) => x.p === 1).length; const cur = list.find((x) => x.b.id === open);
  return <Section title="Emblemas" action={<span className="muted num">{won} de {list.length}</span>}>
    <ul className="cq-badges">{list.map(({ b, v, p }) => <li key={b.id}><button type="button" onClick={() => setOpen(b.id)}><Emblem badge={b} value={v} /><b>{b.name}</b><small className="num">{p === 1 ? 'Conquistado' : show(b, v)}</small></button></li>)}</ul>
    <Sheet open={!!cur} onClose={() => setOpen(undefined)} title={cur?.p === 1 ? 'Emblema conquistado' : 'Emblema a conquistar'}>
      {cur && <div className="cq-badge-open"><Emblem badge={cur.b} value={cur.v} /><h3>{cur.b.name}</h3><p>{cur.b.how}</p><p className="muted num">{cur.p === 1 ? `Você já fez ${cur.b.unit ? fmtMin(cur.v) : nf(cur.v)}` : `Você está em ${show(cur.b, cur.v)}`}</p></div>}
    </Sheet>
  </Section>;
}
