import { useEffect, useMemo, useRef, useState } from 'react';
import { Check as CheckIcon, Eraser, Sun, X } from 'lucide-react';
import type { ListItem, SimpleList } from '@/lib/types';
import { cx } from '@/ui';
import { clearDone, groupItems, kindOf, patchItem } from './model';

/** Mantém a tela ligada; o sistema solta a trava ao trocar de app, então ela é pedida de novo na volta. */
function useWakeLock() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let lock: WakeLockSentinel | null = null; let gone = false;
    const get = async () => {
      if (gone || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try { const l = await navigator.wakeLock?.request('screen'); if (!l) return; if (gone) { void l.release(); return; } lock = l; setOn(true); l.addEventListener('release', () => { if (!gone) setOn(false); }); } catch { /* bateria fraca ou sem suporte */ }
    };
    void get(); document.addEventListener('visibilitychange', get);
    return () => { gone = true; document.removeEventListener('visibilitychange', get); void lock?.release(); };
  }, []);
  return on;
}

/** Tela cheia para usar com uma mão: a linha inteira marca o item e os comandos ficam embaixo. */
export function Market({ list, onClose }: { list: SimpleList; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null); const awake = useWakeLock();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); const el = document.documentElement; const o = el.style.overflow; el.style.overflow = 'hidden'; return () => { el.style.overflow = o; if (d.open) d.close(); }; }, []);
  const { groups, pend, done } = useMemo(() => { const p = list.items.filter((i) => !i.done); return { groups: groupItems(list, p), pend: p.length, done: list.items.filter((i) => i.done) }; }, [list]);
  const row = (i: ListItem) => <li key={i.id}><button type="button" role="checkbox" aria-checked={i.done} className="lsm-item" onClick={() => { if (!i.done) navigator.vibrate?.(15); patchItem(list.id, i.id, { done: !i.done }); }}>
    <span className="lsm-box">{i.done && <CheckIcon size={22} strokeWidth={3.5} aria-hidden />}</span><span className="lsm-text">{i.text}</span>{i.qty && <span className="lsm-qty num">{i.qty}</span>}</button></li>;
  return <dialog ref={ref} className={cx('lsm', `tone-${list.tone}`)} aria-label={list.kind === 'compras' ? 'Modo mercado' : 'Fazer a mala'} onCancel={(e) => { e.preventDefault(); onClose(); }}>
    <header className={cx('lsm-head', !pend && 'is-complete')} aria-live="polite"><div><strong className="num">{pend || <CheckIcon size={48} strokeWidth={3} aria-hidden />}</strong><span>{pend ? (pend === 1 ? 'item falta' : 'itens faltam') : 'Tudo pronto'}<small>{list.name}</small></span></div>{awake && <p><Sun size={16} aria-hidden />Tela ligada</p>}</header>
    <div className="lsm-scroll"><div className="lsm-inner">
      {groups.map((g) => <section key={g.name}>{g.name && <h3>{g.name}</h3>}<ul>{g.items.map(row)}</ul></section>)}
      {done.length > 0 && <section className="is-done"><h3>{kindOf(list.kind).done}</h3><ul>{done.map(row)}</ul></section>}
    </div></div>
    <footer className="lsm-foot">{done.length > 0 && <button type="button" onClick={() => clearDone(list.id)}><Eraser size={20} aria-hidden />Limpar marcados</button>}<button type="button" className="lsm-exit" onClick={onClose}><X size={20} aria-hidden />Sair</button></footer>
  </dialog>;
}
