/**
 * Salvamento do diário. Cada tecla vai na hora para um rascunho no localStorage (síncrono, sobrevive a
 * fechar a aba no meio da frase); a loja recebe o texto pouco depois. O rascunho só some com a loja já gravada.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { create, getDoc, remove, useDoc } from '@/lib/store';
import type { Day, JournalEntry } from '@/lib/types';

export type Fields = Pick<JournalEntry, 'mood' | 'text' | 'gratitude' | 'highlight' | 'tags'>;
const BLANK: Fields = { text: '', gratitude: [], tags: [] };
const PREFIX = 'norte:diario:rascunho:';
const pick = (e: JournalEntry | undefined): Fields => (e ? { mood: e.mood, text: e.text ?? '', gratitude: e.gratitude ?? [], highlight: e.highlight, tags: e.tags ?? [] } : BLANK);
const isBlank = (f: Fields) => !f.mood && !f.text.trim() && !f.highlight?.trim() && !f.tags.length && !f.gratitude.some((g) => g.trim());

function save(day: Day, patch: Partial<Fields>) {
  const cur = getDoc('journal', day); const next = { ...pick(cur), ...patch };
  if (isBlank(next)) { if (cur) remove('journal', day); return; }
  create('journal', { ...cur, ...next, id: day, day });
}
// JSON descarta undefined; null guarda "a pessoa limpou este campo"
const stash = (day: Day, patch: Partial<Fields>) => { try { localStorage.setItem(PREFIX + day, JSON.stringify({ at: Date.now(), patch }, (_, v) => v ?? null)); } catch { /* sem espaço: resta a loja */ } };
const peek = (day: Day) => { try { return localStorage.getItem(PREFIX + day); } catch { return null; } };
const unstash = (day: Day) => { try { localStorage.removeItem(PREFIX + day); } catch { /* idem */ } };

/** Recupera o que ficou no rascunho quando a página fechou antes de gravar. */
export function recoverDrafts() {
  try {
    for (const k of Object.keys(localStorage).filter((x) => x.startsWith(PREFIX))) {
      const day = k.slice(PREFIX.length);
      try {
        const { at, patch } = JSON.parse(localStorage.getItem(k)!);
        for (const f of Object.keys(patch)) patch[f] ??= undefined;
        if (at > (getDoc('journal', day)?.updatedAt ?? 0)) save(day, patch);
      } catch { /* rascunho ilegível */ }
      localStorage.removeItem(k);
    }
  } catch { /* sem localStorage */ }
}

/** O que está pendente cobre o que está na loja, campo a campo; mudanças vindas de outro aparelho aparecem sozinhas. */
export function useDraft(day: Day) {
  const entry = useDoc('journal', day);
  const [pending, setPending] = useState<Partial<Fields>>({});
  const box = useRef<Partial<Fields>>({}); const timer = useRef(0);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const patch = box.current; if (!Object.keys(patch).length) return;
    box.current = {}; save(day, patch); setPending({});
    const raw = peek(day); setTimeout(() => { if (peek(day) === raw) unstash(day); }, 1500);
  }, [day]);

  const edit = useCallback((patch: Partial<Fields>, now = false) => {
    box.current = { ...box.current, ...patch }; setPending(box.current); stash(day, box.current);
    clearTimeout(timer.current);
    if (now) flush(); else timer.current = window.setTimeout(flush, 600);
  }, [day, flush]);

  const discard = useCallback(() => { clearTimeout(timer.current); box.current = {}; setPending({}); unstash(day); return remove('journal', day); }, [day]);

  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', hide); addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', flush); flush(); };
  }, [flush]);

  return { entry, value: { ...pick(entry), ...pending }, saving: Object.keys(pending).length > 0, edit, flush, discard };
}
