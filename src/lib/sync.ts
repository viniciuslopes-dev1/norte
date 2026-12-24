/** Sincronização com o Supabase: envia o que está pendente, busca o que mudou desde a última revisão. */
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { dirtyRows, getMeta, markAllDirty, markClean, mergeRemote, onLocalWrite, setMeta, wipeLocal, yieldSettings } from './store';

const URL_ = 'https://qilzvabibnfhjeidwgim.supabase.co';
const KEY = 'sb_publishable_3Ww9im_wSZbJIm0eq2C4lA_GNnzNNtF'; // chave pública; quem protege os dados é o RLS

export interface SyncState { user: User | null; status: 'local' | 'sincronizando' | 'em-dia' | 'offline' | 'erro'; lastSync?: number; error?: string }
let state: SyncState = { user: null, status: 'local' };
const subs = new Set<() => void>();
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

let sb: SupabaseClient | null = null;
let running = false; let again = false; let timer: ReturnType<typeof setTimeout> | undefined;
let chan: ReturnType<SupabaseClient['channel']> | null = null;

export async function initSync() {
  if (__PREVIEW__) return;
  sb = createClient(URL_, KEY, { auth: { storageKey: 'norte-auth' } });
  sb.auth.onAuthStateChange((_e, s) => { setTimeout(() => attach(s?.user ?? null), 0); });
  onLocalWrite(() => { clearTimeout(timer); timer = setTimeout(syncNow, 1200); });
  addEventListener('online', syncNow);
  addEventListener('offline', () => state.user && set({ status: 'offline' }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
}
async function attach(user: User | null) {
  if (user?.id === state.user?.id) return;
  chan?.unsubscribe(); chan = null;
  set({ user, status: user ? 'sincronizando' : 'local', error: undefined });
  if (!user || !sb) return;
  if ((await getMeta<string>('owner')) !== user.id) { await setMeta('owner', user.id); await setMeta('rev', 0); markAllDirty(); yieldSettings(); }
  chan = sb.channel('norte').on('postgres_changes', { event: '*', schema: 'public', table: 'norte_docs', filter: `user_id=eq.${user.id}` }, () => { clearTimeout(timer); timer = setTimeout(syncNow, 300); });
  chan.subscribe();
  syncNow();
}
export async function syncNow() {
  if (!sb || !state.user) return;
  if (!navigator.onLine) return set({ status: 'offline' });
  if (running) { again = true; return; }
  running = true; set({ status: 'sincronizando', error: undefined });
  try {
    // busca primeiro: um aparelho novo não pode empurrar padrões por cima do que já existe
    let rev = (await getMeta<number>('rev')) ?? 0;
    for (;;) {
      const { data, error } = await sb.from('norte_docs').select('collection,id,data,updated_at,deleted,rev').gt('rev', rev).order('rev').limit(500);
      if (error) throw error;
      mergeRemote(data.map((d) => ({ c: d.collection, id: d.id, data: d.data, updatedAt: d.updated_at, deleted: d.deleted ? 1 : 0 })));
      if (data.length) { rev = data[data.length - 1].rev; await setMeta('rev', rev); }
      if (data.length < 500) break;
    }
    const dirty = dirtyRows();
    for (let i = 0; i < dirty.length; i += 200) {
      const part = dirty.slice(i, i + 200);
      const { error } = await sb.rpc('norte_push', { docs: part.map(({ c, id, data, updatedAt, deleted }) => ({ c, id, data, updatedAt, deleted: !!deleted })) });
      if (error) throw error;
      markClean(part);
    }
    set({ status: 'em-dia', lastSync: Date.now() });
  } catch (e: any) {
    set({ status: navigator.onLine ? 'erro' : 'offline', error: e?.message ?? 'Não foi possível sincronizar.' });
  } finally { running = false; if (again) { again = false; syncNow(); } }
}
const pt = (m: string) => /invalid login/i.test(m) ? 'E-mail ou senha incorretos.' : /fetch/i.test(m) ? 'Sem conexão. Tente de novo quando a internet voltar.' : /password should/i.test(m) ? 'A senha precisa ter pelo menos 6 caracteres.' : /database error/i.test(m) ? 'Este e-mail não tem permissão para criar conta.' : m;
export async function signIn(email: string, password: string) {
  if (!sb) throw new Error('A sincronização não funciona nesta prévia.');
  const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(pt(error.message));
}
/** Devolve true quando falta confirmar o e-mail. */
export async function signUp(email: string, password: string): Promise<boolean> {
  if (!sb) throw new Error('A sincronização não funciona nesta prévia.');
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } });
  if (error) throw new Error(pt(error.message));
  return !data.session;
}
export const pendingCount = () => dirtyRows().length;
/** Sai da conta. `wipe` apaga os dados deste aparelho (continuam na nuvem). */
export async function signOut(wipe: boolean) { await sb?.auth.signOut({ scope: 'local' }); if (wipe) { await wipeLocal(); location.reload(); } }
