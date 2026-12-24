import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type Ref, type TextareaHTMLAttributes } from 'react';
import { ArrowLeft, Bold, Code, Copy, CopyPlus, Download, Heading, Italic, Link2, List, ListChecks, Notebook, Pin, Quote, Tag as TagIcon, Trash2, type LucideIcon } from 'lucide-react';
import { plural } from '@/lib/dates';
import { go } from '@/lib/router';
import { getDoc, update } from '@/lib/store';
import type { Note } from '@/lib/types';
import { Button, cx, IconButton, Menu, Segmented, toast } from '@/ui';
import { apply, code, enter, link, prefix, wrap, type Edit } from './edit';
import { Markdown, toggleLine } from './markdown';
import { copyNote, daysLeft, editedLabel, exportNote, newNote, restore, TEMPLATES, trash, words, type Template } from './notes';
import { Organize } from './Organize';
import { useNoteText } from './useNoteText';

/** Textarea que cresce com o texto: uma cópia invisível no CSS dá a altura, sem saltos de rolagem. */
function Grow({ inputRef, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string; inputRef?: Ref<HTMLTextAreaElement> }) {
  return <div className={cx('nt-grow', className)} data-v={`${p.value || p.placeholder} `}><textarea ref={inputRef} rows={1} {...p} /></div>;
}

type Tool = { label: string; icon: LucideIcon; run: (v: string, s: number, e: number) => Edit };
const TOOLS: Tool[] = [
  { label: 'Título', icon: Heading, run: (v, s, e) => prefix(v, s, e, 'titulo') },
  { label: 'Negrito', icon: Bold, run: (v, s, e) => wrap(v, s, e, '**') },
  { label: 'Itálico', icon: Italic, run: (v, s, e) => wrap(v, s, e, '_') },
  { label: 'Lista', icon: List, run: (v, s, e) => prefix(v, s, e, 'lista') },
  { label: 'Checklist', icon: ListChecks, run: (v, s, e) => prefix(v, s, e, 'checklist') },
  { label: 'Citação', icon: Quote, run: (v, s, e) => prefix(v, s, e, 'citacao') },
  { label: 'Link', icon: Link2, run: link },
  { label: 'Código', icon: Code, run: code },
];

/** No celular o editor acompanha a área visível, para a barra ficar logo acima do teclado. */
function useVisibleArea(on: boolean) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const vv = window.visualViewport; const el = ref.current; if (!on || !vv || !el) return;
    const fit = () => { el.style.height = `${vv.height}px`; el.style.top = `${vv.offsetTop}px`; };
    const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); el.style.height = el.style.top = ''; document.documentElement.style.overflow = o; };
  }, [on]);
  return ref;
}

export function Editor({ id, isNew, defaults, wide, onBack }: { id: string; isNew: boolean; defaults: Partial<Note>; wide: boolean; onBack: () => void }) {
  const [draft] = useState(isNew); // a rota muda para o id assim que a nota nasce
  const created = useCallback(() => go(`notas/${id}`, true), [id]);
  const { doc, text, saved, change, flush, ensure } = useNoteText(id, draft, defaults, created);
  const [mode, setMode] = useState<'escrever' | 'ler'>(draft || !text.body.trim() ? 'escrever' : 'ler');
  const [organizing, setOrganizing] = useState(false);
  const body = useRef<HTMLTextAreaElement>(null); const title = useRef<HTMLTextAreaElement>(null); const caret = useRef<number | null>(null);
  const area = useVisibleArea(!wide); const count = useMemo(() => words(text.body), [text.body]);
  const trashed = !!doc?.trashedAt; const writing = mode === 'escrever' && !trashed;
  const tone = doc?.tone ?? (doc ? undefined : defaults.tone);

  useEffect(() => { if (draft) title.current?.focus(); }, [draft]);
  // ao tocar no texto lido, o cursor cai na mesma linha
  useEffect(() => {
    if (!writing || caret.current == null || !body.current) return;
    body.current.focus(); body.current.setSelectionRange(caret.current, caret.current); caret.current = null;
  }, [writing]);
  // teclados do Android não avisam a tecla Enter em keydown, só em beforeinput
  useEffect(() => {
    const ta = body.current; if (!ta) return;
    const f = (e: InputEvent) => { if (e.inputType !== 'insertLineBreak' || !e.cancelable) return; const ed = enter(ta.value, ta.selectionStart, ta.selectionEnd); if (ed) { e.preventDefault(); apply(ta, ed); } };
    ta.addEventListener('beforeinput', f); return () => ta.removeEventListener('beforeinput', f);
  }, [writing]);

  const use = (run: Tool['run']) => { const ta = body.current; if (ta) apply(ta, run(ta.value, ta.selectionStart, ta.selectionEnd)); };
  const patch = (p: Partial<Note>) => { ensure(); update('notes', id, p); };
  const fill = (t: Template) => {
    change(t.build()); patch({ tone: t.tone }); requestAnimationFrame(() => { title.current?.focus(); title.current?.select(); });
  };
  const fresh = () => { flush(); return getDoc('notes', id); };
  const duplicate = () => {
    const n = fresh(); if (!n) return;
    const c = newNote({ title: n.title ? `${n.title} (cópia)` : '', body: n.body, notebook: n.notebook, tags: [...n.tags], tone: n.tone });
    go(`notas/${c.id}`, true); toast('Nota duplicada');
  };
  const toWrite = (e: MouseEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (trashed || el.closest('a, input, label') || !getSelection()?.isCollapsed) return;
    const at = el.closest<HTMLElement>('[data-n]')?.dataset.n;
    caret.current = at === undefined ? text.body.length : text.body.split('\n').slice(0, Number(at) + 1).join('\n').length;
    setMode('escrever');
  };

  return <article ref={area} className={cx('nt-ed', tone && `tone-${tone}`)} aria-label={text.title || 'Nota nova'}>
    <header className="nt-ed-head">
      <IconButton icon={ArrowLeft} label="Voltar ao mural" onClick={onBack} />
      {!trashed && <>
        <Segmented label="Modo da nota" value={mode} onChange={setMode} options={[{ value: 'escrever', label: 'Escrever' }, { value: 'ler', label: 'Ler' }]} />
        <span className="end row nt-ed-acts">
          <IconButton icon={Pin} label={doc?.pinned ? 'Desafixar' : 'Fixar no topo'} aria-pressed={!!doc?.pinned} className="nt-pin" onClick={() => patch({ pinned: !doc?.pinned })} />
          <button type="button" className="nt-swatch" aria-label="Cor, caderno e etiquetas" title="Cor, caderno e etiquetas" onClick={() => setOrganizing(true)}><i /></button>
          {doc && <Menu small={false} items={[
            { label: 'Copiar texto', icon: Copy, onClick: () => { const n = fresh(); if (n) copyNote(n); } },
            { label: 'Duplicar', icon: CopyPlus, onClick: duplicate },
            { label: 'Exportar em .md', icon: Download, onClick: () => { const n = fresh(); if (n) exportNote(n); } },
            { label: 'Mover para a lixeira', icon: Trash2, danger: true, onClick: () => { flush(); trash(id); onBack(); } },
          ]} />}
        </span>
      </>}
    </header>
    {trashed && <div className="nt-trashed" role="status"><p>Esta nota está na lixeira e some em {plural(daysLeft(doc!), 'dia', 'dias')}.</p><Button small onClick={() => { restore(id); toast('Nota restaurada'); }}>Restaurar</Button></div>}
    {writing && <div className="nt-tools" role="toolbar" aria-label="Formatação">{TOOLS.map((t) => <IconButton key={t.label} icon={t.icon} label={t.label} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => use(t.run)} />)}</div>}
    <div className="nt-scroll" onClick={(e) => { if (e.target === e.currentTarget && writing) body.current?.focus(); }}>
      <div className="nt-paper">
        {trashed ? <h1 className="nt-title">{text.title || 'Nota sem título'}</h1> : <Grow className="nt-title" inputRef={title} value={text.title} placeholder="Título" aria-label="Título" enterKeyHint="next" onChange={(e) => change({ title: e.target.value.replace(/\n+/g, ' ') })}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (writing) body.current?.focus(); else { caret.current = 0; setMode('escrever'); } } }} />}
        {(doc?.notebook || !!doc?.tags.length) && <button type="button" className="nt-where" disabled={trashed} aria-label="Mudar caderno e etiquetas" onClick={() => setOrganizing(true)}>
          {doc.notebook && <span><Notebook size={16} aria-hidden />{doc.notebook}</span>}{!!doc.tags.length && <span><TagIcon size={16} aria-hidden />{doc.tags.join(', ')}</span>}
        </button>}
        {writing
          ? <Grow className="nt-body" inputRef={body} value={text.body} placeholder="Escreva o que não quer esquecer" aria-label="Texto da nota" onChange={(e) => change({ body: e.target.value })}
            onKeyDown={(e) => {
              const ta = e.currentTarget; const k = e.key.toLowerCase();
              if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) { const ed = enter(ta.value, ta.selectionStart, ta.selectionEnd); if (ed) { e.preventDefault(); apply(ta, ed); } }
              else if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'b' || k === 'i')) { e.preventDefault(); use(k === 'b' ? TOOLS[1].run : TOOLS[2].run); }
            }} />
          : <div className="nt-read" onClick={toWrite}>{text.body.trim() ? <Markdown text={text.body} onToggle={trashed ? undefined : (n) => change({ body: toggleLine(text.body, n) }, true)} /> : <p className="nt-soft">Nada escrito ainda.</p>}</div>}
        {writing && draft && !doc && <Templates list={TEMPLATES.slice(1)} onPick={fill} />}
      </div>
    </div>
    <footer className="nt-ed-foot">{plural(count, 'palavra', 'palavras')}{doc && <span className="end">{saved ? `Salva ${editedLabel(doc.updatedAt)}` : 'Salvando'}</span>}</footer>
    {organizing && <Organize note={doc} defaults={defaults} onChange={patch} onClose={() => setOrganizing(false)} />}
  </article>;
}

export function Templates({ list = TEMPLATES, onPick }: { list?: Template[]; onPick: (t: Template) => void }) {
  return <section className="nt-tpl" aria-label="Modelos"><h2>Comece por um modelo</h2><div>{list.map((t) => <button type="button" key={t.id} className={cx(t.tone && `tone-${t.tone}`)} onClick={() => onPick(t)}><b>{t.label}</b><span>{t.about}</span></button>)}</div></section>;
}
