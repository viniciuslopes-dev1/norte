import { useSyncExternalStore } from 'react';
/** Rotas no hash: '#modulo' ou '#modulo/param'. */
const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'hoje';
export function go(route: string, replace = false) {
  const h = '#' + route.split('/').map(encodeURIComponent).join('/');
  if (replace) { history.replaceState(null, '', h); window.dispatchEvent(new HashChangeEvent('hashchange')); } else location.hash = h;
}
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export function useRoute(): { module: string; param?: string } {
  const r = useSyncExternalStore(sub, read); const i = r.indexOf('/');
  return i < 0 ? { module: r } : { module: r.slice(0, i), param: r.slice(i + 1) };
}
