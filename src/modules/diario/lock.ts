/** Tranca de tela do diário. Só esconde a tela neste aparelho: os textos não são criptografados. */
import { useSyncExternalStore } from 'react';

interface Pin { salt: string; hash: string; iter: number; fails: number; until: number; /** quando um pedido de "esqueci o PIN" passa a valer */ resetAt?: number }
const KEY = 'norte:diario:pin'; const ITER = 210_000; const RELOCK_MS = 5 * 60_000;
export const RESET_MIN = 10;
export const canLock = () => !!globalThis.crypto?.subtle;

let open = false; let hiddenAt = 0;
const subs = new Set<() => void>(); const emit = () => subs.forEach((f) => f());
const raw = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const parsePin = (s: string | null): Pin | null => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
export const getPin = () => parsePin(raw());
const write = (p: Pin | null) => { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); emit(); };

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
async function derive(pin: string, salt: string, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(salt), (c) => c.charCodeAt(0)), iterations }, key, 256));
}

export async function setPin(pin: string) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16))); const hash = await derive(pin, salt, ITER);
  open = true; write({ salt, hash, iter: ITER, fails: 0, until: 0 });
}
export function clearPin() { open = false; write(null); }
export function lockNow() { open = false; emit(); }
/** Cinco erros seguidos pedem uma pausa de 30 segundos. */
export async function unlock(pin: string): Promise<boolean> {
  const p = getPin(); if (!p) return true;
  if (p.until > Date.now()) return false;
  if (await derive(pin, p.salt, p.iter) === p.hash) { open = true; write({ ...p, fails: 0, until: 0, resetAt: undefined }); return true; }
  const fails = p.fails + 1; write({ ...p, fails: fails % 5, until: fails >= 5 ? Date.now() + 30_000 : 0 }); return false;
}
export function askReset(on: boolean) { const p = getPin(); if (p) write({ ...p, resetAt: on ? Date.now() + RESET_MIN * 60_000 : undefined }); }

export const isLocked = () => !open && !!raw();
const sub = (f: () => void) => {
  const vis = () => { if (document.visibilityState === 'hidden') hiddenAt = Date.now(); else if (open && hiddenAt && Date.now() - hiddenAt > RELOCK_MS) lockNow(); };
  subs.add(f); addEventListener('storage', f); document.addEventListener('visibilitychange', vis);
  return () => { subs.delete(f); removeEventListener('storage', f); document.removeEventListener('visibilitychange', vis); };
};
export function useLock() {
  const s = useSyncExternalStore(sub, raw); const locked = useSyncExternalStore(sub, isLocked);
  return { pin: parsePin(s), locked };
}
