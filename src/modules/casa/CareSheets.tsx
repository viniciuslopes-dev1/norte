import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { fold, plural, today } from '@/lib/dates';
import { getAll, getDoc, useCollection } from '@/lib/store';
import { Button, Check, Chip, Field, FieldGroup, Input, Select, Sheet, Textarea, TitleInput, Toggle } from '@/ui';
import { addTips, doneOn, every, everyCap, removeCare, saveCare, splitEvery, TIPS, ZONES, zoneOf, type Filter, type Unit } from './care';

const PRESETS = [7, 14, 30, 90, 180, 365];
const OTHER = '\u0000outro';
export function CareSheet({ id, room, onClose }: { id?: string; room: string; onClose: () => void }) {
  const old = id ? getDoc('homeTasks', id) : undefined;
  const [f, setF] = useState(() => ({ name: old?.name ?? '', room: old ? old.room ?? '' : room, last: (old && doneOn(old)) ?? '', notes: old?.notes ?? '' }));
  const [freq, setFreq] = useState(() => { const s = splitEvery(old?.everyDays ?? 30); return { n: String(s.n), unit: s.unit }; });
  const [other, setOther] = useState(false);
  const rooms = useMemo(() => [...new Set([...ZONES.map((z) => z.label), ...getAll('homeTasks').map((h) => h.room ?? ''), f.room])].filter(Boolean), []);
  const days = Math.min(3650, (parseInt(freq.n, 10) || 0) * freq.unit); const ok = !!f.name.trim() && days > 0;
  const save = () => { if (!ok) return; saveCare(old?.id, { ...f, everyDays: days }); onClose(); };
  return <Sheet open title={old ? 'Editar cuidado' : 'Novo cuidado'} onClose={onClose} onSubmit={save} footer={<>
    {old && <Button variant="ghost" icon={Trash2} onClick={() => { removeCare(old); onClose(); }}>Excluir</Button>}<Button type="submit" disabled={!ok}>Salvar cuidado</Button></>}>
    <TitleInput autoFocus={!old} placeholder="O que precisa de cuidado?" value={f.name} maxLength={90} onChange={(e) => setF({ ...f, name: e.target.value })} />
    <Field label="Cômodo"><Select value={other ? OTHER : f.room} onChange={(e) => { const v = e.target.value; setOther(v === OTHER); setF({ ...f, room: v === OTHER ? '' : v }); }}>
      <option value="">Casa toda</option>{rooms.map((r) => <option key={r}>{r}</option>)}<option value={OTHER}>Outro cômodo</option></Select></Field>
    {other && <Field label="Nome do cômodo"><Input autoFocus value={f.room} maxLength={40} placeholder="Quarto das crianças" onChange={(e) => setF({ ...f, room: e.target.value })} /></Field>}
    <FieldGroup label="De quanto em quanto tempo" hint={days ? `Vai voltar ${every(days)}.` : 'Informe um número maior que zero.'}>
      <div className="row wrap">{PRESETS.map((d) => <Chip key={d} active={days === d} onClick={() => { const s = splitEvery(d); setFreq({ n: String(s.n), unit: s.unit }); }}>{everyCap(d)}</Chip>)}</div>
      <div className="casa-freq"><span>A cada</span><Input inputMode="numeric" aria-label="Quantidade" value={freq.n} onChange={(e) => setFreq({ ...freq, n: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        <Select aria-label="Unidade" value={freq.unit} onChange={(e) => setFreq({ ...freq, unit: Number(e.target.value) as Unit })}><option value={1}>dias</option><option value={7}>semanas</option><option value={30}>meses</option><option value={365}>anos</option></Select></div>
    </FieldGroup>
    <Field label="Última vez que foi feito" hint="Em branco, começa hoje."><Input type="date" max={today()} value={f.last} onChange={(e) => setF({ ...f, last: e.target.value })} /></Field>
    <Field label="Anotações"><Textarea value={f.notes} placeholder="Modelo da peça, telefone do técnico, onde comprar" onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
  </Sheet>;
}

const tipKey = (t: { name: string; zone: string }) => `${t.zone}/${fold(t.name)}`;
export function TipsSheet({ zone, onClose }: { zone: Filter; onClose: () => void }) {
  const have = useCollection('homeTasks'); const [room, setRoom] = useState<Filter>(zone === 'geral' ? null : zone); const [spread, setSpread] = useState(true);
  const free = useMemo(() => { const names = new Set(have.map((h) => tipKey({ name: h.name, zone: zoneOf(h.room) }))); return TIPS.filter((t) => !names.has(tipKey(t))); }, [have]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(room ? free.filter((t) => t.zone === room).map(tipKey) : []));
  const flip = (k: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(k)) n.add(k); return n; });
  const zones = ZONES.filter((z) => !room || z.id === room); const chosen = free.filter((t) => picked.has(tipKey(t)));
  return <Sheet open title="Sugestões de cuidados" onClose={onClose} footer={<Button disabled={!chosen.length} onClick={() => { addTips(chosen, spread); onClose(); }}>{chosen.length ? `Adicionar ${plural(chosen.length, 'cuidado', 'cuidados')}` : 'Escolha ao menos um'}</Button>}>
    <div className="casa-tipzones"><Chip active={!room} onClick={() => setRoom(null)}>Todos</Chip>{ZONES.map((z) => <Chip key={z.id} active={room === z.id} onClick={() => setRoom(z.id)}>{z.label}</Chip>)}</div>
    {zones.map((z) => { const items = free.filter((t) => t.zone === z.id); const full = items.length > 0 && items.every((t) => picked.has(tipKey(t))); return <section key={z.id}>
      <div className="row casa-tiphead"><h3>{z.label}</h3>{items.length > 0 && <Button small variant="ghost" className="end" onClick={() => setPicked((p) => { const n = new Set(p); items.forEach((t) => (full ? n.delete(tipKey(t)) : n.add(tipKey(t)))); return n; })}>{full ? 'Tirar todos' : 'Marcar todos'}</Button>}</div>
      {items.length ? <ul className="items">{items.map((t) => { const k = tipKey(t); return <li key={k} className="item casa-tip" onClick={() => flip(k)}><Check checked={picked.has(k)} onChange={() => flip(k)} label={t.name} /><span className="item-main"><span className="item-title">{t.name}</span><span className="item-sub" style={{ display: 'block' }}>{everyCap(t.days)}</span></span></li>; })}</ul>
        : <p className="muted small">Você já tem todas as sugestões daqui.</p>}
    </section>; })}
    <Toggle label="Espalhar o começo" hint="O primeiro fica para hoje, os outros entram aos poucos." checked={spread} onChange={setSpread} />
  </Sheet>;
}
