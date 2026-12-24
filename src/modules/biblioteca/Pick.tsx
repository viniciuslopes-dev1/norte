import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { go } from '@/lib/router';
import { useCollection } from '@/lib/store';
import { Button, Chip, Sheet } from '@/ui';
import { Cover } from './Cover';
import { setStatus, typeOf, TYPES, type MediaType } from './meta';

const rnd = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

export function PickSheet({ onClose }: { onClose: () => void }) {
  const media = useCollection('media'); const queue = useMemo(() => media.filter((m) => m.status === 'quero'), [media]);
  const [type, setType] = useState<MediaType | ''>(''); const [id, setId] = useState<string>(); const [rolling, setRolling] = useState(false); const timer = useRef(0);
  const roll = (t: MediaType | '') => {
    clearInterval(timer.current);
    const pool = queue.filter((m) => !t || m.type === t); if (!pool.length) return;
    const others = pool.filter((m) => m.id !== id); const win = rnd(others.length ? others : pool).id;
    if (pool.length === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) { setId(win); setRolling(false); return; }
    let n = 0; setRolling(true);
    timer.current = window.setInterval(() => { if (++n < 11) setId(pool[n % pool.length].id); else { clearInterval(timer.current); setId(win); setRolling(false); } }, 85);
  };
  useEffect(() => { roll(''); return () => clearInterval(timer.current); }, []);
  const m = queue.find((x) => x.id === id); const kinds = TYPES.filter((t) => queue.some((q) => q.type === t.id));
  const count = queue.filter((q) => !type || q.type === type).length;
  return <Sheet open onClose={onClose} title="O que eu vejo agora?" footer={m && <><Button variant="soft" icon={Dices} disabled={rolling || count < 2} onClick={() => roll(type)}>Sortear outro</Button><Button disabled={rolling} onClick={() => { setStatus(m, 'andamento'); onClose(); }}>{typeOf(m.type).start}</Button></>}>
    {kinds.length > 1 && <div className="row wrap">{[{ id: '' as const, many: 'Qualquer um' }, ...kinds].map((k) => <Chip key={k.id} active={type === k.id} onClick={() => { setType(k.id); roll(k.id); }}>{k.many}</Chip>)}</div>}
    {m && <div className={`bib-pick tone-${m.tone}`} data-rolling={rolling || undefined}><Cover item={m} /></div>}
    <div className="bib-pick-t" aria-live="polite">{m && !rolling && <><h3>{m.title}</h3><p className="muted">{m.author ? `${typeOf(m.type).label} de ${m.author}` : typeOf(m.type).label}</p><button type="button" className="bib-link" onClick={() => { onClose(); go(`biblioteca/${m.id}`); }}>Ver detalhes</button></>}</div>
  </Sheet>;
}
