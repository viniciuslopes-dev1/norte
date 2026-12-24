import { useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowLeft, Copy, Eraser, GripVertical, ListPlus, Luggage, Pencil, Plus, Share, ShoppingCart, Trash2, Undo2 } from 'lucide-react';
import { remove, update } from '@/lib/store';
import { plural } from '@/lib/dates';
import { go } from '@/lib/router';
import type { ListItem, SimpleList } from '@/lib/types';
import { Button, Check, cx, Empty, Field, FieldGroup, IconButton, Input, Menu, Segmented, Select, Sheet, Textarea, TitleInput, toast, TonePicker } from '@/ui';
import { addLines, clearDone, dropItems, duplicate, groupItems, KINDS, kindOf, moveItem, patchItem, remember, secOf, share, splitLines, suggestions, uncheckAll } from './model';
import { SECTIONS } from './sections';
import { Market } from './Market';

type Drop = { target: string; after: boolean };

export function Detail({ list, all }: { list: SimpleList; all: SimpleList[] }) {
  const [sheet, setSheet] = useState<'edit' | 'many' | 'market' | null>(null); const [editing, setEditing] = useState<string>();
  const [drag, setDrag] = useState<{ id: string; drop?: Drop } | null>(null); const dragRef = useRef(drag); const root = useRef<HTMLElement>(null);
  const k = kindOf(list.kind); const shop = list.kind === 'compras';
  const { groups, pend, done } = useMemo(() => { const p = list.items.filter((i) => !i.done); return { groups: groupItems(list, p), pend: p.length, done: list.items.filter((i) => i.done) }; }, [list]);
  const total = list.items.length; const complete = total > 0 && !pend; const item = list.items.find((i) => i.id === editing);

  const move = (id: string, d: Drop) => update('lists', list.id, (l) => ({ items: moveItem(l.items, id, d.target, d.after, shop) }));
  const set = (d: typeof drag) => { dragRef.current = d; setDrag(d); };
  const handle = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); set({ id }); },
    onPointerMove: (e: PointerEvent) => {
      if (!dragRef.current) return;
      if (e.clientY < 90) scrollBy(0, -12); else if (e.clientY > innerHeight - 110) scrollBy(0, 12);
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-item]');
      if (!el || !root.current?.contains(el)) return;
      const r = el.getBoundingClientRect(); const target = el.dataset.item!;
      set({ id, drop: target === id ? undefined : { target, after: e.clientY > r.top + r.height / 2 } });
    },
    onPointerUp: () => { const d = dragRef.current; set(null); if (d?.drop) move(d.id, d.drop); },
    onPointerCancel: () => set(null),
    onKeyDown: (e: KeyboardEvent) => {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!step) return; e.preventDefault();
      const flat = groups.flatMap((g) => g.items); const at = flat.findIndex((i) => i.id === id); const to = flat[at + step]; if (!to) return;
      // na borda da seção, o item entra na vizinha em vez de pular o primeiro dela
      const crosses = shop && secOf(to) !== secOf(flat[at]);
      move(id, { target: to.id, after: crosses ? step < 0 : step > 0 });
      requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"] .ls-grip`)?.focus());
    },
  });
  const destroy = () => { const undo = remove('lists', list.id); go('listas', true); toast('Lista excluída', { label: 'Desfazer', run: undo }); };
  const row = (i: ListItem) => <li key={i.id} data-item={i.done ? undefined : i.id} className={cx('ls-item', i.done && 'is-done', drag?.id === i.id && 'is-drag', drag?.drop?.target === i.id && (drag.drop.after ? 'drop-after' : 'drop-before'))}>
    <Check checked={i.done} label={i.text} onChange={() => patchItem(list.id, i.id, { done: !i.done })} />
    <button type="button" className="ls-text" aria-label={`Editar ${i.text}`} onClick={() => setEditing(i.id)}><span className="item-title">{i.text}</span>{i.qty && <span className="ls-qty num">{i.qty}</span>}</button>
    {!i.done && total > 1 && <button type="button" className="ls-grip" aria-label={`Mover ${i.text}. Arraste ou use as setas`} {...handle(i.id)}><GripVertical size={18} aria-hidden /></button>}
  </li>;

  return <section ref={root} className={cx('ls-main', `tone-${list.tone}`)} aria-label={list.name}>
    <header className={cx('ls-band', complete && 'is-complete')}>
      <div className="ls-band-top"><IconButton icon={ArrowLeft} label="Voltar para as listas" className="ls-back" onClick={() => go('listas')} /><span className="grow" />
        <IconButton icon={Share} label="Compartilhar" disabled={!total} onClick={() => share(list)} />
        <Menu small={false} items={[
          { label: 'Editar lista', icon: Pencil, onClick: () => setSheet('edit') },
          { label: 'Adicionar vários', icon: ListPlus, onClick: () => setSheet('many') },
          done.length > 0 && { label: 'Desmarcar todos', icon: Undo2, onClick: () => uncheckAll(list.id) },
          done.length > 0 && { label: 'Limpar marcados', icon: Eraser, onClick: () => clearDone(list.id) },
          { label: 'Duplicar', icon: Copy, onClick: () => { const c = duplicate(list); go(`listas/${c.id}`); toast('Lista duplicada'); } },
          { label: 'Excluir lista', icon: Trash2, danger: true, onClick: destroy }]} /></div>
      <h2>{list.name}</h2>
      <div className="ls-band-foot"><p>{!total ? 'Pronta para o primeiro item' : complete ? 'Tudo pronto' : `${pend === 1 ? 'Falta' : 'Faltam'} ${pend} de ${total}`}</p>
        {list.kind !== 'livre' && pend > 0 && <button type="button" className="ls-go" onClick={() => setSheet('market')}>{shop ? <ShoppingCart size={19} aria-hidden /> : <Luggage size={19} aria-hidden />}{shop ? 'Modo mercado' : 'Fazer a mala'}</button>}</div>
      {total > 0 && <i className="ls-band-bar" style={{ width: `${(done.length / total) * 100}%` }} aria-hidden />}
    </header>
    <div className="ls-body">
      <AddBar list={list} all={all} onMany={() => setSheet('many')} />
      {!total && <Empty title="Lista vazia">{shop ? 'Digite "2 kg arroz" e o item já vai para a seção certa, com a quantidade.' : 'Escreva acima e aperte Enter. Dá para colar um texto com várias linhas.'}</Empty>}
      {groups.length > 0 && <div className={cx('ls-groups', pend > 7 && 'is-cols')}>{groups.map((g) => <div key={g.name} className="ls-group">{g.name && <h3>{g.name}</h3>}<ul>{g.items.map(row)}</ul></div>)}</div>}
      {done.length > 0 && <div className="ls-done"><div className="ls-done-head"><h3>{k.done} <span className="num">{done.length}</span></h3><Button small variant="ghost" onClick={() => uncheckAll(list.id)}>Desmarcar</Button><Button small variant="ghost" onClick={() => clearDone(list.id)}>Limpar</Button></div><ul>{done.map(row)}</ul></div>}
    </div>
    {sheet === 'edit' && <ListEditor list={list} onClose={() => setSheet(null)} />}
    {sheet === 'many' && <Many list={list} onClose={() => setSheet(null)} />}
    {sheet === 'market' && <Market list={list} onClose={() => setSheet(null)} />}
    {item && <ItemEditor key={item.id} list={list} item={item} onClose={() => setEditing(undefined)} />}
  </section>;
}

function AddBar({ list, all, onMany }: { list: SimpleList; all: SimpleList[]; onMany: () => void }) {
  const [v, setV] = useState(''); const ref = useRef<HTMLInputElement>(null); const shop = list.kind === 'compras';
  const hints = useMemo(() => (shop ? suggestions(list, all, v) : []), [shop, list, all, v]);
  const submit = (e: FormEvent) => { e.preventDefault(); if (v.trim()) { addLines(list.id, [v]); setV(''); } ref.current?.focus(); };
  const paste = (e: ClipboardEvent) => { const lines = splitLines(e.clipboardData.getData('text')); if (lines.length > 1) { e.preventDefault(); addLines(list.id, lines); } };
  return <div className="ls-add">
    <form onSubmit={submit}><input ref={ref} className="input" value={v} onChange={(e) => setV(e.target.value)} onPaste={paste} enterKeyHint="done" autoComplete="off" aria-label="Novo item" placeholder={shop ? 'Adicionar, ex.: 2 kg arroz' : 'Adicionar item'} />
      {v.trim() ? <button type="submit" className="ls-add-btn" aria-label="Adicionar item"><Plus size={22} aria-hidden /></button> : <IconButton icon={ListPlus} label="Adicionar vários" onClick={onMany} />}</form>
    {hints.length > 0 && <div className="ls-hints" role="group" aria-label="Itens que você costuma usar">{hints.map((h) => <button type="button" className="chip" key={h} onClick={() => { addLines(list.id, [h]); setV(''); }}><Plus size={15} aria-hidden />{h}</button>)}</div>}
  </div>;
}

function Many({ list, onClose }: { list: SimpleList; onClose: () => void }) {
  const [t, setT] = useState(''); const lines = splitLines(t);
  return <Sheet open onClose={onClose} title="Adicionar vários" onSubmit={() => { if (lines.length) { addLines(list.id, lines); onClose(); } }} footer={<Button type="submit" disabled={!lines.length}>{lines.length ? `Adicionar ${plural(lines.length, 'item', 'itens')}` : 'Adicionar itens'}</Button>}>
    <Field label="Um item por linha" hint="Pode colar de uma conversa ou de uma nota."><Textarea autoFocus rows={9} value={t} onChange={(e) => setT(e.target.value)} placeholder={list.kind === 'compras' ? '2 kg arroz\nleite 3\npão' : 'Primeiro item\nSegundo item'} /></Field>
  </Sheet>;
}

function ListEditor({ list, onClose }: { list: SimpleList; onClose: () => void }) {
  const [name, setName] = useState(list.name); const [kind, setKind] = useState(list.kind); const [tone, setTone] = useState(list.tone);
  return <Sheet open onClose={onClose} title="Editar lista" onSubmit={() => { update('lists', list.id, { name: name.trim() || list.name, kind, tone }); onClose(); }} footer={<Button type="submit">Salvar lista</Button>}>
    <TitleInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da lista" maxLength={80} />
    <FieldGroup label="Tipo" hint={kindOf(kind).hint}><Segmented label="Tipo" options={KINDS} value={kind} onChange={setKind} /></FieldGroup>
    <FieldGroup label="Cor"><TonePicker value={tone} onChange={setTone} /></FieldGroup>
  </Sheet>;
}

function ItemEditor({ list, item, onClose }: { list: SimpleList; item: ListItem; onClose: () => void }) {
  const [text, setText] = useState(item.text); const [qty, setQty] = useState(item.qty ?? ''); const [section, setSection] = useState(secOf(item)); const shop = list.kind === 'compras';
  const save = () => { const p = { text: text.trim() || item.text, qty: qty.trim() || undefined, ...(shop && { section }) }; patchItem(list.id, item.id, p); if (shop) remember([{ ...item, ...p }]); onClose(); };
  return <Sheet open onClose={onClose} title="Editar item" onSubmit={save} footer={<><Button variant="danger" icon={Trash2} onClick={() => { onClose(); dropItems(list.id, (i) => i.id === item.id, () => 'Item excluído'); }}>Excluir</Button><Button type="submit">Salvar item</Button></>}>
    <TitleInput autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Nome do item" />
    <div className="grid2"><Field label="Quantidade"><Input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="2 kg" /></Field>
      {shop && <Field label="Seção"><Select value={section} onChange={(e) => setSection(e.target.value)}>{[...new Set([...SECTIONS, section])].map((s) => <option key={s}>{s}</option>)}</Select></Field>}</div>
  </Sheet>;
}
