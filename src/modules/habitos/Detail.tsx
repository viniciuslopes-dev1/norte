import { useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Button, cx, Empty, Field, IconButton, Input, Menu, Page } from '@/ui';
import { toDay, useNow, WEEKDAYS } from '@/lib/dates';
import { go } from '@/lib/router';
import { useDoc, useSettings } from '@/lib/store';
import type { Habit } from '@/lib/types';
import { archive, describeDays, erase, statsOf, streakText, useValues, valueText } from './data';
import { Mark } from './Controls';
import { Editor } from './Editor';
import { Heatmap } from './Heatmap';

const LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const back = <IconButton icon={ArrowLeft} label="Voltar para Hábitos" className="hab-back" onClick={() => go('habitos')} />;

export function Detail({ id }: { id: string }) {
  const h = useDoc('habits', id);
  useEffect(() => { scrollTo(0, 0); }, [id]);
  return h ? <Found key={id} h={h} /> : <Page>{back}<Empty title="Este hábito não existe mais" action={<Button onClick={() => go('habitos')}>Ver meus hábitos</Button>}>Ele pode ter sido excluído em outro aparelho.</Empty></Page>;
}

function Found({ h }: { h: Habit }) {
  const today = toDay(useNow()); const values = useValues()(h.id); const { weekStart } = useSettings();
  const s = useMemo(() => statsOf(h, values, today), [h, values, today]);
  const [day, setDay] = useState(today); const [edit, setEdit] = useState(false); const value = values.get(day) ?? 0;
  const rate = s.last30.planned ? Math.round((s.last30.done / s.last30.planned) * 100) : 0;
  const week = Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7);
  return <Page className={`hab hab-detail tone-${h.tone}`}>
    <div className="row">{back}<div className="end row"><Button small variant="soft" icon={Pencil} onClick={() => setEdit(true)}>Editar</Button>
      <Menu items={[h.archived ? { label: 'Voltar à lista', icon: ArchiveRestore, onClick: () => archive(h, false) } : { label: 'Arquivar', icon: Archive, onClick: () => archive(h, true) }, { label: 'Excluir', icon: Trash2, danger: true, onClick: () => erase(h) }]} /></div></div>
    {h.archived && <div className="hab-note"><span>Arquivado. O histórico continua guardado.</span><Button small variant="soft" onClick={() => archive(h, false)}>Voltar à lista</Button></div>}
    <header className="hab-hero">
      <div className="hab-hero-id"><span aria-hidden>{h.emoji}</span><div><h1>{h.name}</h1><p>{describeDays(h.days)}{h.time && `, às ${h.time}`}{h.target > 1 && `, meta de ${h.target} ${h.unit ?? 'vezes'}`}</p></div></div>
      <p className="hab-hero-n"><b className="num">{s.current}</b><span>{streakText(h, s.current).replace(/^\d+ /, '')}</span></p>
      <dl><div><dt>Recorde</dt><dd className="num">{s.best}</dd></div><div><dt>Últimos 30 dias</dt><dd className="num">{s.last30.planned ? `${rate}%` : 'Sem dados'}</dd></div><div><dt>Total de dias</dt><dd className="num">{s.total}</dd></div></dl>
    </header>
    <section className="section" aria-labelledby="hab-ano"><div className="section-head"><h2 id="hab-ano">Último ano</h2></div>
      <Heatmap habit={h} values={values} today={today} start={s.start} weekStart={weekStart} selected={day} onSelect={setDay} />
      <p className="hab-legend" aria-hidden><span><i className="is-done" />Feito</span>{h.target > 1 && <span><i className="is-part" />Em parte</span>}<span><i />Não feito</span><span><i className="is-off" />{h.days.length < 7 ? 'Folga ou antes do início' : 'Antes do início'}</span></p>
    </section>
    <div className="hab-cols">
      <section className="section" aria-labelledby="hab-dia"><div className="section-head"><h2 id="hab-dia">Corrigir um dia</h2></div>
        <div className="hab-fix"><Field label="Dia"><Input type="date" max={today} value={day} onChange={(e) => { if (e.target.value && e.target.value <= today) setDay(e.target.value); }} /></Field><p aria-live="polite">{valueText(h, value)}</p><Mark habit={h} day={day} value={value} /></div>
        <p className="field-hint">Escolha a data ou toque num quadrado do mapa.</p>
      </section>
      <section className="section" aria-labelledby="hab-sem"><div className="section-head"><h2 id="hab-sem">{s.bestWeekday == null ? 'Dias da semana' : `${LONG[s.bestWeekday]} é seu melhor dia`}</h2></div>
        {s.bestWeekday == null ? <p className="muted">Marque alguns dias e o melhor da semana aparece aqui.</p> : <ul className="hab-bars">{week.map((w) => { const x = s.byWeekday[w]; const p = x.planned ? x.done / x.planned : 0; return <li key={w} className={cx(w === s.bestWeekday && 'is-best')}><span className="num">{x.planned ? `${Math.round(p * 100)}%` : <span className="sr">folga</span>}</span><i aria-hidden style={{ height: `${Math.max(3, p * 100)}px` }} />{WEEKDAYS[w]}</li>; })}</ul>}
      </section>
    </div>
    {edit && <Editor habit={h} onClose={() => setEdit(false)} />}
  </Page>;
}
