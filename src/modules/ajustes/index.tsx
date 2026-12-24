import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { FIXED, MODULES } from '@/app/nav';
import { hasDemo } from '@/lib/demo';
import { getSettings, setSettings, useCollection, useSettings, volatileStorage } from '@/lib/store';
import { ask, IconButton, Input, Page, Section, Segmented, toast, Toggle } from '@/ui';
import { AccountPanel } from './Account';
import { DataRows, Row } from './Data';
import { removeExamples } from './demoData';
import { InstallBox, NoticeBox } from './Device';
import { getTheme, setTheme, type Theme } from './device';
import './ajustes.css';

const num = (n: number) => n.toLocaleString('pt-BR');
function Stepper({ label, value, unit, step, min, max, onChange }: { label: string; value: number; unit: string; step: number; min: number; max: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return <div className="aj-stepper" role="group" aria-label={label}><IconButton icon={Minus} label={`Diminuir ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(value - step)} /><output className="num"><b>{num(value)}</b> {unit}</output><IconButton icon={Plus} label={`Aumentar ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(value + step)} /></div>;
}

function toggleModule(hidden: string[], id: string, show: boolean) { return show ? hidden.filter((x) => x !== id) : [...new Set([...hidden, id])]; }

export default function View({ param }: { param?: string }) {
  const s = useSettings(); const [theme, setT] = useState(getTheme);
  // os exemplos sempre trazem tarefas e eventos: assinar as duas basta para o botão sumir na hora
  useCollection('tasks'); useCollection('events'); const demo = hasDemo();
  useEffect(() => { if (param) requestAnimationFrame(() => document.getElementById(`aj-${param}`)?.scrollIntoView()); }, [param]);
  const clearDemo = async () => { if (await ask({ title: 'Apagar os exemplos?', text: 'Somem as tarefas, eventos e tudo que veio de exemplo. O que você criou continua.', confirm: 'Apagar exemplos', danger: true })) { removeExamples(); toast('Exemplos apagados'); } };
  return <Page title="Ajustes" className="aj">
    {volatileStorage && <div className="aj-warn aj-volatile" role="alert"><p><b>Nada está sendo gravado.</b> O navegador bloqueou o armazenamento, o que é comum em aba anônima. Ao fechar, tudo se perde. Abra em uma aba normal ou salve um backup.</p></div>}
    <div className="aj-cols">
      <AccountPanel onClearDemo={clearDemo} />
      <div className="aj-main">
        <Section title="Você">
          <Row title="Seu nome" text="Para o Norte saber como chamar você"><Input aria-label="Seu nome" value={s.name} maxLength={40} autoComplete="given-name" placeholder="Como quer ser chamado" onChange={(e) => setSettings({ name: e.target.value })} onBlur={() => { const n = getSettings().name; if (n !== n.trim()) setSettings({ name: n.trim() }); }} /></Row>
          <Row title="Tema" text="Vale só para este aparelho"><Segmented<Theme> label="Tema" value={theme} onChange={(t) => { setTheme(t); setT(t); }} options={[{ value: 'auto', label: 'Automático' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} /></Row>
          <Row title="A semana começa" text="Muda a agenda e os gráficos"><Segmented<0 | 1> label="Início da semana" value={s.weekStart} onChange={(weekStart) => setSettings({ weekStart })} options={[{ value: 0, label: 'Domingo' }, { value: 1, label: 'Segunda' }]} /></Row>
        </Section>
        <Section title="Metas de todo dia">
          <Row title="Água"><Stepper label="Meta de água" unit="ml" step={250} min={500} max={6000} value={s.waterGoalMl} onChange={(waterGoalMl) => setSettings({ waterGoalMl })} /></Row>
          <Row title="Sono"><Stepper label="Meta de sono" unit={s.sleepGoalH === 1 ? 'hora' : 'horas'} step={.5} min={4} max={12} value={s.sleepGoalH} onChange={(sleepGoalH) => setSettings({ sleepGoalH })} /></Row>
        </Section>
        <div id="aj-avisos"><Section title="Avisos"><NoticeBox /></Section></div>
        <div id="aj-telas"><Section title="Telas à vista">
          <p className="muted aj-intro">Esconder uma tela não apaga nada. Hoje, Agenda, Tarefas, Revisão e Ajustes ficam sempre.</p>
          <div className="aj-mods">{MODULES.filter((m) => !FIXED.includes(m.id)).map((m) => <Toggle key={m.id} checked={!s.hiddenModules.includes(m.id)} onChange={(v) => setSettings({ hiddenModules: toggleModule(s.hiddenModules, m.id, v) })} label={<span className={`aj-mod tone-${m.tone}`}><m.icon size={20} aria-hidden />{m.label}</span>} />)}</div>
        </Section></div>
        <div id="aj-instalar"><Section title="Instalar no aparelho"><div className="stack aj-install"><InstallBox /></div></Section></div>
        <div id="aj-dados"><Section title="Seus dados"><DataRows demo={demo} onClearDemo={clearDemo} /></Section></div>
      </div>
    </div>
  </Page>;
}
