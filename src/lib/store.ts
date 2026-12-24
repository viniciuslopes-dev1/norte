/** Loja local-first: tudo em memória, gravado no IndexedDB e (se conectado) sincronizado por sync.ts. */
import { openDB, type IDBPDatabase } from 'idb';
import { useCallback, useSyncExternalStore } from 'react';
import { COLLECTIONS, type Collection, type Models, type Settings } from './types';

export interface Row { c: Collection; id: string; data: any; updatedAt: number; deleted: 0 | 1; dirty: 0 | 1 }

let db: IDBPDatabase | null = null;
const rows = new Map<string, Row>();
const cache = new Map<Collection, any[]>();
const listeners = new Map<Collection, Set<() => void>>();
const writeListeners = new Set<() => void>();
const EMPTY: any[] = [];
const key = (c: string, id: string) => `${c}/${id}`;

/** true quando o navegador não deixou gravar (ex.: modo privado): os dados valem só até fechar. */
export let volatileStorage = false;

export async function initStore() {
  try {
    db = await openDB('norte', 1, {
      upgrade(d) { d.createObjectStore('rows'); d.createObjectStore('meta'); },
      blocking(_a, _b, e) { (e.target as IDBDatabase).close(); },
    });
    for (const r of (await db.getAll('rows')) as Row[]) rows.set(key(r.c, r.id), r);
  } catch { db = null; volatileStorage = true; }
  navigator.storage?.persist?.().catch(() => {});
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('norte');
    channel.onmessage = (e) => { applyRows(e.data as Row[], false); };
  }
}
let channel: BroadcastChannel | null = null;

export async function getMeta<T>(k: string): Promise<T | undefined> { try { return await db?.get('meta', k); } catch { return undefined; } }
export async function setMeta(k: string, v: unknown) { try { await db?.put('meta', v, k); } catch { /* sem armazenamento */ } }

function persist(list: Row[]) {
  if (!db) return;
  const tx = db.transaction('rows', 'readwrite');
  for (const r of list) tx.store.put(r, key(r.c, r.id));
  tx.done.catch((e) => { console.error('Falha ao gravar', e); window.dispatchEvent(new CustomEvent('norte:storage-error')); });
}
function applyRows(list: Row[], broadcast: boolean) {
  const touched = new Set<Collection>();
  for (const r of list) { rows.set(key(r.c, r.id), r); touched.add(r.c); cache.delete(r.c); }
  touched.forEach((c) => listeners.get(c)?.forEach((f) => f()));
  if (broadcast) channel?.postMessage(list);
}
function commit(list: Row[]) {
  if (!list.length) return;
  applyRows(list, true); persist(list);
  writeListeners.forEach((f) => f());
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));

/** Lista atual (fora do React). A referência só muda quando a coleção muda. */
export function getAll<K extends Collection>(c: K): Models[K][] {
  let v = cache.get(c);
  if (!v) { v = []; for (const r of rows.values()) if (r.c === c && !r.deleted) v.push(r.data); v.sort((a, b) => a.createdAt - b.createdAt); cache.set(c, v); }
  return v;
}
export function getDoc<K extends Collection>(c: K, id: string): Models[K] | undefined {
  const r = rows.get(key(c, id)); return r && !r.deleted ? r.data : undefined;
}

export type NewDoc<K extends Collection> = Omit<Models[K], 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

/** Cria (ou substitui, se o id já existir) um registro. */
export function create<K extends Collection>(c: K, data: NewDoc<K>): Models[K] {
  const now = Date.now(); const id = data.id ?? uid();
  const prev = rows.get(key(c, id));
  const doc = { ...data, id, createdAt: prev && !prev.deleted ? prev.data.createdAt : now, updatedAt: now } as unknown as Models[K];
  commit([{ c, id, data: doc, updatedAt: Math.max(now, (prev?.updatedAt ?? 0) + 1), deleted: 0, dirty: 1 }]);
  return doc;
}
export function update<K extends Collection>(c: K, id: string, patch: Partial<Models[K]> | ((d: Models[K]) => Partial<Models[K]>)) {
  const r = rows.get(key(c, id)); if (!r || r.deleted) return;
  const p = typeof patch === 'function' ? patch(r.data) : patch;
  const now = Math.max(Date.now(), r.updatedAt + 1);
  commit([{ ...r, data: { ...r.data, ...p, id, updatedAt: now }, updatedAt: now, dirty: 1 }]);
}
/** Remove e devolve uma função que desfaz. */
export function remove<K extends Collection>(c: K, ids: string | string[]): () => void {
  const olds = (Array.isArray(ids) ? ids : [ids]).map((id) => rows.get(key(c, id))).filter((r): r is Row => !!r && !r.deleted);
  commit(olds.map((r) => ({ ...r, deleted: 1 as const, dirty: 1 as const, updatedAt: Math.max(Date.now(), r.updatedAt + 1) })));
  return () => commit(olds.map((r) => { const now = Math.max(Date.now(), (rows.get(key(c, r.id))?.updatedAt ?? 0) + 1); return { ...r, dirty: 1 as const, updatedAt: now, data: { ...r.data, updatedAt: now } }; }));
}

function subscribe(c: Collection, f: () => void) {
  let s = listeners.get(c); if (!s) listeners.set(c, (s = new Set())); s.add(f); return () => { s!.delete(f); };
}
export function useCollection<K extends Collection>(c: K): Models[K][] {
  const sub = useCallback((f: () => void) => subscribe(c, f), [c]);
  return useSyncExternalStore(sub, () => getAll(c), () => EMPTY);
}
export function useDoc<K extends Collection>(c: K, id: string | undefined): Models[K] | undefined {
  const sub = useCallback((f: () => void) => subscribe(c, f), [c]);
  return useSyncExternalStore(sub, () => (id ? getDoc(c, id) : undefined), () => undefined);
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings', createdAt: 0, updatedAt: 0, name: '', weekStart: 0, waterGoalMl: 2000, sleepGoalH: 8,
  focusMin: 25, breakMin: 5, notifications: false, onboarded: false, hiddenModules: [], skin: '',
};
let merged: { src?: Settings; out: Settings } = { out: DEFAULT_SETTINGS };
export function getSettings(): Settings {
  const s = getDoc('settings', 'settings');
  if (s !== merged.src) merged = { src: s, out: { ...DEFAULT_SETTINGS, ...s } };
  return merged.out;
}
const subSettings = (f: () => void) => subscribe('settings', f);
export function useSettings(): Settings { return useSyncExternalStore(subSettings, getSettings, () => DEFAULT_SETTINGS); }
export function setSettings(p: Partial<Settings>) { create('settings', { ...getSettings(), ...p, id: 'settings' }); }

/* ---- Backup e sincronização ---- */
export function exportData() {
  const data: Record<string, any[]> = {};
  for (const c of COLLECTIONS) data[c] = getAll(c);
  return { app: 'norte', version: 1, exportedAt: new Date().toISOString(), data };
}
/** Mescla um backup: o registro mais recente vence. Devolve quantos registros entraram. */
export function importData(b: any): number {
  if (b?.app !== 'norte' || typeof b.data !== 'object') throw new Error('Este arquivo não é um backup do Norte.');
  const out: Row[] = []; const now = Date.now();
  for (const c of COLLECTIONS) for (const d of Array.isArray(b.data[c]) ? b.data[c] : []) {
    if (!d || typeof d.id !== 'string') continue;
    const cur = rows.get(key(c, d.id));
    if (cur && !cur.deleted && cur.updatedAt >= (d.updatedAt ?? 0)) continue;
    const t = Math.max(now, (cur?.updatedAt ?? 0) + 1);
    out.push({ c, id: d.id, data: { createdAt: now, ...d, updatedAt: t }, updatedAt: t, deleted: 0, dirty: 1 });
  }
  commit(out); return out.length;
}
export function clearAll(match: (id: string, c: Collection) => boolean = () => true) {
  const now = Date.now();
  commit([...rows.values()].filter((r) => !r.deleted && match(r.id, r.c)).map((r) => ({ ...r, deleted: 1 as const, dirty: 1 as const, updatedAt: Math.max(now, r.updatedAt + 1) })));
}
export const onLocalWrite = (f: () => void) => { writeListeners.add(f); return () => { writeListeners.delete(f); }; };
export const dirtyRows = () => [...rows.values()].filter((r) => r.dirty);
export function markClean(sent: Row[]) {
  const ok = sent.filter((s) => rows.get(key(s.c, s.id))?.updatedAt === s.updatedAt).map((s) => ({ ...s, dirty: 0 as const }));
  for (const r of ok) rows.set(key(r.c, r.id), r);
  persist(ok);
}
export function markAllDirty() { const l = [...rows.values()].map((r) => ({ ...r, dirty: 1 as const })); for (const r of l) rows.set(key(r.c, r.id), r); persist(l); }
/** Ao entrar numa conta, os ajustes que já existem nela valem mais que os deste aparelho. */
export function yieldSettings() { const r = rows.get('settings/settings'); if (r) { const n = { ...r, updatedAt: 1, dirty: 1 as const }; rows.set('settings/settings', n); persist([n]); } }
/** Linhas vindas do servidor: vence a mais recente. */
export function mergeRemote(list: Omit<Row, 'dirty'>[]) {
  const win = list.filter((r) => COLLECTIONS.includes(r.c) && (rows.get(key(r.c, r.id))?.updatedAt ?? -1) < r.updatedAt).map((r) => ({ ...r, dirty: 0 as const }));
  if (win.length) { applyRows(win, true); persist(win); }
}
/** Apaga só deste aparelho (ao sair da conta). */
export async function wipeLocal() { rows.clear(); cache.clear(); await db?.clear('rows'); await db?.clear('meta'); }
