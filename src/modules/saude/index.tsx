import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { fmt, plural, relDay, shiftDay, toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import { getSettings, setSettings, useCollection } from '@/lib/store';
import type { Day, Med } from '@/lib/types';
import { Button, IconButton, Page, Section, Sheet } from '@/ui';
import { Body } from './Body';
import { horas, litros } from './health';
import { DoseList, MedManager, MedSheet, useDoses } from './Meds';
import { Trends } from './Trends';
import { Water } from './Water';
import './saude.css';

export default function View({ param }: { param?: string }) {
  const clock = useNow(); const today = toDay(clock); const now = fmt(clock, 'HH:mm');
  // null = hoje, para a tela virar o dia sozinha à meia-noite
  const [picked, setPicked] = useState<Day | null>(null); const day = picked && picked < today ? picked : today;
  const [goals, setGoals] = useState(false); const [editing, setEditing] = useState<Med | 'new' | null>(null);
  const health = useCollection('health'); const meds = useCollection('meds'); const doses = useDoses(day, today);
  const doc = health.find((h) => h.day === day);
  const pick = (d: Day) => setPicked(d >= today ? null : d);
  const counted = doses.filter((d) => !d.early).length; const taken = doses.filter((d) => d.taken).length;
  const list = doses.length ? <DoseList doses={doses} day={day} today={today} now={now} /> : <p className="muted sau-quiet">{meds.length ? 'Nenhuma dose para este dia.' : 'Cadastre um remédio para acompanhar as doses por aqui.'}</p>;
  const count = counted > 0 && <span className="muted small num">{taken} de {plural(counted, 'dose', 'doses')}</span>;
  const sheet = editing && <MedSheet med={editing === 'new' ? null : editing} today={today} onClose={() => setEditing(null)} />;

  if (param === 'remedios') return (
    <Page title={<span className="row sau-title"><IconButton icon={ArrowLeft} label="Voltar para Saúde" onClick={() => go('saude')} />Remédios</span>} actions={meds.length > 0 && <Button icon={Plus} onClick={() => setEditing('new')}><span>Novo<span className="sau-wide"> remédio</span></span></Button>}>
      {meds.length ? <div className="sau-meds">
        <section><DayNav day={day} today={today} onPick={pick} /><div className="section-head sau-doses-head"><h2>Doses do dia</h2>{count}</div>{list}</section>
        <section><div className="section-head"><h2>Em uso</h2></div><MedManager today={today} now={now} onEdit={setEditing} /></section>
      </div> : <MedManager today={today} now={now} onEdit={setEditing} />}
      {sheet}
    </Page>
  );
  return (
    <Page title="Saúde" className="sau" actions={<Button variant="ghost" icon={SlidersHorizontal} onClick={() => setGoals(true)}>Metas</Button>}>
      <DayNav day={day} today={today} onPick={pick} />
      <div className="sau-top">
        <Water day={day} isToday={day === today} ml={doc?.waterMl ?? 0} />
        <div>
          <section aria-labelledby="sau-meds-t"><div className="section-head"><h2 id="sau-meds-t">Remédios</h2>{count}<Button variant="ghost" small onClick={() => (meds.length ? go('saude/remedios') : setEditing('new'))}>{meds.length ? 'Gerenciar' : 'Cadastrar'}</Button></div>{list}</section>
          <Section title="Corpo e descanso"><Body day={day} doc={doc} health={health} /></Section>
        </div>
      </div>
      <Trends health={health} today={today} />
      {goals && <Goals onClose={() => setGoals(false)} />}
      {sheet}
    </Page>
  );
}

function DayNav({ day, today, onPick }: { day: Day; today: Day; onPick: (d: Day) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const rel = relDay(day); const near = rel === 'Hoje' || rel === 'Ontem';
  return (
    <nav className="sau-nav" aria-label="Dia">
      <IconButton icon={ChevronLeft} label="Dia anterior" onClick={() => onPick(shiftDay(day, -1))} />
      <button type="button" className="sau-day" aria-label={`${rel}, ${fmt(day, "EEEE, d 'de' MMMM")}. Escolher outro dia`} onClick={() => { try { input.current?.showPicker(); } catch { input.current?.focus(); } }}>
        <b>{near ? rel : fmt(day, "d 'de' MMMM")}</b><span>{fmt(day, near ? "EEEE, d 'de' MMMM" : 'EEEE')}</span>
        <input ref={input} type="date" tabIndex={-1} aria-hidden value={day} max={today} onClick={(e) => e.stopPropagation()} onChange={(e) => e.target.value && onPick(e.target.value)} />
      </button>
      <IconButton icon={ChevronRight} label="Próximo dia" disabled={day >= today} onClick={() => onPick(shiftDay(day, 1))} />
      {day < today && <Button variant="soft" small className="sau-back" onClick={() => onPick(today)}>Ir para hoje</Button>}
    </nav>
  );
}

function Goals({ onClose }: { onClose: () => void }) {
  const [water, setWater] = useState(() => getSettings().waterGoalMl); const [sleep, setSleep] = useState(() => getSettings().sleepGoalH);
  return (
    <Sheet open onClose={onClose} title="Suas metas" onSubmit={() => { setSettings({ waterGoalMl: water, sleepGoalH: sleep }); onClose(); }} footer={<Button type="submit">Salvar metas</Button>}>
      <Stepper label="Água por dia" text={litros(water)} onStep={(n) => setWater(Math.min(8000, Math.max(250, water + n * 250)))} />
      <Stepper label="Sono por noite" text={horas(sleep)} onStep={(n) => setSleep(Math.min(14, Math.max(3, sleep + n * 0.5)))} />
      <p className="field-hint">São referências suas. Mude quando quiser.</p>
    </Sheet>
  );
}
function Stepper({ label, text, onStep }: { label: string; text: string; onStep: (n: 1 | -1) => void }) {
  return <div className="sau-step" role="group" aria-label={label}><span>{label}</span><IconButton icon={Minus} label={`Diminuir ${label.toLowerCase()}`} onClick={() => onStep(-1)} /><strong aria-live="polite">{text}</strong><IconButton icon={Plus} label={`Aumentar ${label.toLowerCase()}`} onClick={() => onStep(1)} /></div>;
}
