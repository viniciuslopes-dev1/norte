/** Primeira abertura: três passos sob o arco do sol, que sobe até o meio-dia. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Cloud, Sparkles, Sunrise } from 'lucide-react';
import { Logo } from '@/app/Logo';
import { FIXED, MODULES } from '@/app/nav';
import { loadDemo } from '@/lib/demo';
import { getDoc, setSettings } from '@/lib/store';
import { signOut, syncNow, useSync } from '@/lib/sync';
import { Button, IconButton, Input } from '@/ui';
import { AccountForm } from './Account';
import './ajustes.css';
import './onboarding.css';

const OPTIONAL = MODULES.filter((m) => !FIXED.includes(m.id));

/** O sol desliza pelo arco até `to` (0 = nascente, 1 = meio-dia). */
function SunArc({ to }: { to: number }) {
  const ref = useRef<HTMLDivElement>(null); const [box, setBox] = useState({ w: 0, h: 0 }); const [v, setV] = useState(0); const cur = useRef(0);
  useLayoutEffect(() => { const el = ref.current!; const f = () => setBox({ w: el.clientWidth, h: el.clientHeight }); const ro = new ResizeObserver(f); ro.observe(el); f(); return () => ro.disconnect(); }, []);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cur.current = to; setV(to); return; }
    const from = cur.current; const t0 = performance.now(); let id = 0;
    const step = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 1100)); cur.current = from + (to - from) * (1 - (1 - k) ** 4); setV(cur.current); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [to]);
  const big = box.w >= 900; const r = big ? 46 : 26; const rx = box.w / 2 - (big ? 90 : 44); const base = box.h - (big ? 0 : 2); const ry = base - r - (big ? 44 : 22); const cx = box.w / 2;
  const a = Math.PI * (1 - v / 2); const x = cx + Math.cos(a) * rx; const y = base - Math.sin(a) * ry; const start = `M${cx - rx} ${base}`;
  return <div className="ob-arc" ref={ref} aria-hidden>{rx > 0 && <svg width={box.w} height={box.h}>
    <path className="ob-line" d={`${start}A${rx} ${ry} 0 0 1 ${cx + rx} ${base}`} />
    <path className="ob-past" d={`${start}A${rx} ${ry} 0 0 1 ${x} ${y}`} />
    <circle className="ob-halo" cx={x} cy={y} r={r + 9} /><circle className="ob-sun" cx={x} cy={y} r={r} />
  </svg>}</div>;
}

type Step = 'nome' | 'telas' | 'inicio' | 'conta';
const SUN: Record<Step, number> = { nome: .2, telas: .6, inicio: 1, conta: 1 };

export default function Onboarding() {
  const [step, setStep] = useState<Step>('nome'); const [back, setBack] = useState<Step>('inicio'); const [name, setName] = useState(''); const [hidden, setHidden] = useState<string[]>([]); const [waiting, setWaiting] = useState(false);
  const sync = useSync(); const dialog = useRef<HTMLDialogElement>(null); const title = useRef<HTMLHeadingElement>(null); const first = useRef(true);

  useEffect(() => {
    const d = dialog.current!; const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; if (!d.open) d.showModal();
    const reopen = () => { if (d.isConnected && !d.open) d.showModal(); }; d.addEventListener('close', reopen); // Esc duas vezes fecha à força
    return () => { d.removeEventListener('close', reopen); document.documentElement.style.overflow = o; if (d.open) d.close(); };
  }, []);
  useEffect(() => { if (first.current) { first.current = false; return; } title.current?.focus(); dialog.current?.scrollTo(0, 0); }, [step, waiting]);

  const choices = () => ({ name: name.trim(), hiddenModules: hidden });
  const finish = (demo: boolean) => { if (demo) loadDemo(); setSettings({ ...choices(), onboarded: true }); };
  // Nada é gravado antes de a nuvem responder: um registro novo aqui venceria os ajustes que a conta já tem.
  useEffect(() => {
    if (!waiting || !sync.user || sync.status !== 'em-dia') return;
    setSettings(getDoc('settings', 'settings') ? { onboarded: true } : { ...choices(), onboarded: true });
  }, [waiting, sync.user, sync.status]);

  const toAccount = (from: Step) => { setBack(from); setStep('conta'); };
  const failed = waiting && (sync.status === 'erro' || sync.status === 'offline'); const busy = !!sync.user && sync.status === 'sincronizando';
  const n = { nome: 1, telas: 2, inicio: 3, conta: 3 }[step]; const prev: Step | null = waiting ? null : step === 'telas' ? 'nome' : step === 'inicio' ? 'telas' : step === 'conta' ? back : null;

  const heading = (text: string) => <h1 id="ob-title" ref={title} tabIndex={-1}>{text}</h1>;
  return <dialog ref={dialog} className={`ob ob-${step}`} aria-labelledby="ob-title" onCancel={(e) => { e.preventDefault(); if (prev) setStep(prev); }}>
    <header className="ob-top">{prev ? <IconButton icon={ArrowLeft} label="Voltar" onClick={() => setStep(prev)} /> : <span className="ob-gap" />}<Logo size={34} /><span className="ob-count">{step === 'conta' ? '' : <><span className="sr">Passo </span>{n} de 3</>}</span></header>
    <SunArc to={SUN[step]} />
    <div className="ob-body" key={step + waiting}>
      {step === 'nome' && <form className="ob-step" onSubmit={(e) => { e.preventDefault(); setStep('telas'); }}>
        {heading('Bom ter você aqui')}<p>O Norte junta agenda, tarefas, notas, dinheiro e rotina num lugar só. Como você quer ser chamado?</p>
        <Input autoFocus aria-label="Seu nome" placeholder="Seu nome" value={name} maxLength={40} autoComplete="given-name" enterKeyHint="next" onChange={(e) => setName(e.target.value)} />
        <Button type="submit" variant="sun">{name.trim() ? 'Continuar' : 'Continuar sem nome'}</Button>
        <button type="button" className="ob-link" onClick={() => toAccount('nome')}>Já tenho conta</button>
      </form>}
      {step === 'telas' && <div className="ob-step">
        {heading(name.trim() ? `${name.trim()}, o que você quer organizar?` : 'O que você quer organizar?')}<p>Hoje, Agenda e Tarefas vêm sempre. Desligue o que não usa; dá para religar em Ajustes.</p>
        <div className="ob-mods" role="group" aria-label="Telas">{OPTIONAL.map((m) => { const on = !hidden.includes(m.id); return <button type="button" key={m.id} aria-pressed={on} onClick={() => setHidden(on ? [...hidden, m.id] : hidden.filter((x) => x !== m.id))}><m.icon size={19} aria-hidden />{m.label}</button>; })}</div>
        <Button variant="sun" onClick={() => setStep('inicio')}>Continuar</Button>
      </div>}
      {step === 'inicio' && <div className="ob-step">
        {heading('Como você quer começar?')}
        <div className="ob-ways">
          <button type="button" disabled={busy} onClick={() => finish(false)}><Sunrise size={26} aria-hidden /><span><b>Começar do zero</b>Tudo em branco, pronto para a sua rotina</span></button>
          <button type="button" disabled={busy} onClick={() => finish(true)}><Sparkles size={26} aria-hidden /><span><b>Ver com exemplos</b>Uma rotina inventada para explorar. Você apaga em Ajustes</span></button>
          {!sync.user && <button type="button" onClick={() => toAccount('inicio')}><Cloud size={26} aria-hidden /><span><b>Já tenho conta</b>Trazer o que está nos meus outros aparelhos</span></button>}
        </div>
      </div>}
      {step === 'conta' && !waiting && <div className="ob-step">{heading('Que bom que voltou')}<AccountForm sun onSignedIn={() => setWaiting(true)} /></div>}
      {step === 'conta' && waiting && <div className="ob-step" aria-live="polite">
        {heading(failed ? 'Não consegui buscar seus dados' : 'Buscando seus dados')}<p>{failed ? (sync.status === 'offline' ? 'A internet caiu. Tente de novo quando ela voltar.' : sync.error) : 'Leva alguns segundos na primeira vez.'}</p>
        {failed && <><Button variant="sun" onClick={() => void syncNow()}>Tentar de novo</Button><button type="button" className="ob-link" onClick={() => { void signOut(false).then(() => { setWaiting(false); setStep('inicio'); }); }}>Continuar sem conta</button></>}
      </div>}
    </div>
  </dialog>;
}
