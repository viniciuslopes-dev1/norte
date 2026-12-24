import { useEffect, useState } from 'react';
import { fmt } from '@/lib/dates';
import { Button, Field, Input, Sheet, toast } from '@/ui';
import { askReset, clearPin, RESET_MIN, setPin, unlock, useLock } from './lock';

const digits = (s: string) => s.replace(/\D/g, '').slice(0, 8);
const pinProps = { type: 'password', inputMode: 'numeric', autoComplete: 'off', maxLength: 8 } as const;

export function LockScreen() {
  const { pin } = useLock(); const [v, setV] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [forgot, setForgot] = useState(false); const [now, setNow] = useState(Date.now);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const wait = Math.max(0, Math.ceil(((pin?.until ?? 0) - now) / 1000)); const reset = pin?.resetAt;
  const submit = async () => {
    if (busy || wait || v.length < 4) return;
    setBusy(true); const ok = await unlock(v); setNow(Date.now()); setBusy(false);
    if (!ok) { setErr('PIN incorreto. Tente de novo.'); setV(''); }
  };
  return <div className="page dia-lock">
    <svg viewBox="0 0 148 84" aria-hidden><path d="M14 70a60 60 0 0 1 120 0" className="dia-lock-arc" /><path d="M62 70V56a12 12 0 0 1 24 0v14" className="dia-lock-arc is-solid" /><path d="M50 70a24 24 0 0 1 48 0z" className="dia-sun" /><path d="M4 70h140" className="dia-lock-line" /></svg>
    <h1>Diário trancado</h1>
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label="PIN" error={wait ? `Muitas tentativas. Espere ${wait} segundos.` : err}><Input {...pinProps} autoFocus value={v} disabled={wait > 0} onChange={(e) => { setV(digits(e.target.value)); setErr(''); }} /></Field>
      <Button type="submit" block disabled={busy || wait > 0 || v.length < 4}>Abrir diário</Button>
    </form>
    {!reset ? <Button variant="ghost" onClick={() => setForgot(true)}>Esqueci o PIN</Button>
      : reset > now ? <div className="dia-lock-reset"><p>O PIN será liberado às {fmt(new Date(reset), 'HH:mm')}. Seus textos continuam guardados.</p><Button variant="ghost" onClick={() => askReset(false)}>Cancelar pedido</Button></div>
      : <div className="dia-lock-reset"><p>Pronto. Você já pode abrir sem o PIN antigo.</p><Button variant="soft" onClick={() => { clearPin(); toast('PIN removido. Crie outro no menu do diário.'); }}>Remover PIN e abrir</Button></div>}
    <Sheet open={forgot} onClose={() => setForgot(false)} title="Redefinir o PIN" footer={<><Button variant="ghost" onClick={() => setForgot(false)}>Voltar</Button><Button onClick={() => { askReset(true); setForgot(false); }}>Pedir liberação</Button></>}>
      <p>Daqui a {RESET_MIN} minutos o diário deixa remover o PIN antigo. A espera existe para que outra pessoa com o seu aparelho na mão não abra na hora.</p>
      <p className="muted">Nada do que você escreveu será apagado. Lembrou o PIN? É só digitar, e o pedido é cancelado.</p>
    </Sheet>
  </div>;
}

export function PinSheet({ open, onClose, changing }: { open: boolean; onClose: () => void; changing: boolean }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [err, setErr] = useState('');
  const close = () => { setA(''); setB(''); setErr(''); onClose(); };
  const submit = async () => {
    if (a.length < 4) return setErr('Use de 4 a 8 números.');
    if (a !== b) return setErr('Os dois PINs não são iguais.');
    try { await setPin(a); close(); toast(changing ? 'PIN trocado' : 'PIN criado'); } catch { setErr('Este navegador não deixou guardar o PIN.'); }
  };
  return <Sheet open={open} onClose={close} onSubmit={submit} title={changing ? 'Trocar o PIN' : 'Trancar com PIN'} footer={<><Button variant="ghost" onClick={close}>Cancelar</Button><Button type="submit">Salvar PIN</Button></>}>
    <p className="muted">O PIN é uma tranca de tela deste diário, só neste aparelho. Ele não criptografa os textos: quem tiver acesso técnico ao aparelho, a um backup ou à sua conta ainda consegue ler. Outras telas do Norte também podem mostrar trechos.</p>
    <Field label="Novo PIN" hint="De 4 a 8 números"><Input {...pinProps} autoComplete="new-password" value={a} onChange={(e) => { setA(digits(e.target.value)); setErr(''); }} /></Field>
    <Field label="Repita o PIN" error={err}><Input {...pinProps} autoComplete="new-password" value={b} onChange={(e) => { setB(digits(e.target.value)); setErr(''); }} /></Field>
    <p className="small muted">A tranca volta ao recarregar o app ou depois de 5 minutos com ele fora da tela.</p>
  </Sheet>;
}
