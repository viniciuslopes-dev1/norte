import { useMemo, useRef, useState } from 'react';
import { CalendarArrowDown, CalendarArrowUp } from 'lucide-react';
import { plural, today } from '@/lib/dates';
import { getAll, importData, remove, useCollection } from '@/lib/store';
import type { CalEvent } from '@/lib/types';
import { Button, Segmented, Sheet, toast, Toggle } from '@/ui';
import { fromDay, parseIcs, planImport, toIcs, type IcsEvent } from './ics';
import './editor.css';

interface Loaded { incoming: IcsEvent[]; simplified: string[]; skipped: number }
/** Grava em lote, num aviso só para as telas. */
const writeAll = (events: CalEvent[]) => events.length && importData({ app: 'norte', data: { events: events.map((e) => ({ ...e, updatedAt: Math.max(Date.now(), (getAll('events').find((x) => x.id === e.id)?.updatedAt ?? 0) + 1) })) } });

/** Arquivos antigos do Outlook vêm em windows-1252. */
async function readText(f: File) { const b = await f.arrayBuffer(); const t = new TextDecoder().decode(b); return t.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(b) : t; }

export default function IcsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Inner onClose={onClose} /> : null;
}
function Inner({ onClose }: { onClose: () => void }) {
  const events = useCollection('events'); const input = useRef<HTMLInputElement>(null);
  const [range, setRange] = useState<'tudo' | 'futuro'>('tudo'); const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState(''); const [renew, setRenew] = useState(true);
  const out = useMemo(() => (range === 'tudo' ? events : fromDay(events, today())), [events, range]);
  const plan = useMemo(() => loaded && planImport(events, loaded.incoming), [events, loaded]);

  const exportFile = async () => {
    const file = new File([toIcs(out)], `norte-agenda-${today()}.ics`, { type: 'text/calendar' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
    toast('Arquivo baixado');
  };
  const read = async (files: FileList | null) => {
    if (!files?.length) return; setError(''); setLoaded(null);
    try {
      const all = (await Promise.all([...files].map(readText))).map(parseIcs);
      const byId = new Map(all.flatMap((r) => r.events).map((e) => [e.id, e]));
      if (!byId.size) setError('Não achei nenhum compromisso neste arquivo.');
      else setLoaded({ incoming: [...byId.values()], simplified: all.flatMap((r) => r.simplified), skipped: all.reduce((n, r) => n + r.skipped, 0) });
    } catch { setError(/\.zip$/i.test(files[0].name) ? 'Este é o .zip do Google. Abra o .zip e escolha o arquivo .ics que está dentro.' : 'Não consegui ler. Escolha um arquivo .ics exportado de uma agenda.'); }
  };
  const total = plan ? plan.added.length + (renew ? plan.changed.length : 0) : 0;
  const run = () => {
    if (!plan) return;
    const changed = renew ? plan.changed : []; const ids = new Set(changed.map((e) => e.id)); const olds = events.filter((e) => ids.has(e.id));
    writeAll([...plan.added, ...changed]); onClose();
    toast(`${plural(total, 'compromisso importado', 'compromissos importados')}`, { label: 'Desfazer', run: () => { remove('events', plan.added.map((e) => e.id)); writeAll(olds); } });
  };

  return <Sheet open onClose={onClose} title="Levar e trazer a agenda"><div className="ics">
    <section aria-label="Importar">
      <h3>Trazer para o Norte</h3>
      <p>Escolha o arquivo .ics exportado do Google Agenda, do iPhone ou do Outlook. Repetir o mesmo arquivo não duplica nada.</p>
      <input ref={input} type="file" accept=".ics,.ical,text/calendar" multiple hidden onChange={(e) => { void read(e.target.files); e.target.value = ''; }} />
      <Button icon={CalendarArrowDown} variant={plan ? 'soft' : 'primary'} onClick={() => input.current?.click()}>{plan ? 'Escolher outro arquivo' : 'Escolher arquivo'}</Button>
      {error && <p className="field-error" role="alert">{error}</p>}
      {plan && loaded && <div className="ics-prev" role="status">
        <p><strong className="ics-num">{plan.added.length}</strong>{' '}{plan.added.length === 1 ? 'compromisso novo' : 'compromissos novos'}{plan.same > 0 && `. ${plural(plan.same, 'já está igual', 'já estão iguais')} na sua agenda`}.</p>
        {plan.changed.length > 0 && <Toggle label={`Atualizar ${plural(plan.changed.length, 'que já existe', 'que já existem')}`} hint="Data, texto e local voltam ao que está no arquivo." checked={renew} onChange={setRenew} />}
        {loaded.simplified.length > 0 && <details><summary>{plural(loaded.simplified.length, 'compromisso tem', 'compromissos têm')} uma repetição que o Norte não faz e só {loaded.simplified.length === 1 ? 'entra' : 'entram'} na primeira data</summary><ul>{[...new Set(loaded.simplified)].slice(0, 30).map((t) => <li key={t}>{t}</li>)}</ul></details>}
        {loaded.skipped > 0 && <p>{plural(loaded.skipped, 'item sem data ficou', 'itens sem data ficaram')} de fora.</p>}
        <Button disabled={!total} onClick={run}>{total ? `Importar ${plural(total, 'compromisso', 'compromissos')}` : 'Nada novo para importar'}</Button>
      </div>}
    </section>
    <section aria-label="Exportar">
      <h3>Levar para outra agenda</h3>
      <p>No computador, abra o Google Agenda em Configurações, Importar e exportar. No iPhone, abra o arquivo e toque em Adicionar tudo.</p>
      <Segmented label="O que exportar" value={range} onChange={setRange} options={[{ value: 'tudo', label: 'Tudo' }, { value: 'futuro', label: 'De hoje em diante' }]} />
      <Button icon={CalendarArrowUp} variant="soft" disabled={!out.length} onClick={exportFile}>{out.length ? `Exportar ${plural(out.length, 'compromisso', 'compromissos')}` : 'Nada para exportar'}</Button>
    </section>
  </div></Sheet>;
}
