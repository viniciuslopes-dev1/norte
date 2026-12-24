/** Blocos do editor de compromisso: repetição, lembretes, pessoas e a pergunta de alcance numa série. */
import { ChevronRight, X } from 'lucide-react';
import { fmt, parse, relDay, today } from '@/lib/dates';
import { useCollection, useSettings } from '@/lib/store';
import type { Day, Recurrence } from '@/lib/types';
import { Chip, Field, FieldGroup, Input, Select, Sheet, WeekdayPicker } from '@/ui';
import { firstMatch, type Scope } from './editorSeries';

const UNIT = { daily: ['dia', 'dias'], weekly: ['semana', 'semanas'], monthly: ['mês', 'meses'], yearly: ['ano', 'anos'] } as const;
const isWeekdays = (r: Recurrence) => r.freq === 'weekly' && r.interval === 1 && r.byDay?.slice().sort().join('') === '12345';

export function RepeatFields({ rec, start, error, onChange }: { rec?: Recurrence; start: Day; error?: string; onChange: (r?: Recurrence) => void }) {
  const wd = start ? parse(start).getDay() : 1;
  const pick = (v: string) => {
    if (v === 'none') return onChange(undefined);
    const base = { interval: rec?.interval ?? 1, until: rec?.until };
    if (v === 'weekdays') return onChange({ ...base, freq: 'weekly', interval: 1, byDay: [1, 2, 3, 4, 5] });
    onChange({ ...base, freq: v as Recurrence['freq'], byDay: v === 'weekly' ? [wd] : undefined });
  };
  const first = rec && start && !error ? firstMatch(rec, start) : undefined;
  const hint = first && first !== start ? `A primeira vez será ${fmt(first, "EEEE, d 'de' MMMM")}.`
    : rec?.freq === 'monthly' && start && parse(start).getDate() > 28 ? 'Em mês mais curto, cai no último dia.' : undefined;
  return <div className="evt-repeat">
    <Field label="Repetição"><Select value={!rec ? 'none' : isWeekdays(rec) ? 'weekdays' : rec.freq} onChange={(e) => pick(e.target.value)}>
      <option value="none">Não repete</option><option value="daily">Diária</option><option value="weekdays">Dias de semana</option><option value="weekly">Semanal</option><option value="monthly">Mensal</option><option value="yearly">Anual</option>
    </Select></Field>
    {rec && <>
      {rec.freq === 'weekly' && <WeekdayPicker value={rec.byDay ?? [wd]} onChange={(d) => d.length && onChange({ ...rec, byDay: d })} />}
      <div className="evt-row">
        <Field label="A cada"><span className="evt-every"><Input type="number" inputMode="numeric" min={1} max={99} value={rec.interval || ''} onChange={(e) => onChange({ ...rec, interval: Math.min(99, Math.max(0, Math.floor(+e.target.value))) })} onBlur={() => rec.interval < 1 && onChange({ ...rec, interval: 1 })} />{UNIT[rec.freq][rec.interval === 1 ? 0 : 1]}</span></Field>
        <Field label="Até" error={error}><span className="evt-until"><Select aria-label="Quando a repetição acaba" value={rec.until === undefined ? 'sempre' : 'data'} onChange={(e) => onChange({ ...rec, until: e.target.value === 'data' ? defaultUntil(rec, start) : undefined })}><option value="sempre">Sem fim</option><option value="data">Até uma data</option></Select>
          {rec.until !== undefined && <Input type="date" aria-label="Último dia da repetição" min={start} value={rec.until} onChange={(e) => onChange({ ...rec, until: e.target.value })} />}</span></Field>
      </div>
      {hint && <span className="field-hint">{hint}</span>}
    </>}
  </div>;
}
/** Sugestão de fim: um mês (diária/semanal) ou um ano depois. */
function defaultUntil(r: Recurrence, start: Day): Day {
  if (!start) return '';
  const d = parse(start); if (r.freq === 'yearly') d.setFullYear(d.getFullYear() + 5); else if (r.freq === 'monthly') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 3);
  return fmt(d, 'yyyy-MM-dd');
}

const remLabel = (m: number, allDay: boolean) => m === 0 ? (allDay ? 'No dia' : 'Na hora') : m % 10080 === 0 ? `${m / 10080} sem antes` : m % 1440 === 0 ? `${m / 1440} ${m === 1440 ? 'dia' : 'dias'} antes` : m % 60 === 0 ? `${m / 60}h antes` : m > 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')} antes` : `${m} min antes`;
export function ReminderPicker({ value, allDay, onChange }: { value: number[]; allDay: boolean; onChange: (v: number[]) => void }) {
  const { notifications } = useSettings();
  const all = [...new Set([...(allDay ? [0, 1440, 2880, 10080] : [0, 5, 15, 30, 60, 120, 1440]), ...value])].sort((a, b) => a - b);
  return <FieldGroup label="Lembretes" hint={value.length && !notifications ? 'Os avisos estão desligados. Ligue em Ajustes para receber.' : undefined}>
    <div className="evt-chips">{all.map((m) => <Chip key={m} active={value.includes(m)} onClick={() => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m])}>{remLabel(m, allDay)}</Chip>)}</div>
  </FieldGroup>;
}

export function PeoplePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const people = useCollection('people'); if (!people.length) return null;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const few = people.length <= 6; const shown = few ? people : people.filter((p) => value.includes(p.id));
  return <FieldGroup label="Pessoas">
    {shown.length > 0 && <div className="evt-chips">{shown.map((p) => <Chip key={p.id} tone={p.tone} active={value.includes(p.id)} aria-label={few ? undefined : `Tirar ${p.name}`} onClick={() => toggle(p.id)}>{p.name}{!few && <X size={14} aria-hidden />}</Chip>)}</div>}
    {!few && <Select aria-label="Adicionar pessoa" value="" onChange={(e) => e.target.value && toggle(e.target.value)}><option value="">Adicionar pessoa</option>{people.filter((p) => !value.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}
  </FieldGroup>;
}

export interface ScopeAsk { mode: 'salvar' | 'excluir'; day: Day; first: boolean; ruleChanged: boolean; stops: boolean }
export function ScopeSheet({ ask, onPick, onClose }: { ask: ScopeAsk | null; onPick: (s: Scope) => void; onClose: () => void }) {
  if (!ask) return null;
  const { mode, day, first, ruleChanged, stops } = ask; const del = mode === 'excluir';
  const when = fmt(day, day.slice(0, 4) === today().slice(0, 4) ? "EEEE, d 'de' MMMM" : "d 'de' MMMM 'de' yyyy"); const rel = relDay(day);
  const opts = ([
    // mudar a repetição não faz sentido para um dia só
    !ruleChanged && { id: 'este', label: 'Só este dia', sub: `${['Hoje', 'Amanhã', 'Ontem'].includes(rel) ? `${rel}, ${fmt(day, "d 'de' MMMM")}` : when[0].toUpperCase() + when.slice(1)}. Os outros ficam como estão.` },
    !first && { id: 'proximos', label: 'Este e os próximos', sub: 'O que já passou antes deste dia não muda.' },
    { id: 'todos', label: 'Todos', sub: del ? 'A série inteira, inclusive os dias passados.' : stops ? 'Para de repetir: da série inteira sobra só este dia.' : 'A série inteira, inclusive os dias passados.' },
  ] as ({ id: Scope; label: string; sub: string } | false)[]).filter((o) => !!o);
  return <Sheet open onClose={onClose} title={del ? 'Excluir quais dias?' : 'Aplicar a mudança em quais dias?'}>
    <div className={del ? 'evt-scope is-del' : 'evt-scope'}>{opts.map((o) => <button type="button" key={o.id} onClick={() => onPick(o.id)}><span><b>{o.label}</b><small>{o.sub}</small></span><ChevronRight size={20} aria-hidden /></button>)}</div>
  </Sheet>;
}
