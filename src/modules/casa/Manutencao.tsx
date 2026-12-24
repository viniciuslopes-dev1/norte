import { useMemo, useState } from 'react';
import { AlarmClock, CheckCheck, Pencil, Sparkles, Trash2, X } from 'lucide-react';
import { fmt, plural, relDay, toDay, useNow } from '@/lib/dates';
import { homeDue } from '@/lib/dayItems';
import { useCollection } from '@/lib/store';
import type { HomeTask } from '@/lib/types';
import { Button, Chip, cx, Menu, Section, Segmented } from '@/ui';
import { doneOn, dueText, every, left, markDone, removeCare, snooze, zoneLabel, zoneOf, ZONES, type Filter } from './care';
import { CareSheet, TipsSheet } from './CareSheets';
import { House, type Count } from './House';

const SOON = 14;
export default function Manutencao({ adding, onAdding }: { adding: boolean; onAdding: (v: boolean) => void }) {
  const all = useCollection('homeTasks'); const day = toDay(useNow());
  const [zone, setZone] = useState<Filter>(null); const [by, setBy] = useState<'prazo' | 'comodo'>('prazo');
  const [editing, setEditing] = useState<string>(); const [tips, setTips] = useState<{ zone: Filter }>();

  const { counts, sorted } = useMemo(() => {
    const counts: Record<string, Count> = {};
    for (const h of all) { const c = (counts[zoneOf(h.room)] ??= { now: 0, total: 0 }); c.total++; if (left(h) <= 0) c.now++; }
    return { counts, sorted: [...all].sort((a, b) => left(a) - left(b) || a.name.localeCompare(b.name)) };
  }, [all, day]);
  const list = zone ? sorted.filter((h) => zoneOf(h.room) === zone) : sorted;
  const now = list.filter((h) => left(h) <= 0);
  const groups = by === 'prazo'
    ? [{ title: 'Fazer agora', items: now }, { title: 'Em breve', items: list.filter((h) => left(h) > 0 && left(h) <= SOON) }, { title: 'Em dia', items: list.filter((h) => left(h) > SOON) }]
    : [...ZONES.map((z) => z.id), 'geral' as const].map((z) => ({ title: zoneLabel(z), items: list.filter((h) => zoneOf(h.room) === z) }));
  const rooms = Object.entries(counts).filter(([z, c]) => z !== 'geral' && c.now).length;
  const totalNow = Object.values(counts).reduce((s, c) => s + c.now, 0);

  return <div className="casa-split">
    <div className="casa-sky">
      <div className="casa-status">
        <h2>{!all.length ? 'Sua casa, cômodo por cômodo' : totalNow ? `${plural(totalNow, 'tarefa espera', 'tarefas esperam')} ${rooms ? `em ${plural(rooms, 'cômodo', 'cômodos')}` : 'você'}` : 'Tudo em dia por aqui'}</h2>
        <p>{all.length ? 'Luz acesa é cômodo com tarefa esperando.' : 'Toque num cômodo para ver sugestões de cuidados.'}</p>
      </div>
      <House counts={counts} value={zone} onPick={(z) => { if (!all.length) setTips({ zone: z }); else setZone(zone === z ? null : z); }} />
    </div>

    <div className="casa-list">
      {!all.length ? <div className="casa-start">
        <h2>Comece pelos cuidados que todo mundo esquece</h2>
        <p className="muted">Filtro do ar, caixa d’água, validade do extintor. Você escolhe, o Norte lembra a hora de cada um.</p>
        <div className="row wrap"><Button icon={Sparkles} onClick={() => setTips({ zone: null })}>Ver sugestões</Button><Button variant="soft" onClick={() => onAdding(true)}>Criar o meu</Button></div>
      </div> : <>
        <div className="casa-tools">
          <Segmented label="Agrupar por" value={by} onChange={setBy} options={[{ value: 'prazo', label: 'Por prazo' }, { value: 'comodo', label: 'Por cômodo' }]} />
          <Button variant="ghost" small icon={Sparkles} onClick={() => setTips({ zone })}>Sugestões</Button>
        </div>
        {(zone || counts.geral) && <div className="row wrap casa-filter">
          {zone && zone !== 'geral' && <Chip active onClick={() => setZone(null)}>{zoneLabel(zone)}<X size={15} aria-label="limpar filtro" /></Chip>}
          {counts.geral && <Chip active={zone === 'geral'} onClick={() => setZone(zone === 'geral' ? null : 'geral')}>Casa toda e outros{counts.geral.now ? ` (${counts.geral.now})` : ''}</Chip>}
        </div>}
        {!list.length && <div className="casa-start"><h3>Nada cadastrado em {zoneLabel(zone)}</h3>
          <div className="row wrap"><Button small icon={Sparkles} onClick={() => setTips({ zone })}>Ver sugestões</Button><Button small variant="soft" onClick={() => onAdding(true)}>Criar cuidado</Button></div></div>}
        {by === 'prazo' && !!list.length && !now.length && <p className="casa-calm">Nada para fazer agora. O próximo é {list[0].name.toLowerCase()}, {relDay(homeDue(list[0])).toLowerCase()}.</p>}
        {groups.filter((g) => g.items.length).map((g) => <Section key={g.title} title={<>{g.title} <span className="casa-n num">{g.items.length}</span></>}>
          <ul className="items">{g.items.map((h) => <Row key={h.id} h={h} showRoom={by === 'prazo'} onEdit={() => setEditing(h.id)} />)}</ul>
        </Section>)}
      </>}
    </div>

    {(adding || editing) && <CareSheet id={editing} room={zone && zone !== 'geral' ? zoneLabel(zone) : ''} onClose={() => { setEditing(undefined); onAdding(false); }} />}
    {tips && <TipsSheet zone={tips.zone} onClose={() => setTips(undefined)} />}
  </div>;
}

function Row({ h, showRoom, onEdit }: { h: HomeTask; showRoom: boolean; onEdit: () => void }) {
  const n = left(h); const last = doneOn(h); const doneToday = !!last && last === toDay(new Date());
  return <li className="item">
    <button type="button" className="item-main" onClick={onEdit}>
      <span className="item-title">{h.name}</span>
      <span className="item-sub casa-when"><b className={cx(n < 0 && 'is-late')}>{dueText(h)}</b><span>{showRoom && h.room ? `${h.room}, ${every(h.everyDays)}` : every(h.everyDays)}</span></span>
      {n <= 0 && last && <span className="item-sub">Última vez em {fmt(last, "d 'de' MMMM")}</span>}
    </button>
    {n <= 0 && <Button small variant="sun" onClick={() => markDone(h)} aria-label={`Feito hoje: ${h.name}`}>Feito hoje</Button>}
    <Menu label={`Opções de ${h.name}`} items={[
      n > 0 && !doneToday && { label: 'Feito hoje', icon: CheckCheck, onClick: () => markDone(h) },
      { label: 'Adiar 1 dia', icon: AlarmClock, onClick: () => snooze(h, 1) }, { label: 'Adiar 1 semana', icon: AlarmClock, onClick: () => snooze(h, 7) }, { label: 'Adiar 1 mês', icon: AlarmClock, onClick: () => snooze(h, 30) },
      { label: 'Editar', icon: Pencil, onClick: onEdit }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => removeCare(h) },
    ]} />
  </li>;
}
