/** Texto em edição de uma nota: grava sozinho, recebe o que chega de outro aparelho e nunca descarta o que foi digitado. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { create, getDoc, remove, update, useDoc } from '@/lib/store';
import type { Note } from '@/lib/types';
import { toast } from '@/ui';
import { isBlank, newNote } from './notes';

type Text = Pick<Note, 'title' | 'body'>;
const RESCUE = 'norte-nota-resgate';
/** Fechar a página pode cortar a gravação no IndexedDB. A última edição fica também aqui, que é síncrono, e volta na próxima abertura. */
function recover() {
  try {
    const n: Note | null = JSON.parse(localStorage.getItem(RESCUE) ?? 'null'); localStorage.removeItem(RESCUE); if (!n) return;
    const d = getDoc('notes', n.id);
    if (!d) create('notes', n); else if (d.updatedAt < n.updatedAt) update('notes', n.id, { title: n.title, body: n.body });
  } catch { /* sem localStorage */ }
}
recover();

const FIELDS = ['title', 'body'] as const;

export function useNoteText(id: string, draft: boolean, defaults: Partial<Note>, onCreated: () => void) {
  const doc = useDoc('notes', id);
  const [text, setText] = useState<Text>(() => ({ title: doc?.title ?? '', body: doc?.body ?? '' }));
  const [saved, setSaved] = useState(true);
  /** o que está na tela e o que a loja tinha na última vez que coincidiram */
  const cur = useRef(text); const base = useRef(text); const last = useRef(doc);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined); const born = useRef(false);

  const flush = useCallback(() => {
    clearTimeout(timer.current); setSaved(true);
    const mine = cur.current; const old = base.current;
    const changed = FIELDS.filter((f) => mine[f] !== old[f]); if (!changed.length) return;
    const now = getDoc('notes', id);
    if (!now) {
      // apagada em outro aparelho enquanto a pessoa escrevia: o texto dela volta a existir
      if (last.current) create('notes', { ...last.current, ...mine, id });
    } else {
      const lost = changed.includes('body') && now.body !== old.body && now.body !== mine.body;
      if (lost) { newNote({ title: `${now.title || 'Nota'} (versão de outro aparelho)`, body: now.body, notebook: now.notebook, tags: now.tags, tone: now.tone }); toast('A nota mudou em outro aparelho. Guardei as duas versões.'); }
      const patch: Partial<Text> = {}; for (const f of changed) patch[f] = mine[f];
      base.current = { title: now.title, body: now.body, ...patch }; cur.current = base.current; setText(base.current);
      update('notes', id, patch); return;
    }
    base.current = mine;
  }, [id]);

  /** Garante que o rascunho já é uma nota de verdade. */
  const ensure = useCallback(() => {
    if (getDoc('notes', id) || !draft || born.current) return;
    born.current = true; base.current = cur.current;
    last.current = newNote({ ...defaults, ...cur.current, id }); onCreated();
  }, [id, draft, defaults, onCreated]);

  const change = useCallback((p: Partial<Text>, now = false) => {
    cur.current = { ...cur.current, ...p }; setText(cur.current);
    if (draft && !born.current) { if (!isBlank(cur.current)) ensure(); return; }
    setSaved(false); clearTimeout(timer.current);
    if (now) flush(); else timer.current = setTimeout(flush, 400);
  }, [draft, ensure, flush]);

  useEffect(() => {
    if (!doc) return;
    last.current = doc; const c = { ...cur.current }; const b = { ...base.current };
    for (const f of FIELDS) if (c[f] === b[f] && doc[f] !== b[f]) { c[f] = doc[f]; b[f] = doc[f]; }
    if (FIELDS.some((f) => c[f] !== cur.current[f])) { cur.current = c; setText(c); }
    base.current = b;
  }, [doc]);

  useEffect(() => {
    const leave = () => { flush(); const d = getDoc('notes', id); try { if (d && !isBlank(d)) localStorage.setItem(RESCUE, JSON.stringify(d)); } catch { /* sem espaço */ } };
    const vis = () => { if (document.visibilityState === 'hidden') leave(); else try { localStorage.removeItem(RESCUE); } catch { /* idem */ } };
    document.addEventListener('visibilitychange', vis); addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', leave); flush();
      const d = getDoc('notes', id); if (born.current && d && isBlank(d)) remove('notes', id);
    };
  }, [flush, id]);

  return { doc, text, saved, change, flush, ensure };
}
