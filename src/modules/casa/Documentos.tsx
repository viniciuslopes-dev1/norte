import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Copy, Eye, EyeOff, LockKeyhole, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { addMonths } from 'date-fns';
import { openTask } from '@/app/overlay';
import { cap, fmt, parse, plural, toDay, useNow } from '@/lib/dates';
import { useCollection } from '@/lib/store';
import type { DocItem } from '@/lib/types';
import { Button, Chip, cx, Empty, IconButton, Menu, Section, toast } from '@/ui';
import { DocSheet } from './DocSheet';
import { createRenewal, expiresText, kindOf, KINDS, removeDoc, renewId, stateOf } from './docs';

export default function Documentos({ adding, onAdding }: { adding: boolean; onAdding: (v: boolean) => void }) {
  const all = useCollection('docs'); const tasks = useCollection('tasks'); const day = toDay(useNow());
  const [editing, setEditing] = useState<string>(); const [kind, setKind] = useState<DocItem['kind'] | null>(null); const [month, setMonth] = useState<string | null>(null);
  const renewals = useMemo(() => new Set(tasks.filter((t) => t.id.startsWith('renovar-')).map((t) => t.id)), [tasks]);
  const sorted = useMemo(() => [...all].sort((a, b) => (a.expires ?? '9').localeCompare(b.expires ?? '9') || a.name.localeCompare(b.name)), [all]);
  const kinds = KINDS.filter((k) => all.some((d) => d.kind === k.id));
  const activeKind = kinds.some((k) => k.id === kind) ? kind : null;
  const list = sorted.filter((d) => (!activeKind || d.kind === activeKind) && (!month || (d.expires?.startsWith(month) && d.expires >= day)));
  const pick = (s: ReturnType<typeof stateOf>) => list.filter((d) => stateOf(d) === s);
  const group = (title: string, items: DocItem[], cls?: string) => items.length > 0 && <Section className={cls} title={<>{title} <span className="casa-n num">{items.length}</span></>}>
    <ul className="items">{items.map((d) => <DocRow key={`${d.id}/${d.number}`} d={d} hasTask={renewals.has(renewId(d))} onEdit={() => setEditing(d.id)} />)}</ul></Section>;
  const late = pick('vencido'), soon = pick('logo'), ok = pick('ok'), free = pick('livre');

  return <div className="casa-docs">
    {all.length > 0 ? <>
      <Year docs={sorted} day={day} value={month} onPick={setMonth} />
      {(kinds.length > 1 || month) && <div className="hscroll casa-kinds">
        {month && <Chip active onClick={() => setMonth(null)}>{cap(fmt(`${month}-01`, 'MMMM'))}<X size={15} aria-label="limpar mês" /></Chip>}
        {kinds.length > 1 && <><Chip active={!activeKind} onClick={() => setKind(null)}>Todos</Chip>{kinds.map((k) => <Chip key={k.id} tone={k.tone} active={activeKind === k.id} onClick={() => setKind(activeKind === k.id ? null : k.id)}>{k.many}</Chip>)}</>}
      </div>}
      {!list.length && <p className="casa-calm">Nada com esse filtro.</p>}
      <div className={cx('casa-doccols', !!(late.length + soon.length) && !!(ok.length + free.length) && 'is-two')}>
        {late.length + soon.length > 0 && <div>{group('Vencidos', late, 'casa-late')}{group('Renovar logo', soon)}</div>}
        {ok.length + free.length > 0 && <div>{group('Em dia', ok)}{group('Sem vencimento', free)}</div>}
      </div>
    </> : <Empty title="Nunca mais descobrir que venceu" action={<Button icon={Plus} onClick={() => onAdding(true)}>Guardar documento</Button>}>CNH, passaporte, garantia da geladeira, seguro. Anote o vencimento e onde está, e o aviso chega antes.</Empty>}
    <p className="casa-safe"><LockKeyhole size={16} aria-hidden />Aqui não se guardam senhas. Para elas, use um gerenciador de senhas.</p>
    {(adding || editing) && <DocSheet id={editing} kind={activeKind ?? 'documento'} onClose={() => { setEditing(undefined); onAdding(false); }} />}
  </div>;
}

/** Doze meses, um bloco por vencimento. Tocar no mês filtra a lista. */
function Year({ docs, day, value, onPick }: { docs: DocItem[]; day: string; value: string | null; onPick: (m: string | null) => void }) {
  const thisMonth = day.slice(0, 7);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => { const id = toDay(addMonths(parse(`${thisMonth}-01`), i)).slice(0, 7); return { id, docs: docs.filter((d) => d.expires?.startsWith(id) && d.expires >= day) }; }), [docs, day, thisMonth]);
  const n = months.reduce((s, m) => s + m.docs.length, 0); const next = months.find((m) => m.docs.length)?.docs[0];
  return <section className="casa-year" aria-label="Vencimentos dos próximos 12 meses">
    <div className="casa-status"><h2>{n ? `${plural(n, 'vencimento', 'vencimentos')} em 12 meses` : 'Nenhum vencimento em 12 meses'}</h2>{next && <p>O próximo é {next.name}, {fmt(next.expires!, "d 'de' MMMM")}.</p>}</div>
    <ol>{months.map((m, i) => <li key={m.id}><button type="button" disabled={!m.docs.length} aria-pressed={value === m.id} onClick={() => onPick(value === m.id ? null : m.id)} aria-label={`${fmt(`${m.id}-01`, "MMMM 'de' yyyy")}: ${m.docs.length ? m.docs.map((d) => d.name).join(', ') : 'nada vence'}`}>
      <span className="casa-stack">{m.docs.length > 4 && <span className="casa-more num">+{m.docs.length - 3}</span>}{m.docs.slice(0, m.docs.length > 4 ? 3 : 4).map((d) => { const k = kindOf(d); return <span key={d.id} className={`casa-block tone-${k.tone}`}><k.icon size={16} aria-hidden /><span>{d.name}</span></span>; })}</span>
      <span className={cx('casa-month', !i && 'is-now')}>{fmt(`${m.id}-01`, 'MMM').replace('.', '')}</span>
    </button></li>)}</ol>
  </section>;
}

function DocRow({ d, hasTask, onEdit }: { d: DocItem; hasTask: boolean; onEdit: () => void }) {
  const k = kindOf(d); const s = stateOf(d); const urgent = s === 'vencido' || s === 'logo';
  const renew = () => (hasTask ? openTask({ id: renewId(d) }) : createRenewal(d)); const renewLabel = hasTask ? 'Abrir tarefa' : 'Criar tarefa para renovar';
  return <li className={cx('item casa-doc', `tone-${k.tone}`)}>
    <span className="casa-ico" title={k.label}><k.icon size={20} aria-label={k.label} /></span>
    <div className="item-main">
      <button type="button" className="casa-open" onClick={onEdit}><span className="item-title">{d.name}</span><span className="item-sub">{expiresText(d)}</span></button>
      {(d.where || d.number) && <div className="casa-meta">{d.where && <span><MapPin size={15} aria-label="Guardado em" />{d.where}</span>}{d.number && <Secret name={d.name} value={d.number} />}</div>}
      {urgent && <Button small variant={s === 'vencido' ? 'primary' : 'soft'} icon={CalendarCheck} onClick={renew}>{renewLabel}</Button>}
    </div>
    <Menu label={`Opções de ${d.name}`} items={[!urgent && !!d.expires && { label: renewLabel, icon: CalendarCheck, onClick: renew }, { label: 'Editar', icon: Pencil, onClick: onEdit }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => removeDoc(d) }]} />
  </li>;
}

/** Número escondido; volta a se esconder sozinho. */
function Secret({ name, value }: { name: string; value: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => { if (!show) return; const t = setTimeout(() => setShow(false), 30_000); return () => clearTimeout(t); }, [show]);
  const copy = () => { const fail = () => toast('Não deu para copiar. Selecione o número e copie à mão.'); if (!navigator.clipboard) fail(); else navigator.clipboard.writeText(value).then(() => toast('Número copiado'), fail); };
  return <span className="casa-secret">
    <button type="button" aria-expanded={show} aria-label={show ? `Esconder número de ${name}` : `Mostrar número de ${name}`} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}{!show && <span className="num">••••{value.length > 6 ? value.slice(-3) : ''}</span>}</button>
    {show && <><span className="num casa-value">{value}</span><IconButton small icon={Copy} label={`Copiar número de ${name}`} onClick={copy} /></>}
  </span>;
}
