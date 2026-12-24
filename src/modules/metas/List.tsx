import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { relDay, toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { useCollection } from '@/lib/store';
import type { Goal } from '@/lib/types';
import { Button, Check, Chip, cx, Empty, Page, Segmented } from '@/ui';
import { Stepper } from './fields';
import { amount, AREAS, areaOf, deadlineText, hasNumber, paceOf, pct, progressOf, sortGoals, toggleStep, type Area } from './model';
import { PaceTag } from './PaceTag';
import { Trail } from './Trail';
import { Templates } from './Wizard';

export interface Filter { status: Goal['status'] | 'todas'; area?: Area }
const NONE: Record<Filter['status'], [string, string]> = {
  ativa: ['Nenhuma meta em andamento', 'Escolha um próximo lugar para chegar.'], pausada: ['Nada em pausa', 'Pausar é bom para quando a vida pede outra prioridade.'],
  concluida: ['Nenhuma chegada ainda', 'Quando concluir uma meta, ela fica guardada aqui.'], todas: ['Nenhuma meta nesta área', 'Experimente outra área.'],
};
export function List({ filter, setFilter }: { filter: Filter; setFilter: (f: Filter) => void }) {
  const goals = useCollection('goals'); const T = toDay(useNow());
  const areas = AREAS.filter((a) => goals.some((g) => g.area === a.id)); const area = areas.some((a) => a.id === filter.area) ? filter.area : undefined;
  const shown = useMemo(() => sortGoals(goals.filter((g) => (filter.status === 'todas' || g.status === filter.status) && (!area || g.area === area)), T), [goals, filter.status, area, T]);
  if (!goals.length) return <Page title="Metas"><div className="mt-start"><Empty title="Aonde você quer chegar?" action={<Button icon={Plus} onClick={() => go('metas/nova')}>Criar meta</Button>}>Divida um objetivo grande em etapas e acompanhe a subida.</Empty>
    <div><h2>Comece por um modelo</h2><Templates onPick={(id) => go(`metas/nova/${id}`)} /></div></div></Page>;
  const count = (s: Goal['status']) => goals.filter((g) => g.status === s).length;
  const lead = shown[0]?.status === 'ativa' ? shown[0] : undefined; const rest = lead ? shown.slice(1) : shown;
  return <Page title="Metas" actions={<Button icon={Plus} onClick={() => go('metas/nova')}>Nova meta</Button>}>
    <div className="mt-filters">
      <Segmented label="Situação" value={filter.status} onChange={(status) => setFilter({ ...filter, status })} options={[{ value: 'ativa', label: `Ativas ${count('ativa')}` }, { value: 'pausada', label: `Pausadas ${count('pausada')}` }, { value: 'concluida', label: `Feitas ${count('concluida')}` }, { value: 'todas', label: 'Todas' }]} />
      {areas.length > 1 && <div className="hscroll" role="group" aria-label="Área">{areas.map((a) => <Chip key={a.id} tone={a.tone} active={area === a.id} onClick={() => setFilter({ ...filter, area: area === a.id ? undefined : a.id })}>{a.label}</Chip>)}</div>}
    </div>
    {!shown.length && <Empty title={area ? 'Nenhuma meta com esses filtros' : NONE[filter.status][0]} action={area ? <Button variant="soft" onClick={() => setFilter({ status: 'todas' })}>Limpar filtros</Button> : undefined}>{area ? 'Experimente outra área ou situação.' : NONE[filter.status][1]}</Empty>}
    <div className={cx('mt-list', lead && rest.length > 0 && 'has-both')}>
      {lead && <Lead goal={lead} T={T} />}
      {rest.length > 0 && <ul className="mt-rows">{rest.map((g) => <Row key={g.id} goal={g} T={T} />)}</ul>}
    </div>
  </Page>;
}
function Lead({ goal: g, T }: { goal: Goal; T: string }) {
  const p = progressOf(g); const pace = paceOf(g, T); const next = g.milestones.find((s) => !s.done);
  return <article className={cx('mt-lead', `tone-${g.tone}`)}>
    <a className="mt-band" href={`#metas/${g.id}`}>
      <div className="mt-band-text"><h2>{g.title}</h2><p className="mt-meta"><PaceTag pace={pace} /><span>{deadlineText(g, T)}</span></p></div>
      <strong className="mt-pct num">{pct(p.total)}<small>%</small></strong>
      <Trail big seed={g.id} steps={g.milestones} numeric={hasNumber(g)} progress={p.total} expected={pace.expected} />
    </a>
    {next ? <div className="mt-next"><Check checked={false} tone={g.tone} label={`Concluir etapa: ${next.text}`} onChange={() => toggleStep(g.id, next.id)} /><p><small>Próxima etapa{next.due && `, ${relDay(next.due).toLowerCase()}`}</small>{next.text}</p></div>
      : hasNumber(g) && p.total < 1 ? <div className="mt-next"><p><small>Você está em</small>{amount(g.current ?? 0, g.unit)} de {amount(g.target!, g.unit)}</p><Stepper goal={g} className="end" /></div>
      : <div className="mt-next"><p>{p.total >= 1 ? 'Você chegou ao topo.' : 'Esta subida ainda não tem etapas.'}</p><Button small className="end" variant={p.total >= 1 ? 'sun' : 'soft'} onClick={() => go(`metas/${g.id}`)}>{p.total >= 1 ? 'Ver e concluir' : 'Traçar o caminho'}</Button></div>}
  </article>;
}
function Row({ goal: g, T }: { goal: Goal; T: string }) {
  const p = progressOf(g); const pace = paceOf(g, T); const total = g.status === 'concluida' ? 1 : p.total;
  return <li><a className={cx('mt-row', `tone-${g.tone}`, `is-${g.status}`)} href={`#metas/${g.id}`}>
    <div className="mt-row-head"><h3>{g.title}</h3><strong className="num">{pct(total)}%</strong></div>
    <p className="mt-meta"><PaceTag pace={pace} /><span>{g.status === 'concluida' ? deadlineText(g, T) : g.milestones.length ? `${p.done} de ${g.milestones.length} etapas` : hasNumber(g) ? `${amount(g.current ?? 0, g.unit)} de ${amount(g.target!, g.unit)}` : areaOf(g.area).label}</span></p>
    <Trail seed={g.id} steps={g.milestones} numeric={hasNumber(g)} progress={total} height={104} />
  </a></li>;
}
