/** O que vale só para este aparelho: tema e instalação. Carregado na partida do app (via reminders.ts). */
import { useSyncExternalStore } from 'react';

/* ---- Tema ---- */
export type Theme = 'auto' | 'light' | 'dark';
export function getTheme(): Theme { try { const t = localStorage.getItem('norte:theme'); return t === 'dark' || t === 'light' ? t : 'auto'; } catch { return 'auto'; } }
/** A barra do sistema acompanha a cor-mãe do tema em uso. */
export function paintBar() {
  const c = getComputedStyle(document.documentElement).getPropertyValue('--rail').trim();
  if (c) document.querySelector('meta[name=theme-color]')?.setAttribute('content', c);
}
export function setTheme(t: Theme) {
  try { if (t === 'auto') localStorage.removeItem('norte:theme'); else localStorage.setItem('norte:theme', t); } catch { /* vale até fechar */ }
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  paintBar();
}

/* ---- Instalação ---- */
interface PromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let deferred: PromptEvent | null = null; let justInstalled = false; const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const isAndroid = () => /Android/.test(navigator.userAgent);
export type InstallState = 'instalado' | 'pronto' | 'ios' | 'manual';
const installState = (): InstallState => (justInstalled || standalone() ? 'instalado' : deferred ? 'pronto' : isIOS() ? 'ios' : 'manual');
export const useInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, installState);
export async function install(): Promise<boolean> {
  const e = deferred; if (!e) return false;
  await e.prompt(); const { outcome } = await e.userChoice;
  deferred = null; emit(); return outcome === 'accepted'; // o convite do navegador só pode ser usado uma vez
}

export function startDevice(): () => void {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const ready = (e: Event) => { e.preventDefault(); deferred = e as PromptEvent; emit(); };
  const done = () => { justInstalled = true; deferred = null; emit(); };
  paintBar(); dark.addEventListener('change', paintBar);
  addEventListener('beforeinstallprompt', ready); addEventListener('appinstalled', done);
  return () => { dark.removeEventListener('change', paintBar); removeEventListener('beforeinstallprompt', ready); removeEventListener('appinstalled', done); };
}
