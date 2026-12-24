import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Lock as LockIcon, LockOpen } from 'lucide-react';
import { toDay, useNow } from '@/lib/dates';
import { go } from '@/lib/router';
import type { Day } from '@/lib/types';
import { Button, Menu, Page, Segmented, toast } from '@/ui';
import { recoverDrafts } from './draft';
import { Editor } from './Editor';
import { canLock, clearPin, lockNow, useLock } from './lock';
import { LockScreen, PinSheet } from './Lock';
import { Lookback } from './Lookback';
import './diario.css';

const valid = (p: string | undefined, today: Day): p is Day => !!p && /^\d{4}-\d{2}-\d{2}$/.test(p) && p <= today && !Number.isNaN(+new Date(`${p}T12:00`)) && toDay(new Date(`${p}T12:00`)) === p;

export default function View({ param }: { param?: string }) {
  const { locked } = useLock();
  useEffect(recoverDrafts, []);
  return locked ? <LockScreen /> : <Diary param={param} />;
}

function Diary({ param }: { param?: string }) {
  const now = useNow(); const today = toDay(now); const ok = valid(param, today);
  // Na virada da meia-noite, quem está escrevendo continua no dia em que começou.
  const [current, setCurrent] = useState(today);
  useEffect(() => { if (!document.activeElement?.closest('.dia-editor')) setCurrent(today); }, [now, today]);
  useEffect(() => { if (param && !ok) go('diario', true); }, [param, ok]);
  const day = ok ? param : current;
  const [side, setSide] = useState<'dia' | 'antes'>('dia');
  const onDay = useCallback((d: Day) => { setCurrent(toDay(new Date())); go(d === toDay(new Date()) ? 'diario' : `diario/${d}`); setSide('dia'); scrollTo({ top: 0 }); }, []);
  const { pin } = useLock(); const [pinOpen, setPinOpen] = useState(false);
  const menu = <Menu label="Opções do diário" small={false} items={pin
    ? [{ label: 'Trancar agora', icon: LockIcon, onClick: lockNow }, { label: 'Trocar o PIN', icon: KeyRound, onClick: () => setPinOpen(true) }, { label: 'Tirar o PIN', icon: LockOpen, onClick: () => { clearPin(); toast('O diário abre sem PIN'); } }]
    : [{ label: 'Trancar com PIN', icon: LockIcon, onClick: () => (canLock() ? setPinOpen(true) : toast('O PIN precisa de uma conexão segura (https).')) }]} />;
  return <Page title="Diário" className={`dia dia-show-${side}`} actions={<>{day !== today && <Button small variant="soft" onClick={() => onDay(today)}>Ir para hoje</Button>}{menu}</>}>
    <div className="dia-side"><Segmented label="Parte do diário" value={side} onChange={setSide} options={[{ value: 'dia', label: 'Escrever' }, { value: 'antes', label: 'Relembrar' }]} /></div>
    <div className="dia-cols"><Editor key={day} {...{ day, today, onDay }} /><Lookback {...{ day, today, onDay }} /></div>
    <PinSheet open={pinOpen} onClose={() => setPinOpen(false)} changing={!!pin} />
  </Page>;
}
