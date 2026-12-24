import { useState, useSyncExternalStore } from 'react';
import { CloudOff, RefreshCw, Trash2 } from 'lucide-react';
import { Mark } from '@/app/Logo';
import { fmt, plural, useNow } from '@/lib/dates';
import { hasDemo } from '@/lib/demo';
import { onLocalWrite } from '@/lib/store';
import { pendingCount, signIn, signOut, signUp, syncNow, useSync } from '@/lib/sync';
import { Button, Field, Input, Segmented, Sheet, toast } from '@/ui';

export const usePending = () => useSyncExternalStore(onLocalWrite, pendingCount);

/** Entrar ou criar conta. Quem chama decide o que fazer quando a pessoa entrar. */
export function AccountForm({ initial = 'entrar', onSignedIn, sun }: { initial?: 'entrar' | 'criar'; onSignedIn: () => void; sun?: boolean }) {
  const [mode, setMode] = useState(initial); const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [sent, setSent] = useState(false);
  const submit = async () => {
    const mail = email.trim(); setErr('');
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setErr('Confira o e-mail: parece incompleto.');
    if (mode === 'criar' ? pass.length < 6 : !pass) return setErr(mode === 'criar' ? 'A senha precisa ter pelo menos 6 caracteres.' : 'Digite a senha.');
    setBusy(true);
    try {
      if (mode === 'criar' && (await signUp(mail, pass))) return setSent(true);
      if (mode === 'entrar') await signIn(mail, pass);
      onSignedIn();
    } catch (e) { setErr((e as Error).message || 'Não deu certo. Tente de novo.'); } finally { setBusy(false); }
  };
  if (sent) return <div className="stack aj-form"><h3>Confirme seu e-mail</h3><p>Enviamos um link para {email.trim()}. Abra-o e depois entre aqui com a mesma senha.</p><Button variant={sun ? 'sun' : 'primary'} onClick={() => { setSent(false); setMode('entrar'); }}>Já confirmei, entrar</Button></div>;
  return <form className="stack aj-form" noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); void submit(); }}>
    <Segmented label="Entrar ou criar conta" value={mode} onChange={(m) => { setMode(m); setErr(''); }} options={[{ value: 'entrar', label: 'Entrar' }, { value: 'criar', label: 'Criar conta' }]} />
    <Field label="E-mail"><Input type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
    <div className="aj-pass"><Field label="Senha" hint={mode === 'criar' ? 'Pelo menos 6 caracteres' : undefined}><Input type={show ? 'text' : 'password'} name="password" autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value)} /></Field><button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Mostrar'}<span className="sr"> senha</span></button></div>
    {err && <p className="aj-error" role="alert">{err}</p>}
    <Button type="submit" variant={sun ? 'sun' : 'primary'} disabled={busy}>{busy ? 'Um instante' : mode === 'criar' ? 'Criar conta' : 'Entrar'}</Button>
    <p className="small aj-note">{mode === 'criar' ? 'O cadastro é fechado: só e-mails autorizados conseguem criar conta. ' : ''}É o mesmo login do app Gibiteca. Se você já usa um, entre com o mesmo e-mail e senha.</p>
  </form>;
}

const ago = (t: number, now: Date) => { const m = Math.floor((+now - t) / 60_000); return m < 1 ? 'agora há pouco' : m < 60 ? `há ${m} min` : `às ${fmt(new Date(t), 'HH:mm')}`; };

export function AccountPanel({ onClearDemo }: { onClearDemo: () => void }) {
  const sync = useSync(); const pending = usePending(); const now = useNow(); const [form, setForm] = useState<'entrar' | 'criar' | null>(null); const [leaving, setLeaving] = useState(false);
  const { user, status } = sync; const items = plural(pending, 'item', 'itens');
  const title = !user ? 'Seus dados moram só neste aparelho' : { local: 'Conectando', sincronizando: 'Sincronizando', 'em-dia': 'Tudo sincronizado', offline: 'Sem internet', erro: 'Não consegui sincronizar' }[status];
  const text = !user ? 'Entre na sua conta para abrir a mesma vida no celular e no computador.'
    : status === 'erro' ? `${sync.error ?? 'Algo deu errado.'} O que você fez está guardado aqui.`
    : status === 'offline' ? 'Continue usando. Envio tudo quando a internet voltar.'
    : status === 'em-dia' && !pending ? 'O que você muda aqui aparece nos outros aparelhos.' : 'Buscando novidades e enviando o que mudou.';
  return <section className="aj-account" aria-label="Conta e sincronização">
    <div className="aj-account-in">
      <div className={`aj-orb is-${user ? status : 'local'}`} aria-hidden><Mark size={92} /></div>
      <h2 aria-live="polite">{title}</h2><p>{text}</p>
      {user && <dl><div><dt>Conta</dt><dd>{user.email}</dd></div><div><dt>Esperando envio</dt><dd>{pending ? items : 'Nada'}</dd></div><div><dt>Última vez</dt><dd>{sync.lastSync ? ago(sync.lastSync, now) : 'Ainda não'}</dd></div></dl>}
      <div className="aj-account-actions">{user
        ? <><Button variant="sun" icon={RefreshCw} disabled={status === 'sincronizando'} onClick={() => void syncNow()}>Sincronizar agora</Button><Button className="aj-line" onClick={() => setLeaving(true)}>Sair da conta</Button></>
        : <><Button variant="sun" onClick={() => setForm('entrar')}>Entrar</Button><Button className="aj-line" onClick={() => setForm('criar')}>Criar conta</Button></>}</div>
      {!user && <p className="aj-account-note">O cadastro é fechado a e-mails autorizados. O login é o mesmo do app Gibiteca.</p>}
    </div>
    <Sheet open={!!form} onClose={() => setForm(null)} title="Conta do Norte">
      {hasDemo() && <div className="aj-warn"><p>Os itens de exemplo ainda estão aqui e iriam junto para a sua conta.</p><Button small variant="soft" onClick={onClearDemo}>Apagar exemplos</Button></div>}
      {form && <AccountForm initial={form} onSignedIn={() => { setForm(null); toast('Você entrou. Buscando seus dados'); }} />}
    </Sheet>
    <LeaveSheet open={leaving} onClose={() => setLeaving(false)} pending={pending} />
  </section>;
}

function LeaveSheet({ open, onClose, pending }: { open: boolean; onClose: () => void; pending: number }) {
  const [busy, setBusy] = useState(false); const { status } = useSync();
  const leave = async (wipe: boolean) => { setBusy(true); try { await signOut(wipe); toast('Você saiu da conta'); onClose(); } catch { toast('Não consegui sair. Tente de novo.'); } finally { setBusy(false); } };
  return <Sheet open={open} onClose={onClose} title="Sair da conta">
    {pending > 0
      ? <div className="aj-warn" role="alert"><p><b>{plural(pending, 'item ainda não foi enviado', 'itens ainda não foram enviados')}.</b> Se apagar os dados deste aparelho agora, isso se perde.</p><Button small variant="soft" disabled={status === 'sincronizando'} onClick={() => void syncNow()}>{status === 'sincronizando' ? 'Enviando' : 'Enviar antes'}</Button></div>
      : <p className="muted">Tudo já está na nuvem. O que fazer com a cópia que está aqui?</p>}
    <div className="items">
      <button type="button" className="item" disabled={busy} onClick={() => void leave(false)}><CloudOff size={22} aria-hidden /><span className="item-main"><span className="item-title">Sair e manter os dados aqui</span><span className="item-sub aj-block">Bom para o seu próprio aparelho. As mudanças deixam de ir para a nuvem.</span></span></button>
      <button type="button" className="item aj-danger" disabled={busy} onClick={() => void leave(true)}><Trash2 size={22} aria-hidden /><span className="item-main"><span className="item-title">Sair e apagar deste aparelho</span><span className="item-sub aj-block">Bom para aparelho emprestado. Na nuvem {pending ? 'fica só o que já foi enviado' : 'tudo continua guardado'}.</span></span></button>
    </div>
  </Sheet>;
}
