import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { setSettings, useSettings } from '@/lib/store';
import { IconButton, Sheet, toast, Toggle } from '@/ui';
import { chime, unlock } from './audio';
import { canNotify, longBreak, setPrefs, usePrefs } from './timer';

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const step = value < 10 || (value === 10 && min < 10) ? 1 : 5; const down = value <= 10 ? 1 : 5;
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)));
  return <div className="foco-step" role="group" aria-label={label}><span className="grow">{label}</span>
    <IconButton icon={Minus} label={`Menos ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(value - down)} />
    <output className="num" aria-live="polite">{value} min</output>
    <IconButton icon={Plus} label={`Mais ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(value + step)} /></div>;
}
export function Options({ onClose }: { onClose: () => void }) {
  const s = useSettings(); const p = usePrefs(); const [, redraw] = useState(0);
  const notify = async (v: boolean) => {
    if (v && !('Notification' in window)) return toast('Este navegador não mostra notificações. No iPhone, instale o Norte na tela de início.');
    if (v && Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { toast('Notificações bloqueadas. Libere nas configurações do navegador.'); redraw((n) => n + 1); return; }
    setPrefs({ notify: v });
  };
  return <Sheet open title="Ajustes do foco" onClose={onClose}>
    <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
      <Stepper label="Foco" value={s.focusMin} min={5} max={120} onChange={(focusMin) => { setSettings({ focusMin }); setPrefs({ free: false }); }} />
      <Stepper label="Pausa curta" value={s.breakMin} min={1} max={30} onChange={(breakMin) => setSettings({ breakMin })} />
      <p className="muted small">A cada quatro focos, a pausa passa a ser de {longBreak(s.breakMin)} minutos. Mudanças valem a partir do próximo início.</p>
    </div>
    <Toggle label="Som ao terminar" checked={p.chime} onChange={(v) => { setPrefs({ chime: v }); if (v) { unlock(); setTimeout(() => chime(true), 80); } }} />
    <Toggle label="Notificação ao terminar" checked={canNotify()} onChange={(v) => void notify(v)} />
    {'wakeLock' in navigator && <Toggle label="Manter a tela ligada" hint="Enquanto o relógio roda nesta tela" checked={p.awake} onChange={(awake) => setPrefs({ awake })} />}
  </Sheet>;
}
