import { useMemo } from 'react';
import { ArrowLeft, RotateCcw, Trash2 } from 'lucide-react';
import { plural } from '@/lib/dates';
import { go } from '@/lib/router';
import { remove } from '@/lib/store';
import type { Note } from '@/lib/types';
import { ask, Button, Empty, IconButton, Page, toast } from '@/ui';
import { daysLeft, nameOf, plainLines, restore, TRASH_DAYS } from './notes';

export function Trash({ notes }: { notes: Note[] }) {
  const list = useMemo(() => [...notes].sort((a, b) => b.trashedAt! - a.trashedAt!), [notes]);
  const wipe = async (l: Note[]) => {
    const one = l.length === 1;
    if (await ask({ title: one ? 'Apagar esta nota de vez?' : `Apagar ${l.length} notas de vez?`, text: one ? `"${nameOf(l[0])}" não poderá ser recuperada.` : 'Elas não poderão ser recuperadas.', confirm: 'Apagar de vez', danger: true })) { remove('notes', l.map((n) => n.id)); toast(one ? 'Nota apagada' : 'Lixeira vazia'); }
  };
  return <Page title={<span className="row"><IconButton icon={ArrowLeft} label="Voltar ao mural" onClick={() => go('notas', true)} className="nt-back" />Lixeira</span>} actions={list.length > 1 && <Button small variant="danger" onClick={() => wipe(list)}>Esvaziar</Button>} className="nt-trash">
    {!list.length ? <Empty title="Lixeira vazia" action={<Button variant="soft" onClick={() => go('notas', true)}>Ver o mural</Button>}>Notas excluídas ficam aqui por {TRASH_DAYS} dias antes de sumir.</Empty> : <>
      <p className="muted">Cada nota some {TRASH_DAYS} dias depois de excluída. Até lá, dá para trazer de volta.</p>
      <ul>{list.map((n) => <li key={n.id} className={n.tone && `tone-${n.tone}`}>
        <a href={`#notas/${n.id}`}><b>{nameOf(n)}</b><span className="trunc">{plainLines(n.body.slice(0, 200)).join(' ')}</span><small>{daysLeft(n) ? `Some em ${plural(daysLeft(n), 'dia', 'dias')}` : 'Some hoje'}</small></a>
        <Button small variant="soft" icon={RotateCcw} aria-label={`Restaurar ${nameOf(n)}`} onClick={() => { restore(n.id); toast('Nota restaurada'); }}>Restaurar</Button>
        <IconButton icon={Trash2} label={`Apagar ${nameOf(n)} de vez`} onClick={() => wipe([n])} />
      </li>)}</ul></>}
  </Page>;
}
