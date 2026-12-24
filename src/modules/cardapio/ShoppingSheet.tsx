import { useMemo, useState } from 'react';
import { Button, Field, Input, Select, Sheet, Toggle, Check, cx, toast } from '@/ui';
import { plural, today } from '@/lib/dates';
import { create, getDoc, remove, uid, update, useCollection } from '@/lib/store';
import type { Day, ListItem } from '@/lib/types';
import { parseItem } from '@/modules/listas/sections';
import { mergeLines, nameKey } from './ingredients';

/** Junta ingredientes (da semana, ou os `lines` de uma receita) e manda para uma lista de compras. */
export function ShoppingSheet({ days, lines, onClose }: { days?: Day[]; lines?: string[]; onClose: () => void }) {
  const meals = useCollection('meals'); const recipes = useCollection('recipes'); const allLists = useCollection('lists');
  const lists = useMemo(() => allLists.filter((l) => l.kind === 'compras').sort((a, b) => a.order - b.order), [allLists]);
  const now = today(); const canTrim = !!days && days[0] < now && days[6] >= now;
  const [ahead, setAhead] = useState(true); const [target, setTarget] = useState(lists[0]?.id ?? ''); const [name, setName] = useState('Compras da semana');
  const [off, setOff] = useState<Set<string>>(new Set());
  const list = lists.find((l) => l.id === target);
  const items = useMemo(() => mergeLines(lines ?? meals.filter((m) => days!.includes(m.day) && (!canTrim || !ahead || m.day >= now)).flatMap((m) => recipes.find((r) => r.id === m.recipeId)?.ingredients ?? [])), [lines, meals, recipes, days, canTrim, ahead, now]);
  const pending = useMemo(() => new Set(list?.items.filter((i) => !i.done).map((i) => nameKey(i.text))), [list]);
  const has = (key: string) => pending.has(key.split('|')[0]);
  const send = items.filter((i) => !has(i.key) && !off.has(i.key));
  const save = () => {
    if (!send.length) return;
    const added: ListItem[] = send.map((i) => ({ id: uid(), text: i.text, qty: i.qty, section: parseItem(i.text).section, done: false }));
    const ids = new Set(added.map((i) => i.id)); let undo: () => void;
    if (list) { update('lists', list.id, (l) => ({ items: [...l.items, ...added] })); undo = () => { if (getDoc('lists', list.id)) update('lists', list.id, (l) => ({ items: l.items.filter((i) => !ids.has(i.id)) })); }; }
    else { const l = create('lists', { name: name.trim() || 'Compras da semana', kind: 'compras', tone: 'folha', items: added, order: Math.max(0, ...allLists.map((x) => x.order)) + 1 }); undo = () => { remove('lists', l.id); }; }
    toast(`${plural(added.length, 'item foi', 'itens foram')} para ${list?.name ?? (name.trim() || 'Compras da semana')}`, { label: 'Desfazer', run: undo }); onClose();
  };
  return <Sheet open onClose={onClose} title="Mandar para a lista de compras" onSubmit={save} footer={<Button type="submit" disabled={!send.length}>{send.length ? `Adicionar ${plural(send.length, 'item', 'itens')}` : 'Nada para adicionar'}</Button>}>
    {canTrim && <Toggle label="Só de hoje em diante" checked={ahead} onChange={setAhead} />}
    {lists.length > 0 && <Field label="Lista"><Select value={list ? target : ''} onChange={(e) => setTarget(e.target.value)}>{lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}<option value="">Criar outra lista</option></Select></Field>}
    {!list && <Field label="Nome da nova lista"><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>}
    {items.length ? <div><p className="small muted">Desmarque o que você já tem em casa.</p><div className="items cdp-buy">{items.map((i) => { const dup = has(i.key); const on = !dup && !off.has(i.key); return <div className={cx('item', !on && 'is-off')} key={i.key}>
      {dup ? <span className="cdp-buy-dup" /> : <Check checked={on} label={i.text} onChange={() => { const s = new Set(off); if (on) s.add(i.key); else s.delete(i.key); setOff(s); }} />}
      <span className="item-main item-title">{i.text}</span><span className="small muted">{dup ? 'Já está na lista' : i.qty}</span></div>; })}</div></div>
      : <p className="muted">{lines ? 'Esta receita não tem ingredientes.' : 'Nenhuma receita com ingredientes nestes dias. Refeições em texto livre não entram na conta.'}</p>}
  </Sheet>;
}
