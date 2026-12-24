import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ListChecks, SunMedium, X } from 'lucide-react';
import { Button, IconButton, cx } from '@/ui';
import type { Recipe } from '@/lib/types';

/** Mantém a tela ligada; o navegador solta a trava ao trocar de aba, então pede de novo na volta. */
function useScreenOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let lock: WakeLockSentinel | null = null; let gone = false;
    const get = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try { const l = await navigator.wakeLock.request('screen'); if (gone) { l.release(); return; } lock = l; setOn(true); l.addEventListener('release', () => { if (!gone) setOn(false); }); } catch { /* sem suporte ou bateria fraca */ }
    };
    get(); document.addEventListener('visibilitychange', get);
    return () => { gone = true; document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}); };
  }, []);
  return on;
}

export function CookMode({ recipe, steps, lines, onClose }: { recipe: Recipe; steps: string[]; lines: string[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null); const [i, setI] = useState(0); const [list, setList] = useState(false); const [got, setGot] = useState<Set<number>>(new Set());
  const on = useScreenOn(); const last = i === steps.length - 1;
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.querySelector<HTMLElement>('footer .btn')?.focus(); const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = o; d.close(); }; }, []);
  const move = (n: number) => { setList(false); setI((v) => Math.max(0, Math.min(steps.length - 1, v + n))); };
  const tick = (k: number) => { const s = new Set(got); if (!s.delete(k)) s.add(k); setGot(s); };
  return <dialog ref={ref} className={`cdp-cook tone-${recipe.tone}`} aria-label={`Cozinhando ${recipe.name}`} onCancel={(e) => { e.preventDefault(); onClose(); }} onKeyDown={(e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }}>
    <header><strong className="trunc">{recipe.name}</strong>{on && <span><SunMedium size={16} aria-hidden />Tela ligada</span>}<IconButton icon={X} label="Sair do modo cozinhar" onClick={onClose} /></header>
    <div className="cdp-cook-bar" aria-hidden>{steps.map((_, k) => <i key={k} className={cx(k <= i && 'on')} />)}</div>
    <main>{list ? <><h2>Ingredientes</h2><ul>{lines.map((l, k) => <li key={k}><label><input type="checkbox" checked={got.has(k)} onChange={() => tick(k)} />{l}</label></li>)}</ul></>
      : <div key={i} aria-live="polite"><span>Passo {i + 1} de {steps.length}</span><p className={cx(steps[i].length > 150 && 'is-long')}>{steps[i]}</p></div>}</main>
    <footer><IconButton icon={ChevronLeft} label="Passo anterior" disabled={i === 0 && !list} onClick={() => (list ? setList(false) : move(-1))} />
      {lines.length > 0 && <IconButton icon={ListChecks} label="Ingredientes" aria-pressed={list} onClick={() => setList(!list)} />}
      <Button onClick={() => (list ? setList(false) : last ? onClose() : move(1))}>{list ? 'Voltar ao passo' : last ? 'Pronto, terminei' : 'Próximo passo'}</Button></footer>
  </dialog>;
}
