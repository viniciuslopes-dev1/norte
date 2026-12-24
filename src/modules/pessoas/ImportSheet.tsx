import { FileUp } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { fold, plural } from '@/lib/dates';
import { importData, remove, uid, update } from '@/lib/store';
import { TONES, type Person } from '@/lib/types';
import { Button, Chip, cx, SearchInput, Sheet, toast } from '@/ui';
import { birthdayLabel, initials, prettyPhone } from './people';
import { decodeFile, matchCards, parseVCards, type Candidate } from './vcard';

const toneOf = (name: string) => TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length].id;
const fresh = (c: Candidate) => !c.existing || !!c.patch;

export function ImportSheet({ people, onClose }: { people: Person[]; onClose: () => void }) {
  const [list, setList] = useState<Candidate[]>(); const [picked, setPicked] = useState<Set<number>>(new Set()); const [err, setErr] = useState('');
  const [q, setQ] = useState(''); const [only, setOnly] = useState<'todos' | 'niver'>('todos'); const file = useRef<HTMLInputElement>(null);

  const read = async (files: FileList | null) => {
    if (!files?.length) return; setErr('');
    try {
      const texts = await Promise.all([...files].map(async (f) => decodeFile(await f.arrayBuffer())));
      const l = matchCards(texts.flatMap(parseVCards), people);
      if (!l.length) { setErr('Não achei contatos neste arquivo. Ele precisa terminar em .vcf.'); return; }
      const idx = l.map((_, i) => i).filter((i) => fresh(l[i])); const withBday = idx.filter((i) => l[i].card.birthday);
      setList(l); setPicked(new Set(withBday.length ? withBday : idx)); setOnly(withBday.length ? 'niver' : 'todos'); setQ('');
    } catch { setErr('Não consegui abrir este arquivo. Tente exportar de novo.'); }
  };
  const shown = useMemo(() => { const f = fold(q.trim()); return (list ?? []).map((c, i) => ({ c, i })).filter(({ c }) => (only === 'todos' || c.card.birthday) && (!f || fold(c.card.name).includes(f))); }, [list, q, only]);
  const can = shown.filter(({ c }) => fresh(c)).map((x) => x.i); const allOn = can.length > 0 && can.every((i) => picked.has(i));
  const flip = (ids: number[], on: boolean) => setPicked((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });

  const save = () => {
    const chosen = list!.filter((_, i) => picked.has(i));
    const added = chosen.filter((c) => !c.existing).map(({ card }) => ({ ...card, id: uid(), tone: toneOf(card.name) }));
    const filled = chosen.filter((c) => c.existing && c.patch);
    // importData grava tudo de uma vez; create() avisaria a tela a cada pessoa
    if (added.length) importData({ app: 'norte', data: { people: added } });
    filled.forEach((c) => update('people', c.existing!.id, c.patch!));
    toast([added.length && plural(added.length, 'pessoa importada', 'pessoas importadas'), filled.length && plural(filled.length, 'contato completado', 'contatos completados')].filter(Boolean).join(' e '), { label: 'Desfazer', run: () => { remove('people', added.map((p) => p.id)); filled.forEach((c) => update('people', c.existing!.id, Object.fromEntries(Object.keys(c.patch!).map((k) => [k, undefined])))); } });
    onClose();
  };

  const input = <input ref={file} type="file" accept=".vcf,text/vcard,text/x-vcard" multiple hidden onChange={(e) => { void read(e.target.files); e.target.value = ''; }} />;
  if (!list) return <Sheet open onClose={onClose} title="Importar contatos" footer={<Button icon={FileUp} onClick={() => file.current?.click()}>Escolher arquivo</Button>}>
    <p>Traga nomes, telefones e aniversários de um arquivo .vcf. Você escolhe quem entra antes de salvar, e nada sai deste aparelho nesta etapa.</p>
    <dl className="pes-how"><dt>No iPhone</dt><dd>Abra Contatos, toque em Listas, segure uma lista e escolha Exportar. Salve em Arquivos.</dd><dt>No Android</dt><dd>Abra o app Contatos, vá em Organizar e toque em Exportar para arquivo.</dd><dt>No Google Contatos</dt><dd>No computador, abra contacts.google.com, clique em Exportar e escolha vCard.</dd></dl>
    {err && <p className="field-error" role="alert">{err}</p>}{input}
  </Sheet>;
  const known = list.filter((c) => !fresh(c)).length;
  return <Sheet open large onClose={onClose} title={plural(list.length, 'contato no arquivo', 'contatos no arquivo')} footer={<><Button variant="ghost" onClick={() => setList(undefined)}>Trocar arquivo</Button><Button disabled={!picked.size} onClick={save}>{picked.size ? `Importar ${plural(picked.size, 'pessoa', 'pessoas')}` : 'Escolha alguém'}</Button></>}>
    <SearchInput value={q} onChange={setQ} placeholder="Buscar no arquivo" />
    <div className="row wrap"><Chip active={only === 'niver'} onClick={() => setOnly('niver')}>Com aniversário</Chip><Chip active={only === 'todos'} onClick={() => setOnly('todos')}>Todos</Chip><span className="grow" />{can.length > 0 && <Button small variant="ghost" onClick={() => flip(can, !allOn)}>{allOn ? 'Desmarcar estes' : 'Marcar estes'}</Button>}</div>
    {known > 0 && <p className="field-hint">{plural(known, 'contato já está', 'contatos já estão')} em Pessoas e não {known === 1 ? 'será repetido' : 'serão repetidos'}.</p>}
    {shown.length ? <ul className="pes-list pes-import">{shown.map(({ c, i }) => { const info = [c.card.birthday && birthdayLabel(c.card.birthday), c.card.phone && prettyPhone(c.card.phone), !c.card.phone && c.card.email].filter(Boolean).join(', '); return <li key={i}><label className={cx(!fresh(c) && 'is-known')}>
      <input type="checkbox" checked={picked.has(i)} disabled={!fresh(c)} onChange={(e) => flip([i], e.target.checked)} />
      <span className={`pes-av tone-${c.existing?.tone ?? toneOf(c.card.name)}`} aria-hidden>{initials(c.card.name)}</span>
      <span className="grow"><b className="trunc">{c.card.name}</b><small className="trunc">{!fresh(c) ? `Já está em Pessoas${c.existing!.name !== c.card.name ? ` como ${c.existing!.name}` : ''}` : c.patch ? `Completa o cadastro: ${[c.patch.birthday && birthdayLabel(c.patch.birthday), c.patch.phone && prettyPhone(c.patch.phone), c.patch.email].filter(Boolean).join(', ')}` : info || 'Só o nome'}</small></span>
    </label></li>; })}</ul> : <p className="muted">Ninguém nesta lista. Veja em Todos.</p>}
    {input}
  </Sheet>;
}
