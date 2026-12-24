import { createElement, useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { MoreHorizontal, Search, X, type LucideIcon } from 'lucide-react';
import { TONES, type Tone } from '@/lib/types';
import './ui.css';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------- Botões ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'sun'; small?: boolean; block?: boolean; icon?: LucideIcon };
export function Button({ variant = 'primary', small, block, icon: I, className, children, type = 'button', ...p }: BtnProps) {
  return <button type={type} className={cx('btn', `btn-${variant}`, small && 'btn-s', block && 'btn-block', className)} {...p}>{I && <I size={small ? 16 : 19} aria-hidden />}{children}</button>;
}
export function IconButton({ icon: I, label, small, className, size, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; small?: boolean; size?: number }) {
  return <button type="button" aria-label={label} title={label} className={cx('iconbtn', small && 'iconbtn-s', className)} {...p}><I size={size ?? (small ? 18 : 21)} aria-hidden /></button>;
}

/* ---------- Página ---------- */
export function Page({ title, actions, wide, children, className }: { title?: ReactNode; actions?: ReactNode; wide?: boolean; children: ReactNode; className?: string }) {
  return <div className={cx('page', wide && 'page-wide', className)}>{title != null && <header className="page-head"><h1>{title}</h1>{actions && <div className="page-actions">{actions}</div>}</header>}{children}</div>;
}
export function Section({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={cx('section', className)}><div className="section-head"><h2>{title}</h2>{action}</div>{children}</section>;
}
/** Vazio com convite para agir. A arte é o arco do dia com o sol ainda por nascer. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><svg className="empty-art" viewBox="0 0 148 84" aria-hidden><path d="M14 70a60 60 0 0 1 120 0" fill="none" stroke="var(--line-strong)" strokeWidth="2.5" strokeDasharray="1 9" strokeLinecap="round" /><path d="M50 70a24 24 0 0 1 48 0z" fill="var(--sun)" /><path d="M4 70h140" stroke="var(--brand)" strokeWidth="4" strokeLinecap="round" /></svg><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}

/* ---------- Formulários ---------- */
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{hint && !error && <span className="field-hint">{hint}</span>}{error && <span className="field-error" role="alert">{error}</span>}</label>;
}
/** Agrupa controles que não são um único input (Segmented, TonePicker, WeekdayPicker…). */
export function FieldGroup({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  const id = useId(); return <div className="field" role="group" aria-labelledby={id}><span className="field-label" id={id}>{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</div>;
}
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={cx('input', className)} {...p} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cx('input', className)} {...p} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select className={cx('input', className)} {...p} />;
/** Campo de título grande, sem borda, para o topo de um Sheet. */
export const TitleInput = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx('input-title', p.className)} aria-label={p['aria-label'] ?? p.placeholder} />;
export function SearchInput({ value, onChange, placeholder = 'Buscar' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <div className="search"><Search size={18} aria-hidden /><input type="search" className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></div>;
}
/** Valor em centavos; digitação no estilo maquininha (1234 → 12,34). */
export function MoneyInput({ cents, onChange, ...p }: { cents: number; onChange: (c: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return <Input inputMode="numeric" {...p} value={(cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 11) || 0))} />;
}
export function Toggle({ label, hint, checked, onChange }: { label: ReactNode; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={checked} className="toggle" onClick={() => onChange(!checked)}><span><span style={{ fontWeight: 550 }}>{label}</span>{hint && <span className="field-hint" style={{ display: 'block' }}>{hint}</span>}</span><i aria-hidden /></button>;
}
export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}</div>;
}
export function Chip({ active, tone, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; tone?: Tone }) {
  return <button type="button" className={cx('chip', tone && `tone-${tone}`)} aria-pressed={!!active} {...p}>{children}</button>;
}
export const Tag = ({ tone, children }: { tone?: Tone; children: ReactNode }) => <span className={cx('tag', tone && `tone-${tone}`)}>{children}</span>;
export const Dot = ({ tone }: { tone: Tone }) => <span className={`dot tone-${tone}`} aria-hidden />;
export function TonePicker({ value, onChange }: { value?: Tone; onChange: (t: Tone) => void }) {
  return <div className="tones">{TONES.map((t) => <button type="button" key={t.id} className={`tone-${t.id}`} aria-label={t.label} title={t.label} aria-pressed={value === t.id} onClick={() => onChange(t.id)} />)}</div>;
}
export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  const N = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  return <div className="days">{N.map((n, i) => <button type="button" key={n} aria-label={n} aria-pressed={value.includes(i)} onClick={() => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i].sort())}>{n[0]}</button>)}</div>;
}
/** Círculo de concluir. */
export function Check({ checked, onChange, label, tone }: { checked: boolean; onChange: () => void; label: string; tone?: Tone }) {
  return <button type="button" role="checkbox" aria-checked={checked} aria-label={label} className={cx('check', tone && `tone-${tone}`)} onClick={(e) => { e.stopPropagation(); if (!checked) navigator.vibrate?.(12); onChange(); }}><span><svg viewBox="0 0 16 16" aria-hidden><path d="M3 8.5l3.4 3.4L13 5" strokeLinecap="round" strokeLinejoin="round" /></svg></span></button>;
}

/* ---------- Progresso ---------- */
export function Bar({ value, tone, label }: { value: number; tone?: Tone; label: string }) {
  const v = Math.max(0, Math.min(1, value || 0)); return <div className={cx('bar', tone && `tone-${tone}`)} role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${v * 100}%` }} /></div>;
}
export function Ring({ value, size = 56, stroke = 6, tone, children, label }: { value: number; size?: number; stroke?: number; tone?: Tone; children?: ReactNode; label: string }) {
  const v = Math.max(0, Math.min(1, value || 0)); const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  return <div className={cx('ring', tone && `tone-${tone}`)} style={{ width: size, height: size }} role="img" aria-label={`${label}: ${Math.round(v * 100)}%`}><svg viewBox={`0 0 ${size} ${size}`} aria-hidden><circle className="r-bg" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />{v > 0 && <circle className="r-fg" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} strokeDasharray={c} strokeDashoffset={c * (1 - v)} />}</svg>{children}</div>;
}

/* ---------- Sheet: folha que sobe no celular, janela no computador ---------- */
export function Sheet({ open, onClose, title, children, footer, large, onSubmit }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; large?: boolean; onSubmit?: () => void }) {
  return open ? <SheetInner {...{ onClose, title, children, footer, large, onSubmit }} /> : null;
}
function SheetInner({ onClose, title, children, footer, large, onSubmit }: { onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; large?: boolean; onSubmit?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null); const id = useId(); const down = useRef(false);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); placeToasts(); const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = o; if (d.open) d.close(); placeToasts(d); }; }, []);
  const inner = <><div className="sheet-head"><h2 id={id}>{title}</h2><IconButton icon={X} label="Fechar" onClick={onClose} /></div><div className="sheet-body">{children}</div>{footer && <div className="sheet-foot">{footer}</div>}</>;
  return <dialog ref={ref} className={cx('sheet', large && 'sheet-l')} aria-labelledby={id} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }} onPointerDown={(e) => { down.current = e.target === e.currentTarget; }} onClick={(e) => { if (e.target === e.currentTarget && down.current) onClose(); }}>
    {onSubmit ? <form style={{ display: 'contents' }} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); onSubmit(); }}>{inner}</form> : inner}
  </dialog>;
}

/* ---------- Menu ---------- */
export interface MenuItem { label: string; icon?: LucideIcon; danger?: boolean; onClick: () => void }
export function Menu({ items, label = 'Mais opções', icon = MoreHorizontal, small = true }: { items: (MenuItem | false | null | undefined)[]; label?: string; icon?: LucideIcon; small?: boolean }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); setOpen(false); } }; document.addEventListener('pointerdown', f); document.addEventListener('keydown', k, true); return () => { document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', k, true); }; }, [open]);
  return <div className="menu-wrap" ref={ref} onClick={(e) => e.stopPropagation()}><IconButton icon={icon} label={label} small={small} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)} />{open && <div className="menu" role="menu">{items.filter((i): i is MenuItem => !!i).map((i) => <button type="button" role="menuitem" key={i.label} className={i.danger ? 'danger' : undefined} onClick={() => { setOpen(false); i.onClick(); }}>{i.icon && <i.icon size={18} aria-hidden />}{i.label}</button>)}</div>}</div>;
}

/* ---------- Avisos ---------- */
interface ToastT { id: number; text: string; action?: { label: string; run: () => void } }
let toasts: ToastT[] = []; const tl = new Set<() => void>(); let tid = 0;
const drop = (id: number) => { toasts = toasts.filter((t) => t.id !== id); tl.forEach((f) => f()); };
/** toast('Tarefa excluída', { label: 'Desfazer', run: undo }) */
export function toast(text: string, action?: ToastT['action']) { const id = ++tid; toasts = [...toasts.slice(-2), { id, text, action }]; tl.forEach((f) => f()); setTimeout(() => drop(id), action ? 7000 : 3500); }
// Com um <dialog> modal aberto, tudo fora dele fica inerte: os avisos moram dentro do dialog de cima.
let hostEl: HTMLElement | undefined;
function getHost() { if (!hostEl) { hostEl = document.createElement('div'); hostEl.popover = 'manual'; hostEl.className = 'toasts'; hostEl.setAttribute('role', 'status'); } return hostEl; }
function placeToasts(closing?: HTMLElement) {
  const toastHost = getHost();
  const home = [...document.querySelectorAll<HTMLElement>('dialog[open]')].filter((d) => d !== closing).at(-1) ?? document.body;
  try { if (toastHost.parentElement !== home) home.appendChild(toastHost); if (toastHost.matches(':popover-open')) toastHost.hidePopover(); if (toasts.length) toastHost.showPopover(); } catch { /* sem suporte a popover */ }
}
export function Toaster() {
  const list = useSyncExternalStore((f) => { tl.add(f); return () => { tl.delete(f); }; }, () => toasts);
  useEffect(() => placeToasts(), [list]);
  return createPortal(<>{list.map((t) => <div key={t.id} className="toast">{t.text}{t.action ? <button type="button" onClick={() => { t.action!.run(); drop(t.id); }}>{t.action.label}</button> : <span style={{ width: 10 }} />}</div>)}</>, getHost());
}

/** Pergunta antes de algo irreversível. Para excluir um item comum, prefira remove() + toast com Desfazer. */
export function ask({ title, text, confirm = 'Continuar', danger }: { title: string; text?: string; confirm?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((res) => {
    const host = document.body.appendChild(document.createElement('div')); const root = createRoot(host);
    const end = (v: boolean) => { root.unmount(); host.remove(); res(v); };
    root.render(createElement(Sheet, { open: true, title, onClose: () => end(false), children: text ? <p className="muted">{text}</p> : null, footer: <><Button variant="ghost" onClick={() => end(false)}>Cancelar</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => end(true)}>{confirm}</Button></> }));
  });
}
