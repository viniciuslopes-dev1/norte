import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { CalendarDays, CheckCircle2, LayoutGrid, Plus, Search, Sunrise } from 'lucide-react';
import { MODULES, GROUPS } from './nav';
import { OverlayHost, openQuick } from './overlay';
import { Button, cx, Empty, Sheet, toast, Toaster } from '@/ui';
import { useRoute } from '@/lib/router';
import { useSettings } from '@/lib/store';
import { useSync } from '@/lib/sync';
import { Logo } from './Logo';
import { startReminders } from '@/modules/ajustes/reminders';
import { MiniTimer } from '@/modules/foco/MiniTimer';
import { startSkins } from '@/modules/conquistas/skins';
import './shell.css';
const Onboarding = lazy(() => import('@/modules/ajustes/Onboarding'));

const SYNC = { local: 'Só neste aparelho', sincronizando: 'Sincronizando', 'em-dia': 'Tudo sincronizado', offline: 'Sem internet', erro: 'Erro ao sincronizar' };

class Guard extends Component<{ children: ReactNode }, { err?: Error }> {
  state: { err?: Error } = {};
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(e: Error) { console.error(e); }
  render() { return this.state.err ? <div className="page"><Empty title="Esta tela travou" action={<Button onClick={() => location.reload()}>Recarregar</Button>}>Seus dados continuam salvos. Detalhe: {this.state.err.message}</Empty></div> : this.props.children; }
}

export function App() {
  const { module, param } = useRoute(); const s = useSettings(); const sync = useSync(); const [more, setMore] = useState(false);
  const def = MODULES.find((m) => m.id === module) ?? MODULES[0];
  const visible = MODULES.filter((m) => !s.hiddenModules.includes(m.id));
  useEffect(() => { setMore(false); scrollTo(0, 0); }, [module]);
  useEffect(() => { document.title = def.id === 'hoje' ? 'Norte' : `${def.label} no Norte`; }, [def]);
  useEffect(() => startReminders(), []);
  useEffect(() => startSkins(), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable]');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) openQuick('search'); }
      else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === 'n' && !document.querySelector('dialog[open]')) { e.preventDefault(); openQuick('add'); }
    };
    const err = () => toast('Não consegui gravar neste aparelho. Verifique o espaço livre.');
    addEventListener('keydown', k); addEventListener('norte:storage-error', err);
    return () => { removeEventListener('keydown', k); removeEventListener('norte:storage-error', err); };
  }, []);
  const link = (m: (typeof MODULES)[number]) => <a key={m.id} href={`#${m.id}`} aria-current={def.id === m.id ? 'page' : undefined}><m.icon size={20} aria-hidden />{m.label}</a>;
  const inTabs = ['hoje', 'agenda', 'tarefas'].includes(def.id);
  return <div className="shell">
    <a className="skip" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Pular para o conteúdo</a>
    <aside className="rail">
      <a className="rail-logo" href="#hoje" aria-label="Norte, ir para Hoje"><Logo /></a>
      <button type="button" className="rail-add" onClick={() => openQuick('add')}><Plus size={20} aria-hidden />Adicionar</button>
      <button type="button" className="rail-search" onClick={() => openQuick('search')}><Search size={20} aria-hidden />Buscar<kbd>Ctrl K</kbd></button>
      <nav aria-label="Principal">{GROUPS.map((g) => <div key={g.id} className="rail-group"><p>{g.label}</p>{visible.filter((m) => m.group === g.id).map(link)}</div>)}</nav>
      <div className="rail-foot">{visible.filter((m) => m.group === 'sistema').map(link)}<a className="rail-sync" href="#ajustes"><span className={cx('sync-dot', `is-${sync.status}`)} />{SYNC[sync.status]}</a></div>
    </aside>
    <main id="conteudo" tabIndex={-1}><Guard key={def.id}><Suspense fallback={<div className="page" aria-busy="true" />}><def.View param={param} /></Suspense></Guard></main>
    <MiniTimer />
    <nav className="tabs" aria-label="Principal">
      <a href="#hoje" aria-current={def.id === 'hoje' ? 'page' : undefined}><Sunrise size={23} aria-hidden />Hoje</a>
      <a href="#agenda" aria-current={def.id === 'agenda' ? 'page' : undefined}><CalendarDays size={23} aria-hidden />Agenda</a>
      <button type="button" className="tab-add" aria-label="Adicionar" onClick={() => openQuick('add')}><Plus size={28} aria-hidden /></button>
      <a href="#tarefas" aria-current={def.id === 'tarefas' ? 'page' : undefined}><CheckCircle2 size={23} aria-hidden />Tarefas</a>
      <button type="button" aria-expanded={more} aria-current={!inTabs ? 'page' : undefined} onClick={() => setMore(true)}><LayoutGrid size={23} aria-hidden />Mais</button>
    </nav>
    <Sheet open={more} onClose={() => setMore(false)} title="Tudo no Norte">
      <button type="button" className="more-search" onClick={() => { setMore(false); openQuick('search'); }}><Search size={18} aria-hidden />Buscar em tudo</button>
      <div className="more-grid">{visible.filter((m) => !['hoje', 'agenda', 'tarefas'].includes(m.id)).map((m) => <a key={m.id} href={`#${m.id}`} className={`tone-${m.tone}`} aria-current={def.id === m.id ? 'page' : undefined} onClick={() => setMore(false)}><span><m.icon size={22} aria-hidden /></span>{m.label}</a>)}</div>
    </Sheet>
    <OverlayHost />
    <Suspense fallback={null}>{!s.onboarded && !__PREVIEW__ && !new URLSearchParams(location.search).has("shot") && <Onboarding />}</Suspense>
    <Toaster />
  </div>;
}
