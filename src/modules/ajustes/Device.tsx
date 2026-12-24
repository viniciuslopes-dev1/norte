import { useEffect, useState } from 'react';
import { BellRing, MonitorDown, SquarePlus } from 'lucide-react';
import { setSettings, useSettings } from '@/lib/store';
import { Button, toast, Toggle } from '@/ui';
import { install, isAndroid, isIOS, useInstall } from './device';
import { notify, permission } from './reminders';

/** Ícone de compartilhar do iPhone, para a pessoa reconhecer na tela. */
const ShareIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="ícone de compartilhar, um quadrado com seta para cima"><path d="M8 9.5H5.8v11h12.4v-11H16M12 15V3.2M8.4 6.6 12 3l3.6 3.6" /></svg>;

export function InstallBox() {
  const state = useInstall();
  if (state === 'instalado') return <p className="aj-lead">O Norte já está instalado neste aparelho.</p>;
  if (state === 'pronto') return <><p className="aj-lead">Abre em tela cheia, com ícone próprio, e funciona sem internet.</p><Button icon={MonitorDown} onClick={async () => { if (await install()) toast('Norte instalado'); }}>Instalar o Norte</Button></>;
  if (state === 'ios') return <>
    <ol className="aj-steps">
      <li><span className="aj-step-art"><ShareIcon /></span><span>Toque em <b>Compartilhar</b> no Safari. Se não achar, abra antes o botão de três pontos.</span></li>
      <li><span className="aj-step-art"><SquarePlus size={24} strokeWidth={1.8} aria-hidden /></span><span>Role a lista e escolha <b>Adicionar à Tela de Início</b>.</span></li>
      <li><span className="aj-step-art"><img src="./apple-touch-icon.png" alt="" width={28} height={28} /></span><span>Toque em <b>Adicionar</b> e abra o Norte pelo ícone novo.</span></li>
    </ol>
    <p className="small muted">O app instalado guarda os dados separado do Safari. Entre na sua conta por lá, ou leve um backup, para encontrar o que já anotou.</p>
  </>;
  return <><p className="aj-lead">{isAndroid() ? <>No Chrome, abra o menu de três pontos e toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</> : <>No Chrome ou no Edge, clique no ícone de instalar no fim da barra de endereço. No Safari do Mac, use Arquivo e depois <b>Adicionar ao Dock</b>.</>}</p><p className="small muted">Se a opção não aparecer, o app talvez já esteja instalado ou este navegador não instala apps.</p></>;
}

export function NoticeBox() {
  const s = useSettings(); const state = useInstall(); const [perm, setPerm] = useState(permission);
  useEffect(() => { const f = () => setPerm(permission()); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const allow = async () => { const r = permission() === 'default' ? await Notification.requestPermission() : permission(); setPerm(r); return r === 'granted'; };
  const change = async (on: boolean) => { if (!on) return setSettings({ notifications: false }); if (await allow()) setSettings({ notifications: true }); };
  const test = async () => { if (!(await notify({ key: `teste/${Date.now()}`, title: 'Os avisos estão funcionando', body: 'É assim que o Norte vai chamar você.', route: 'hoje' }))) toast('O aparelho não deixou mostrar o aviso'); };
  const on = s.notifications && perm === 'granted';
  return <div className="stack">
    {perm === 'sem-suporte'
      ? <p>{isIOS() && state !== 'instalado' ? 'No iPhone, os avisos do sistema só funcionam com o Norte instalado na Tela de Início.' : 'Este navegador não tem avisos do sistema.'} Com o app aberto, os lembretes aparecem na tela.</p>
      : <Toggle label="Avisos do sistema neste aparelho" hint="Compromissos, tarefas e hábitos com hora, remédios, contas e aniversários" checked={on} onChange={(v) => void change(v)} />}
    {perm === 'denied' && <div className="aj-warn"><p><b>Os avisos estão bloqueados.</b> Libere as notificações do Norte nas configurações do {state === 'instalado' ? 'aparelho' : 'navegador, no cadeado ao lado do endereço'}, e volte aqui.</p></div>}
    {on && <Button variant="soft" className="aj-self" icon={BellRing} onClick={() => void test()}>Mandar um aviso de teste</Button>}
    <p className="small muted">Os avisos chegam enquanto o Norte está aberto, mesmo em segundo plano. Com ele fechado, não chegam. Para ser avisado sempre, exporte seus compromissos para o calendário do celular pela <a href="#agenda">Agenda</a>.</p>
  </div>;
}
