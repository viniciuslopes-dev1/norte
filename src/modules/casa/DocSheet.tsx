import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { create, getDoc, update } from '@/lib/store';
import type { DocItem } from '@/lib/types';
import { Button, Chip, Field, FieldGroup, Input, Select, Sheet, Textarea, TitleInput } from '@/ui';
import { KINDS, removeDoc } from './docs';

const WARN: [number, string][] = [[7, '1 semana antes'], [15, '15 dias antes'], [30, '1 mês antes'], [45, '45 dias antes'], [60, '2 meses antes'], [90, '3 meses antes'], [180, '6 meses antes']];
export function DocSheet({ id, kind, onClose }: { id?: string; kind: DocItem['kind']; onClose: () => void }) {
  const old = id ? getDoc('docs', id) : undefined;
  const [f, setF] = useState(() => ({ name: old?.name ?? '', kind: old?.kind ?? kind, expires: old?.expires ?? '', number: old?.number ?? '', where: old?.where ?? '', notes: old?.notes ?? '', warnDays: old?.warnDays ?? 30 }));
  const ok = !!f.name.trim();
  const save = () => {
    if (!ok) return; const t = (s: string) => s.trim() || undefined;
    const data = { name: f.name.trim(), kind: f.kind, warnDays: f.warnDays, expires: f.expires || undefined, number: t(f.number), where: t(f.where), notes: t(f.notes) };
    if (old) update('docs', old.id, data); else create('docs', data);
    onClose();
  };
  const warn = WARN.some(([d]) => d === f.warnDays) ? WARN : [...WARN, [f.warnDays, `${f.warnDays} dias antes`] as [number, string]].sort((a, b) => a[0] - b[0]);
  return <Sheet open title={old ? 'Editar documento' : 'Novo documento'} onClose={onClose} onSubmit={save} footer={<>
    {old && <Button variant="ghost" icon={Trash2} onClick={() => { removeDoc(old); onClose(); }}>Excluir</Button>}<Button type="submit" disabled={!ok}>Salvar documento</Button></>}>
    <TitleInput autoFocus={!old} placeholder="Nome do documento" value={f.name} maxLength={90} onChange={(e) => setF({ ...f, name: e.target.value })} />
    <FieldGroup label="Tipo"><div className="row wrap">{KINDS.map((k) => <Chip key={k.id} tone={k.tone} active={f.kind === k.id} onClick={() => setF({ ...f, kind: k.id })}><k.icon size={16} aria-hidden />{k.label}</Chip>)}</div></FieldGroup>
    <div className="grid2">
      <Field label="Vence em" hint="Em branco se não vence."><Input type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} /></Field>
      <Field label="Avisar"><Select value={f.warnDays} disabled={!f.expires} onChange={(e) => setF({ ...f, warnDays: Number(e.target.value) })}>{warn.map(([d, l]) => <option key={d} value={d}>{l}</option>)}</Select></Field>
    </div>
    <Field label="Número" hint="Fica escondido na lista. Não use este campo para senhas."><Input autoComplete="off" spellCheck={false} value={f.number} maxLength={80} placeholder="Registro, apólice ou nota fiscal" onChange={(e) => setF({ ...f, number: e.target.value })} /></Field>
    <Field label="Onde está guardado"><Input value={f.where} maxLength={80} placeholder="Pasta azul, gaveta do escritório" onChange={(e) => setF({ ...f, where: e.target.value })} /></Field>
    <Field label="Anotações"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
  </Sheet>;
}
