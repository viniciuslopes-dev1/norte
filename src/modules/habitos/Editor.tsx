import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button, Chip, Field, FieldGroup, IconButton, Input, Segmented, Sheet, TitleInput, toast, Toggle, TonePicker, WeekdayPicker } from '@/ui';
import { update, useSettings } from '@/lib/store';
import type { Habit } from '@/lib/types';
import { addHabit, EVERY_DAY, type Draft } from './data';

const EMOJIS = ['⭐', '💧', '📖', '🧘', '💪', '🏃', '🚶', '🚴', '🍎', '🥗', '🌙', '🛏️', '✏️', '🎸', '🎨', '🧹', '🪴', '🐶', '💊', '🦷', '🙏', '💰', '📵', '🗣️'];
const PRESETS = [{ label: 'Todo dia', days: EVERY_DAY }, { label: 'Dias úteis', days: [1, 2, 3, 4, 5] }, { label: 'Fim de semana', days: [0, 6] }];
const BLANK: Draft = { name: '', emoji: '⭐', tone: 'anil', days: EVERY_DAY, target: 1 };
/** Último símbolo digitado, inteiro (emoji pode ter vários códigos). */
const lastSymbol = (s: string) => ('Segmenter' in Intl ? [...new Intl.Segmenter('pt', { granularity: 'grapheme' }).segment(s.trim())].map((x) => x.segment) : [...s.trim()]).pop() ?? '';

export function Editor({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const [d, setD] = useState<Draft>(habit ?? BLANK); const [counts, setCounts] = useState((habit?.target ?? 1) > 1); const [tried, setTried] = useState(false);
  const { notifications } = useSettings(); const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const target = Math.max(2, d.target); const noName = !d.name.trim(); const noDays = !d.days.length;
  const save = () => {
    if (noName || noDays) { setTried(true); return; }
    const out: Draft = { name: d.name.trim(), emoji: d.emoji || '⭐', tone: d.tone, days: d.days, target: counts ? target : 1, unit: counts ? d.unit?.trim() || undefined : undefined, time: d.time || undefined };
    if (habit) update('habits', habit.id, out); else addHabit(out);
    toast(habit ? 'Hábito salvo' : `${out.name} criado`); onClose();
  };
  return <Sheet open onClose={onClose} onSubmit={save} title={habit ? 'Editar hábito' : 'Novo hábito'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit">{habit ? 'Salvar hábito' : 'Criar hábito'}</Button></>}>
    <div className={`hab-ed-name tone-${d.tone}`}><span className="hab-emoji" aria-hidden>{d.emoji}</span><TitleInput placeholder="Nome do hábito" value={d.name} maxLength={60} autoFocus={!habit} aria-invalid={tried && noName} onChange={(e) => set({ name: e.target.value })} /></div>
    {tried && noName && <p className="field-error" role="alert">Dê um nome ao hábito.</p>}
    <FieldGroup label="Emoji"><div className={`hab-emojis tone-${d.tone}`}>
      {EMOJIS.map((e) => <button type="button" key={e} aria-pressed={d.emoji === e} aria-label={`Emoji ${e}`} onClick={() => set({ emoji: e })}>{e}</button>)}
      <input aria-label="Outro emoji, do seu teclado" placeholder="Outro" value={EMOJIS.includes(d.emoji) ? '' : d.emoji} onChange={(e) => set({ emoji: lastSymbol(e.target.value) || '⭐' })} />
    </div></FieldGroup>
    <FieldGroup label="Cor"><TonePicker value={d.tone} onChange={(tone) => set({ tone })} /></FieldGroup>
    <FieldGroup label="Dias"><div className="row wrap">{PRESETS.map((p) => <Chip key={p.label} active={p.days.join() === d.days.join()} onClick={() => set({ days: p.days })}>{p.label}</Chip>)}</div><WeekdayPicker value={d.days} onChange={(days) => set({ days })} />{tried && noDays && <span className="field-error" role="alert">Escolha ao menos um dia.</span>}</FieldGroup>
    <FieldGroup label="Meta do dia"><div><Segmented label="Meta do dia" value={counts ? 'n' : '1'} onChange={(v) => setCounts(v === 'n')} options={[{ value: '1', label: 'Fazer uma vez' }, { value: 'n', label: 'Contar' }]} /></div></FieldGroup>
    {counts && <div className="grid2">
      <FieldGroup label="Quantidade"><div className="hab-step"><IconButton icon={Minus} label="Diminuir a meta" disabled={target <= 2} onClick={() => set({ target: target - 1 })} /><Input inputMode="numeric" aria-label="Quantidade por dia" value={d.target || ''} onChange={(e) => set({ target: Math.min(999, Number(e.target.value.replace(/\D/g, ''))) })} onBlur={() => set({ target })} /><IconButton icon={Plus} label="Aumentar a meta" onClick={() => set({ target: Math.min(999, target + 1) })} /></div></FieldGroup>
      <Field label="Unidade"><Input placeholder="copos, páginas, km" value={d.unit ?? ''} maxLength={16} onChange={(e) => set({ unit: e.target.value })} /></Field>
    </div>}
    <Toggle label="Lembrete" hint={d.time && !notifications ? 'Ligue as notificações em Ajustes para receber o aviso.' : undefined} checked={!!d.time} onChange={(on) => set({ time: on ? '08:00' : undefined })} />
    {d.time && <Field label="Horário"><Input type="time" value={d.time} onChange={(e) => e.target.value && set({ time: e.target.value })} /></Field>}
  </Sheet>;
}
