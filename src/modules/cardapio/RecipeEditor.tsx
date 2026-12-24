import { useState } from 'react';
import { Button, Field, FieldGroup, Input, Sheet, Textarea, TitleInput, TonePicker, ask } from '@/ui';
import { getDoc, update } from '@/lib/store';
import type { Recipe, Tone } from '@/lib/types';
import { addRecipe } from './model';

const rows = (s: string, junk: RegExp) => s.split('\n').map((l) => l.replace(junk, '').trim()).filter(Boolean);
const num = (s: string) => { const n = Math.round(Number(s)); return n > 0 ? n : undefined; };

export function RecipeEditor({ recipe, onClose, onSaved }: { recipe?: Recipe; onClose: () => void; onSaved: (r: Recipe) => void }) {
  const [start] = useState(() => ({ name: recipe?.name ?? '', tone: (recipe?.tone ?? 'coral') as Tone, ing: recipe?.ingredients.join('\n') ?? '', steps: recipe?.steps ?? '', min: String(recipe?.minutes ?? ''), serv: String(recipe?.servings ?? (recipe ? '' : 4)), tags: recipe?.tags.join(', ') ?? '' }));
  const [f, setF] = useState(start); const [error, setError] = useState(''); const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const close = async () => { if (JSON.stringify(f) === JSON.stringify(start) || await ask({ title: 'Sair sem salvar?', text: 'O que você mudou nesta receita vai se perder.', confirm: 'Sair sem salvar', danger: true })) onClose(); };
  const save = () => {
    if (!f.name.trim()) { setError('Dê um nome para a receita.'); return; }
    const data = { name: f.name.trim(), tone: f.tone, ingredients: rows(f.ing, /^\s*[-*•]\s+/), steps: rows(f.steps, /^\s*(?:[-*•]\s+|\d+[.)]\s+)/).join('\n') || undefined, minutes: num(f.min), servings: num(f.serv), tags: [...new Set(f.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))] };
    if (recipe) { update('recipes', recipe.id, data); onSaved(getDoc('recipes', recipe.id) ?? recipe); } else onSaved(addRecipe(data));
  };
  return <Sheet open large onClose={close} title={recipe ? 'Editar receita' : 'Nova receita'} onSubmit={save} footer={<><Button variant="ghost" onClick={close}>Cancelar</Button><Button type="submit">Salvar receita</Button></>}>
    <div><TitleInput autoFocus={!recipe} placeholder="Nome da receita" maxLength={100} value={f.name} aria-invalid={!!error} onChange={(e) => { setError(''); set({ name: e.target.value }); }} />{error && <span className="field-error" role="alert">{error}</span>}</div>
    <div className="cdp-form-2">
      <Field label="Ingredientes" hint="Um por linha. Comece pela quantidade para poder ajustar as porções."><Textarea rows={8} value={f.ing} placeholder={'500 g de frango\n2 cenouras\nSal'} onChange={(e) => set({ ing: e.target.value })} /></Field>
      <Field label="Modo de preparo" hint="Um passo por linha. Cada um vira uma tela ao cozinhar."><Textarea rows={8} value={f.steps} placeholder={'Corte os legumes.\nRefogue por 5 minutos.'} onChange={(e) => set({ steps: e.target.value })} /></Field>
    </div>
    <div className="grid2">
      <Field label="Tempo em minutos"><Input type="number" inputMode="numeric" min={1} max={2880} value={f.min} onChange={(e) => set({ min: e.target.value })} /></Field>
      <Field label="Porções"><Input type="number" inputMode="numeric" min={1} max={99} value={f.serv} onChange={(e) => set({ serv: e.target.value })} /></Field>
    </div>
    <Field label="Etiquetas" hint="Separe por vírgula."><Input value={f.tags} placeholder="rápido, forno" onChange={(e) => set({ tags: e.target.value })} /></Field>
    <FieldGroup label="Cor"><TonePicker value={f.tone} onChange={(tone) => set({ tone })} /></FieldGroup>
  </Sheet>;
}
