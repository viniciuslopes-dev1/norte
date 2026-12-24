import { useState } from 'react';
import { today } from '@/lib/dates';
import { go } from '@/lib/router';
import { create, getAll } from '@/lib/store';
import { TONES } from '@/lib/types';
import { Button, FieldGroup, Segmented, Sheet, TitleInput, toast } from '@/ui';
import { Cover } from './Cover';
import { typeOf, TYPES, type MediaType, type Status } from './meta';

export function CreateSheet({ initial, onClose, onFinished }: { initial: MediaType; onClose: () => void; onFinished: (id: string) => void }) {
  const [type, setType] = useState(initial); const [title, setTitle] = useState(''); const [status, setStatus] = useState<Status>('quero');
  const [tone] = useState(() => TONES[getAll('media').length % TONES.length].id);
  const t = typeOf(type);
  const save = () => {
    if (!title.trim()) return;
    const m = create('media', { type, title: title.trim(), status, tone, ...(status === 'terminei' ? { finishedOn: today() } : {}) });
    onClose();
    if (status === 'terminei') onFinished(m.id); else toast(`${m.title} está na estante`, { label: 'Abrir', run: () => go(`biblioteca/${m.id}`) });
  };
  return <Sheet open onClose={onClose} title="Pôr na estante" onSubmit={save} footer={<Button type="submit" disabled={!title.trim()}>Pôr na estante</Button>}>
    <div className="bib-new"><div className="bib-stage"><Cover item={{ type, title, tone }} /></div>
      <TitleInput autoFocus placeholder={t.ask} value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} /></div>
    <FieldGroup label="O que é"><div className="bib-types">{TYPES.map((x) => <button type="button" key={x.id} aria-pressed={x.id === type} onClick={() => setType(x.id)}><x.icon size={22} aria-hidden />{x.label}</button>)}</div></FieldGroup>
    <FieldGroup label="Situação"><Segmented label="Situação" value={status} onChange={setStatus} options={[{ value: 'quero', label: 'Quero' }, { value: 'andamento', label: 'Já comecei' }, { value: 'terminei', label: 'Terminei' }]} /></FieldGroup>
  </Sheet>;
}
