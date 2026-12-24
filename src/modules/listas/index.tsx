import { useEffect, useMemo, useState } from 'react';
import { Check as CheckIcon, Plus } from 'lucide-react';
import { create, useCollection } from '@/lib/store';
import { plural } from '@/lib/dates';
import { go } from '@/lib/router';
import type { SimpleList } from '@/lib/types';
import { Button, cx, Empty, FieldGroup, IconButton, Segmented, Sheet, TitleInput, TonePicker } from '@/ui';
import { Detail } from './Detail';
import { KINDS, kindOf, loadUsed, TEMPLATES, toItem, topOrder } from './model';
import './listas.css';

export default function View({ param }: { param?: string }) {
  const all = useCollection('lists'); const [creating, setCreating] = useState(false);
  const lists = useMemo(() => [...all].sort((a, b) => a.order - b.order), [all]);
  const found = lists.find((l) => l.id === param); const shown = found ?? lists[0];
  useEffect(() => { void loadUsed(); }, []);
  useEffect(() => { if (param && !found) go('listas', true); }, [param, found]);
  useEffect(() => { if (param) scrollTo(0, 0); }, [param]);

  return <div className={cx('ls', found && 'ls-open', !lists.length && 'ls-none')}>
    <div className="ls-side">
      <header className="ls-side-head"><h1>Listas</h1>{lists.length > 0 && <IconButton icon={Plus} label="Nova lista" className="ls-new" onClick={() => setCreating(true)} />}</header>
      {lists.length ? <ul>{lists.map((l) => <Row key={l.id} list={l} current={l === shown} open={l === found} />)}</ul>
        : <Empty title="Nenhuma lista ainda" action={<Button icon={Plus} onClick={() => setCreating(true)}>Criar lista</Button>}>Mercado, mala, presentes. Comece do zero ou use um modelo pronto.</Empty>}
    </div>
    {shown && <Detail key={shown.id} list={shown} all={lists} />}
    {creating && <NewList onClose={() => setCreating(false)} />}
  </div>;
}

function Row({ list: l, current, open }: { list: SimpleList; current: boolean; open: boolean }) {
  const pend = l.items.filter((i) => !i.done); const all = l.items.length > 0 && !pend.length;
  const sub = !l.items.length ? 'Lista vazia' : all ? 'Tudo pronto' : pend.slice(0, 4).map((i) => i.text).join(', ');
  return <li><a href={`#listas/${encodeURIComponent(l.id)}`} className={cx('ls-row', `tone-${l.tone}`, current && 'is-current')} aria-current={open ? 'true' : undefined}>
    <span className={cx('ls-count num', all && 'is-all')}>{all ? <CheckIcon size={26} strokeWidth={3} aria-label="Completa" /> : <>{pend.length}<span className="sr"> {pend.length === 1 ? 'pendente' : 'pendentes'}</span></>}</span>
    <span className="grow"><b className="trunc">{l.name}</b><small className="trunc">{sub}</small></span>
  </a></li>;
}

function NewList({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState(''); const [kind, setKind] = useState<SimpleList['kind']>('compras'); const [tone, setTone] = useState(KINDS[0].tone); const [tpl, setTpl] = useState('');
  const pick = (id: string) => { const t = TEMPLATES.find((x) => x.id === id)!; if (tpl === id) { setTpl(''); if (name === t.name) setName(''); return; } setTpl(id); if (!name || TEMPLATES.some((x) => x.name === name)) setName(t.name); setKind(t.kind); setTone(t.tone); };
  const save = () => {
    const items = (TEMPLATES.find((t) => t.id === tpl)?.items ?? []).map((i) => toItem(i, kind));
    const doc = create('lists', { name: name.trim() || kindOf(kind).label, kind, tone, items, order: topOrder() }); onClose(); go(`listas/${doc.id}`);
  };
  return <Sheet open onClose={onClose} onSubmit={save} title="Nova lista" footer={<Button type="submit">Criar lista</Button>}>
    <TitleInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da lista" maxLength={80} />
    <FieldGroup label="Tipo" hint={kindOf(kind).hint}><Segmented label="Tipo" options={KINDS} value={kind} onChange={(k) => { setKind(k); setTone(kindOf(k).tone); }} /></FieldGroup>
    <FieldGroup label="Cor"><TonePicker value={tone} onChange={setTone} /></FieldGroup>
    <FieldGroup label="Começar de um modelo"><div className="ls-tpls">{TEMPLATES.map((t) => <button type="button" key={t.id} className={`tone-${t.tone}`} aria-pressed={tpl === t.id} onClick={() => pick(t.id)}><b>{t.name}</b><small>{plural(t.items.length, 'item', 'itens')}</small></button>)}</div></FieldGroup>
  </Sheet>;
}
