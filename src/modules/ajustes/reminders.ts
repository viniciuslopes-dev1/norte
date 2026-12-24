/** Verifica os lembretes com o app aberto e avisa uma vez só cada um, mesmo com duas abas. */
import { go } from '@/lib/router';
import { getAll, getSettings } from '@/lib/store';
import { toast } from '@/ui';
import { startDevice } from './device';
import { dueReminders, type Reminder } from './due';
export { dueReminders } from './due';

const SEEN = 'norte:avisados'; const KEEP = 40 * 864e5;
type Seen = Record<string, number>;
let memory: Seen = {}; // usado quando o navegador bloqueia o localStorage
const readSeen = (): Seen => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '{}') ?? {}; } catch { return memory; } };

/** Separa os que ninguém avisou ainda e já os marca, sob trava para duas abas não pegarem o mesmo. */
async function claim(list: Reminder[]): Promise<Reminder[]> {
  const take = () => {
    const seen = readSeen(); const now = Date.now(); const fresh = list.filter((r) => !seen[r.key]);
    if (!fresh.length) return fresh;
    memory = Object.fromEntries(Object.entries(seen).filter(([, t]) => now - t < KEEP)); for (const r of fresh) memory[r.key] = now;
    try { localStorage.setItem(SEEN, JSON.stringify(memory)); } catch { /* fica na memória */ }
    return fresh;
  };
  return navigator.locks ? navigator.locks.request('norte-avisos', async () => take()) : take();
}
export function forgetReminders() { memory = {}; try { localStorage.removeItem(SEEN); } catch { /* nada a limpar */ } }

export const permission = (): NotificationPermission | 'sem-suporte' => ('Notification' in window ? Notification.permission : 'sem-suporte');

/** Aviso do sistema. Devolve false se este aparelho não deixou. */
export async function notify(r: Pick<Reminder, 'key' | 'title' | 'body' | 'route'>): Promise<boolean> {
  if (permission() !== 'granted') return false;
  const opts: NotificationOptions = { body: r.body, tag: r.key, lang: 'pt-BR', icon: new URL('icon-192.png', document.baseURI).href, data: { route: r.route } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.active) { await reg.showNotification(r.title, opts); return true; }
    const n = new Notification(r.title, opts); n.onclick = () => { window.focus(); go(r.route); n.close(); };
    return true;
  } catch { return false; }
}

/** Muitos de uma vez viram um só: ninguém lê oito avisos empilhados. */
const bundle = (l: Reminder[]): Reminder[] => (l.length <= 3 ? l : [{ key: `resumo/${l[0].key}`, at: l[0].at, title: `${l.length} lembretes esperando você`, body: `${l.slice(0, 2).map((r) => r.title).join(', ')} e mais ${l.length - 2}`, route: 'hoje' }]);
const showToasts = (l: Reminder[]) => l.forEach((r) => toast(`${r.title}. ${r.body}`, { label: 'Abrir', run: () => go(r.route) }));

export function startReminders(): () => void {
  const stopDevice = startDevice(); let late: ReturnType<typeof setTimeout> | undefined;
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('norte-avisos') : null;
  if (channel) channel.onmessage = (e) => { if (!document.hidden) showToasts(e.data as Reminder[]); };
  const check = async () => {
    const s = getSettings(); if (!s.onboarded) return;
    const system = s.notifications && permission() === 'granted';
    if (document.hidden && !system) return; // sem ninguém olhando, espera a pessoa voltar
    const list = dueReminders({ events: getAll('events'), tasks: getAll('tasks'), habits: getAll('habits'), habitLogs: getAll('habitLogs'), meds: getAll('meds'), medLogs: getAll('medLogs'), bills: getAll('bills'), people: getAll('people') }, new Date());
    if (!list.length) return;
    const fresh = bundle(await claim(list)); if (!fresh.length) return;
    if (document.hidden) channel?.postMessage(fresh); else showToasts(fresh);
    if (system) for (const r of fresh) await notify(r);
  };
  // a folga dá tempo de a sincronização trazer o que já foi feito em outro aparelho
  const soon = () => { clearTimeout(late); if (!document.hidden) late = setTimeout(check, 3000); };
  soon(); const every = setInterval(check, 30_000); document.addEventListener('visibilitychange', soon);
  return () => { stopDevice(); clearTimeout(late); clearInterval(every); document.removeEventListener('visibilitychange', soon); channel?.close(); };
}
