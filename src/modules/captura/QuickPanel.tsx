import { useEffect, useRef } from 'react';
import { Plus, Search as SearchIcon, X } from 'lucide-react';
import { openQuick } from '@/app/overlay';
import { cx, IconButton } from '@/ui';
import Add from './Add';
import Search from './Search';
import './captura.css';

/** Janela não modal de propósito: assim o "Desfazer" dos avisos continua clicável; o resto da página fica inerte. */
export default function QuickPanel({ mode, text, onClose }: { mode: 'add' | 'search'; text?: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!; const back = document.activeElement as HTMLElement | null; const root = document.documentElement;
    const frozen: Element[] = [];
    if (document.querySelector('dialog:modal')) d.showModal(); // aberta por cima de outra janela
    else { d.show(); for (const el of d.parentElement!.children) if (el !== d && !el.matches('.toasts,.cap-scrim,[inert]')) { el.setAttribute('inert', ''); frozen.push(el); } }
    d.querySelector<HTMLElement>('[data-first]')?.focus();
    const vv = window.visualViewport;
    const fit = () => { if (vv) { root.style.setProperty('--cap-h', `${vv.height}px`); root.style.setProperty('--cap-top', `${vv.offsetTop}px`); root.style.setProperty('--cap-kb', `${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px`); } };
    fit(); vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
    const over = root.style.overflow; root.style.overflow = 'hidden';
    return () => {
      vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); root.style.overflow = over; for (const v of ['h', 'top', 'kb']) root.style.removeProperty(`--cap-${v}`);
      frozen.forEach((el) => el.removeAttribute('inert')); d.close(); back?.isConnected && back.focus?.({ preventScroll: true });
    };
  }, []);
  // no documento: depois de tocar em "Desfazer" o foco sai da janela, e Esc ainda precisa fechar
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  const tab = (m: 'add' | 'search', label: string, I: typeof Plus) => <button type="button" aria-pressed={mode === m} className={cx(mode === m && 'is-on')} onClick={() => mode !== m && openQuick(m)}><I size={18} aria-hidden />{label}</button>;
  return <>
    <div className="cap-scrim" onClick={onClose} />
    <dialog ref={ref} className="cap" aria-label={mode === 'add' ? 'Adicionar' : 'Buscar'} aria-modal="true" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget && e.currentTarget.matches(':modal')) onClose(); }}>
      <div className="cap-head"><div className="cap-tabs" role="group" aria-label="Modo">{tab('add', 'Adicionar', Plus)}{tab('search', 'Buscar', SearchIcon)}</div><IconButton icon={X} label="Fechar" onClick={onClose} /></div>
      {mode === 'add' ? <Add text={text} /> : <Search text={text} onClose={onClose} />}
    </dialog>
  </>;
}
