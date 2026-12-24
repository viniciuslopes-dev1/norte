import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Check, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { relDay, today } from '@/lib/dates';
import { go } from '@/lib/router';
import { create, getDoc, remove, setSettings, update, useCollection, useSettings } from '@/lib/store';
import type { Purchase, Reward } from '@/lib/types';
import { Button, Chip, cx, Empty, Field, IconButton, Input, Menu, Page, Section, Sheet, TitleInput, toast } from '@/ui';
import { Coin } from './Sky';
import { nf, type Sois } from './sois';
import { SKINS, skinRef, type Skin } from './skins';

const Price = ({ n }: { n: number }) => <span className="cq-price num"><Coin />{nf(n)}</span>;
const IDEAS = [{ name: 'Noite de pizza', emoji: '🍕', cost: 250 }, { name: 'Tarde sem compromisso', emoji: '🌴', cost: 200 }, { name: 'Um livro novo', emoji: '📚', cost: 400 }, { name: 'Café fora de casa', emoji: '☕', cost: 80 }];

export function Loja({ s }: { s: Sois }) {
  const purchases = useCollection('purchases');
  return <Page className="cq" title={<span className="cq-shop-title"><IconButton icon={ArrowLeft} label="Voltar para Conquistas" onClick={() => go('conquistas')} />Loja</span>}>
    <div className="cq-purse"><Coin size={34} /><p><strong className="num">{nf(s.balance)}</strong> {s.balance === 1 ? 'sol' : 'sóis'} para gastar</p></div>
    <div className="cq-shop"><Rewards balance={s.balance} /><History list={purchases} /></div>
    <Skins balance={s.balance} purchases={purchases} />
  </Page>;
}

/* ---------- Recompensas ---------- */
function redeem(r: Reward) {
  const p = create('purchases', { ref: r.id, name: r.name, cost: r.cost, day: today() });
  toast(`${r.name}: aproveite`, { label: 'Desfazer', run: () => { remove('purchases', p.id); } });
}
function Rewards({ balance }: { balance: number }) {
  const all = useCollection('rewards'); const [edit, setEdit] = useState<Partial<Reward>>(); const [showOld, setShowOld] = useState(false);
  const live = all.filter((r) => !r.archived).sort((a, b) => a.cost - b.cost), old = all.filter((r) => r.archived);
  const drop = (r: Reward) => toast(`${r.name} excluída`, { label: 'Desfazer', run: remove('rewards', r.id) });
  const row = (r: Reward) => <li key={r.id} className={cx(r.archived && 'is-old')}>
    <span className="cq-emoji" aria-hidden>{r.emoji || <Coin size={28} />}</span>
    <div><b>{r.name}</b><span><Price n={r.cost} />{!r.archived && r.cost > balance && <small>faltam {nf(r.cost - balance)}</small>}</span></div>
    {!r.archived && <Button small variant={r.cost <= balance ? 'primary' : 'soft'} disabled={r.cost > balance} aria-label={`Resgatar ${r.name}`} onClick={() => redeem(r)}>Resgatar</Button>}
    <Menu label={`Opções de ${r.name}`} items={[{ label: 'Editar', icon: Pencil, onClick: () => setEdit(r) }, r.archived ? { label: 'Voltar para a loja', icon: ArchiveRestore, onClick: () => update('rewards', r.id, { archived: false }) } : { label: 'Arquivar', icon: Archive, onClick: () => { update('rewards', r.id, { archived: true }); toast(`${r.name} arquivada`, { label: 'Desfazer', run: () => update('rewards', r.id, { archived: false }) }); } }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => drop(r) }]} />
  </li>;
  return <Section title="Suas recompensas" action={live.length > 0 && <Button small variant="soft" icon={Plus} aria-label="Nova recompensa" onClick={() => setEdit({})}>Nova</Button>}>
    {live.length ? <ul className="cq-rewards">{live.map(row)}</ul> : <Empty title="Combine um agrado com você" action={<Button icon={Plus} onClick={() => setEdit({})}>Criar recompensa</Button>}>Escolha algo de que gosta e quantos sóis vale. Quando juntar, resgate sem culpa.</Empty>}
    {old.length > 0 && <><button type="button" className="cq-more" aria-expanded={showOld} onClick={() => setShowOld(!showOld)}>{showOld ? 'Esconder arquivadas' : `Ver arquivadas (${old.length})`}</button>{showOld && <ul className="cq-rewards">{old.map(row)}</ul>}</>}
    {edit && <Editor reward={edit} onClose={() => setEdit(undefined)} />}
  </Section>;
}
function Editor({ reward, onClose }: { reward: Partial<Reward>; onClose: () => void }) {
  const [name, setName] = useState(reward.name ?? ''), [emoji, setEmoji] = useState(reward.emoji ?? ''), [cost, setCost] = useState(reward.cost ? String(reward.cost) : ''); const [tried, setTried] = useState(false);
  const n = Number(cost);
  const save = () => {
    if (!name.trim() || n < 1) { setTried(true); return; }
    const d = { name: name.trim(), emoji: emoji.trim(), cost: n };
    if (reward.id) update('rewards', reward.id, d); else create('rewards', d);
    toast(reward.id ? 'Recompensa atualizada' : 'Recompensa criada'); onClose();
  };
  return <Sheet open onClose={onClose} onSubmit={save} title={reward.id ? 'Editar recompensa' : 'Nova recompensa'} footer={<Button type="submit">Salvar recompensa</Button>}>
    <TitleInput autoFocus placeholder="O que você vai se dar?" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
    {tried && !name.trim() && <span className="field-error" role="alert">Dê um nome à recompensa.</span>}
    {!reward.id && !name && <div className="row wrap">{IDEAS.map((i) => <Chip key={i.name} onClick={() => { setName(i.name); setEmoji(i.emoji); setCost(String(i.cost)); }}>{i.name}</Chip>)}</div>}
    <div className="grid2">
      <Field label="Quantos sóis vale" hint="Uma semana movimentada rende uns 400." error={tried && n < 1 ? 'Informe pelo menos 1 sol.' : undefined}><Input inputMode="numeric" value={cost} placeholder="250" onChange={(e) => setCost(e.target.value.replace(/\D/g, '').slice(0, 6))} /></Field>
      <Field label="Emoji, se quiser"><Input value={emoji} maxLength={8} onChange={(e) => setEmoji(e.target.value)} /></Field>
    </div>
  </Sheet>;
}
function History({ list }: { list: Purchase[] }) {
  const [all, setAll] = useState(false); const last = [...list].reverse(); if (!last.length) return null;
  const refund = (p: Purchase) => {
    const skin = SKINS.find((k) => skinRef(k.id) === p.ref); const undo = remove('purchases', p.id);
    const using = !!skin && getDoc('settings', 'settings')?.skin === skin.id; if (using) setSettings({ skin: '' });
    toast(`${nf(p.cost)} sóis de volta`, { label: 'Desfazer', run: () => { undo(); if (using) setSettings({ skin: skin.id }); } });
  };
  return <Section title="Resgates" className="cq-history"><ul className="cq-rows">{(all ? last : last.slice(0, 6)).map((p) => <li key={p.id}><span>{p.name}<small>{relDay(p.day)}</small></span><b className="num">{nf(p.cost)}</b><IconButton small icon={RotateCcw} label={`Devolver ${p.name} e recuperar os sóis`} onClick={() => refund(p)} /></li>)}</ul>
    {last.length > 6 && <button type="button" className="cq-more" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : 'Ver todos'}</button>}</Section>;
}

/* ---------- Temas ---------- */
function Skins({ balance, purchases }: { balance: number; purchases: Purchase[] }) {
  const { skin } = useSettings(); const owned = useMemo(() => new Set(purchases.map((p) => p.ref)), [purchases]);
  const active = SKINS.some((k) => k.id === skin) ? skin : '';
  const buy = (k: Skin) => {
    // id fixo: comprar o mesmo tema em dois aparelhos cobra uma vez só
    const p = create('purchases', { id: skinRef(k.id), ref: skinRef(k.id), name: `Tema ${k.name}`, cost: k.cost, day: today() });
    setSettings({ skin: k.id });
    toast(`${k.name} aplicado`, { label: 'Desfazer', run: () => { remove('purchases', p.id); setSettings({ skin: active }); } });
  };
  return <Section title="Temas do céu"><p className="muted cq-lead">Cada tema muda o app inteiro, no claro e no escuro. Depois de comprado, é seu para sempre.</p>
    <ul className="cq-skins">{SKINS.map((k) => {
      const mine = !k.cost || owned.has(skinRef(k.id)), on = k.id === active;
      return <li key={k.id} className={on ? 'is-on' : undefined}>
        <div className="cq-prev" aria-hidden><Preview id={k.id} /><Preview id={k.id} dark /></div>
        <div className="cq-skin-foot"><div><h3>{k.name}</h3><p>{k.about}</p></div>
          {on ? <span className="cq-using"><Check size={18} aria-hidden />Em uso</span>
            : mine ? <Button small variant="soft" aria-label={`Usar ${k.name}`} onClick={() => setSettings({ skin: k.id })}>Usar</Button>
            : <Button small variant={balance >= k.cost ? 'sun' : 'ghost'} disabled={balance < k.cost} aria-label={`Comprar ${k.name} por ${k.cost} sóis`} onClick={() => buy(k)}>{balance >= k.cost ? `Comprar por ${nf(k.cost)}` : `${nf(k.cost)} sóis`}</Button>}
        </div>
      </li>;
    })}</ul>
  </Section>;
}
/** Uma tela do app em miniatura, pintada com as variáveis do tema. */
const Preview = ({ id, dark }: { id: string; dark?: boolean }) => <div className={cx('cq-sky', dark && 'is-dark')} data-skin={id || 'padrao'}><svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice">
  <rect width="160" height="120" fill="var(--bg)" /><rect width="160" height="64" fill="var(--rail)" />
  <path d="M34 64a46 46 0 0 1 92 0" fill="none" stroke="var(--rail-ink)" strokeOpacity=".5" strokeWidth="1.8" strokeDasharray=".1 5" strokeLinecap="round" /><path d="M34 64A46 46 0 0 1 98 21.7" fill="none" stroke="var(--sun)" strokeWidth="3" strokeLinecap="round" /><circle cx="98" cy="21.7" r="9" fill="var(--sun)" />
  <rect x="22" y="75" width="52" height="6" rx="3" fill="var(--ink)" /><rect x="22" y="87" width="34" height="4" rx="2" fill="var(--ink-2)" /><path d="M22 101h116" stroke="var(--line)" strokeWidth="1.5" /><rect x="100" y="74" width="38" height="17" rx="8.5" fill="var(--brand)" /><rect x="22" y="108" width="116" height="20" rx="4" fill="var(--brand-soft)" />
</svg></div>;
