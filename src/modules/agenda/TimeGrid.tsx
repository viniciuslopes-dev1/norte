/** Grade de horas usada por Semana, 3 dias e Dia. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from 'react';
import { fmt, parse, shiftDay, toDay, useNow, WEEKDAYS } from '@/lib/dates';
import { update } from '@/lib/store';
import type { Day } from '@/lib/types';
import { cx, toast } from '@/ui';
import { useSwipe } from './hooks';
import { at, createAllDay, createAt, duration, hhmm, layoutDay, minOf, openEntry, packBars, type Entry } from './model';

const SNAP = 15, STRIP = 3;
const HOURS = Array.from({ length: 23 }, (_, i) => i + 1);
type Drag = { mode: 'new'; day: Day; a: number; b: number } | { mode: 'move'; key: string; start: string; end: string };

export function TimeGrid({ days, entries, focusKey, onDay, onSwipe }: { days: Day[]; entries: Entry[]; /** muda ao tocar em Hoje: rola até agora */ focusKey: number; onDay?: (d: Day) => void; onSwipe: (dir: 1 | -1) => void }) {
  const now = useNow(); const T = toDay(now); const nowMin = now.getHours() * 60 + now.getMinutes();
  const scroll = useSwipe(onSwipe); const body = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null); const [all, setAll] = useState(false);
  const pointer = useRef(''); const dragged = useRef(false); const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  useLayoutEffect(() => {
    const el = scroll.current, b = body.current; if (!el || !b) return;
    const first = Math.min(...entries.filter((e) => e.timed && days.includes(e.from)).map((e) => minOf(e.start)), 480);
    const min = days.includes(T) ? nowMin - 100 : first - 45;
    el.scrollTop = (Math.max(0, min) / 1440) * b.offsetHeight;
    // só ao abrir e ao tocar em Hoje; trocar de período mantém a altura da rolagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  const shown = useMemo(() => (drag?.mode === 'move' ? entries.map((e) => (e.key === drag.key ? { ...e, start: drag.start, end: drag.end, from: drag.start.slice(0, 10), to: drag.end.endsWith('T00:00') ? shiftDay(drag.end.slice(0, 10), -1) : drag.end.slice(0, 10) } : e)) : entries), [entries, drag]);
  const cols = useMemo(() => days.map((d) => layoutDay(shown, d)), [shown, days]);
  const bars = useMemo(() => packBars(entries.filter((e) => !e.timed), days), [entries, days]);
  const lanes = Math.max(0, ...bars.map((b) => b.lane + 1)); const more = lanes > STRIP;
  const cut = more && !all ? STRIP - 1 : lanes;

  /** posição do ponteiro em coluna e minutos */
  const locate = (e: { clientX: number; clientY: number }) => {
    const r = body.current!.getBoundingClientRect(); const cs = body.current!.querySelectorAll<HTMLElement>('.ag-col'); let i = 0;
    cs.forEach((c, k) => { if (e.clientX >= c.getBoundingClientRect().left) i = k; });
    return { day: days[i], i, min: Math.max(0, Math.min(1440, ((e.clientY - r.top) / r.height) * 1440)) };
  };
  /** acompanha o mouse até soltar; Esc cancela */
  const track = (e: RPointer, onMove: (p: ReturnType<typeof locate>) => void, onDrop: () => void) => {
    const x = e.clientX, y = e.clientY; dragged.current = false;
    const move = (m: PointerEvent) => { if (!dragged.current && Math.hypot(m.clientX - x, m.clientY - y) < 5) return; dragged.current = true; onMove(locate(m)); };
    const end = () => { off(); if (dragged.current) onDrop(); setDrag(null); };
    const quit = () => { off(); setDrag(null); };
    const key = (k: KeyboardEvent) => { if (k.key === 'Escape') { k.preventDefault(); quit(); } };
    const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', quit); removeEventListener('keydown', key); stop.current = null; };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', quit); addEventListener('keydown', key); stop.current = off;
  };
  const snap = (m: number) => Math.round(m / SNAP) * SNAP;

  const downEmpty = (e: RPointer, day: Day) => {
    pointer.current = e.pointerType; dragged.current = false; if (e.pointerType !== 'mouse' || e.button) return;
    const from = Math.min(1425, Math.floor(locate(e).min / SNAP) * SNAP); let r = { a: from, b: from + SNAP };
    track(e, (p) => { const m = snap(p.min); r = m > from ? { a: from, b: m } : { a: Math.min(m, from), b: from + SNAP }; setDrag({ mode: 'new', day, ...r }); }, () => createAt(day, r.a, r.b));
  };
  const downBlock = (ev: RPointer, e: Entry) => {
    ev.stopPropagation(); dragged.current = false; if (ev.pointerType !== 'mouse' || ev.button) return;
    if (e.occ) { track(ev, () => {}, () => openEntry(e)); return; }
    const grab = locate(ev); const s0 = minOf(e.start), dur = duration(e.start, e.end); const max = s0 + dur > 1440 ? 1425 : 1440 - dur; let next = { start: e.start, end: e.end };
    track(ev, (p) => {
      const day = shiftDay(e.from, p.i - grab.i); const m = Math.max(0, Math.min(max, snap(s0 + p.min - grab.min)));
      next = { start: at(day, m), end: at(day, m + dur) }; setDrag({ mode: 'move', key: e.key, ...next });
    }, () => {
      if (next.start === e.start) return;
      if (e.kind === 'tarefa') {
        update('tasks', e.refId, { due: next.start.slice(0, 10), dueTime: next.start.slice(11) });
        toast('Tarefa movida', { label: 'Desfazer', run: () => update('tasks', e.refId, { due: e.from, dueTime: e.start.slice(11) }) });
      } else {
        update('events', e.refId, next);
        toast('Compromisso movido', { label: 'Desfazer', run: () => update('events', e.refId, { start: e.start, end: e.end }) });
      }
    });
  };

  return <div className="ag-scroll" ref={scroll} style={{ '--n': days.length } as React.CSSProperties}>
    <div className={cx('ag-top', !onDay && lanes === 0 && 'is-bare')}>
      {onDay && <div className="ag-heads"><span />{days.map((d) => <button type="button" key={d} className={cx('ag-head', d === T && 'is-today', d < T && 'is-past')} onClick={() => onDay(d)} aria-label={`Abrir ${fmt(d, "EEEE, d 'de' MMMM")}`} aria-current={d === T ? 'date' : undefined}><span>{WEEKDAYS[parse(d).getDay()]}</span><b>{+d.slice(8)}</b></button>)}</div>}
      {lanes > 0 && <div className="ag-strip">
        {more ? <button type="button" className="ag-strip-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Menos' : 'Todos'}</button> : <span className="ag-strip-label">Dia todo</span>}
        {days.map((d, i) => <button type="button" tabIndex={-1} key={d} className="ag-strip-cell" style={{ gridColumn: i + 2 }} aria-label={`Criar de dia inteiro em ${fmt(d, "d 'de' MMMM")}`} onClick={() => createAllDay(d)} />)}
        {bars.filter((b) => b.lane < cut).map((b) => <button type="button" key={b.e.key} className={cx('ag-bar', `tone-${b.e.tone}`, `is-${b.e.kind}`, b.e.done && 'is-done')} style={{ gridColumn: `${b.a + 2} / ${b.b + 3}`, gridRow: b.lane + 1 }} title={b.e.title} onClick={() => openEntry(b.e)}><span>{b.e.title}</span></button>)}
        {more && !all && days.map((d, i) => { const n = bars.filter((b) => b.lane >= cut && b.a <= i && b.b >= i).length; return n > 0 && <button type="button" key={d} className="ag-plus" style={{ gridColumn: i + 2, gridRow: STRIP }} onClick={() => setAll(true)} aria-label={`Mostrar mais ${n}`}>+{n}</button>; })}
      </div>}
    </div>
    <div className="ag-body" ref={body}>
      <div className="ag-hours" aria-hidden>
        {HOURS.map((h) => <span key={h} style={{ top: `${(h / 24) * 100}%` }} hidden={days.includes(T) && Math.abs(h * 60 - nowMin) < 22}>{h}h</span>)}
        {days.includes(T) && <span className="ag-now-time num" style={{ top: `${(nowMin / 1440) * 100}%` }}>{hhmm(nowMin)}</span>}
      </div>
      {days.map((d, i) => <div key={d} className="ag-col" onPointerDown={(e) => downEmpty(e, d)} onClick={(e) => { if (dragged.current && pointer.current === 'mouse') return; const m = Math.min(1410, Math.floor(locate(e).min / 30) * 30); createAt(d, m, Math.min(1440, m + 60)); }}>
        {cols[i].map((x) => {
          const moving = drag?.mode === 'move' && drag.key === x.e.key; const long = x.f - x.s; const label = `${hhmm(x.s)} às ${hhmm(x.f)}`;
          return <button type="button" key={x.e.key} className={cx('ag-block', `tone-${x.e.tone}`, `is-${x.e.kind}`, x.e.done && 'is-done', moving && 'is-moving', (d < T || (d === T && x.f <= nowMin)) && 'is-past', long < 45 ? 'is-short' : long >= 80 && 'is-tall', x.e.occ && 'is-series')}
            style={{ top: `${(x.s / 1440) * 100}%`, height: `max(24px, ${(long / 1440) * 100}% - 2px)`, left: `${(x.col / x.cols) * 100}%`, width: `calc(${100 / x.cols}% - 3px)` }}
            aria-label={`${label}, ${x.e.title}${x.e.detail ? `, ${x.e.detail}` : ''}`} title={`${label}  ${x.e.title}`}
            onPointerDown={(e) => { pointer.current = e.pointerType; downBlock(e, x.e); }} onClick={(e) => { e.stopPropagation(); if (!dragged.current || pointer.current !== 'mouse' || !e.detail) openEntry(x.e); }}>
            <b>{x.e.title}</b><span className="num">{hhmm(x.s)}{days.length < 3 && ` às ${hhmm(x.f)}`}</span>{x.e.detail && long >= 75 && <span>{x.e.detail}</span>}
          </button>;
        })}
        {drag?.mode === 'new' && drag.day === d && <div className="ag-ghost num" style={{ top: `${(drag.a / 1440) * 100}%`, height: `${((drag.b - drag.a) / 1440) * 100}%` }}>{hhmm(drag.a)} às {hhmm(drag.b)}</div>}
        {d === T && <><i className="ag-now" style={{ top: `${(nowMin / 1440) * 100}%` }} aria-hidden /><i className="ag-sun" style={{ top: `${(nowMin / 1440) * 100}%` }} aria-hidden /></>}
      </div>)}
    </div>
  </div>;
}
