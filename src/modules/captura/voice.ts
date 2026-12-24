/** Ditado pelo próprio navegador (Chrome, Edge, Safari). Onde não existe, o botão não aparece. */
import { useEffect, useRef, useState } from 'react';
import { toast } from '@/ui';

interface Rec { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;

export function useVoice(onText: (t: string) => void) {
  const [on, setOn] = useState(false); const rec = useRef<Rec | null>(null); const cb = useRef(onText);
  useEffect(() => { cb.current = onText; });
  useEffect(() => () => { if (rec.current) { rec.current.onend = rec.current.onresult = rec.current.onerror = null; rec.current.abort(); } }, []);
  const start = (before: string) => {
    if (!Ctor) return; const r = new Ctor(); rec.current = r; r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => cb.current([before.trim(), Array.from(e.results, (x) => x[0].transcript).join('').trim()].filter(Boolean).join(' '));
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Libere o microfone nas permissões do navegador'); else if (e.error === 'no-speech') toast('Não ouvi nada, tente de novo'); else if (e.error !== 'aborted') toast('O ditado não funcionou agora'); };
    r.onend = () => { setOn(false); rec.current = null; };
    try { r.start(); setOn(true); } catch { rec.current = null; toast('O ditado não funcionou agora'); }
  };
  return { supported: !!Ctor, on, start, stop: () => rec.current?.stop() };
}
