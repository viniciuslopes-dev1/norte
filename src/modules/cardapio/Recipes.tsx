import { useMemo, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button, Chip, IconButton, Page, SearchInput, cx, toast } from '@/ui';
import { fold } from '@/lib/dates';
import { go } from '@/lib/router';
import { remove, useCollection } from '@/lib/store';
import type { Recipe } from '@/lib/types';
import { RecipeDetail } from './RecipeDetail';
import { RecipeEditor } from './RecipeEditor';
import { SUGGESTIONS, type Suggestion } from './suggestions';
import { addRecipe, useWide } from './model';

/** No computador a lista fica ao lado da receita; no celular, uma tela por vez. */
export function Recipes({ id, tabs }: { id?: string; tabs: ReactNode }) {
  const wide = useWide(); const recipes = useCollection('recipes'); const [creating, setCreating] = useState(false);
  const recipe = recipes.find((r) => r.id === id);
  const editor = creating && <RecipeEditor onClose={() => setCreating(false)} onSaved={(r) => { setCreating(false); go(`cardapio/${r.id}`); }} />;
  const detail = id && (recipe ? <RecipeDetail key={id} recipe={recipe} back={!wide} /> : <div className="cdp-missing"><h2>Essa receita não existe mais</h2><Button variant="soft" onClick={() => go('cardapio/receitas', true)}>Ver receitas</Button></div>);
  if (!wide && detail) return <Page className="cdp cdp-one">{detail}</Page>;
  return <Page title="Cardápio" wide={wide} className="cdp" actions={wide ? <>{tabs}<Button icon={Plus} onClick={() => setCreating(true)}>Nova receita</Button></> : <IconButton icon={Plus} label="Nova receita" className="cdp-new" onClick={() => setCreating(true)} />}>
    {!wide && <div className="cdp-tabs">{tabs}</div>}
    {wide && recipes.length > 0 ? <div className="cdp-split"><RecipeList recipes={recipes} selected={id} /><div className="cdp-split-main">{detail || <Suggestions recipes={recipes} />}</div></div>
      : <>{detail}{recipes.length > 0 && <RecipeList recipes={recipes} />}{!detail && <Suggestions recipes={recipes} onNew={() => setCreating(true)} />}</>}
    {editor}
  </Page>;
}

function RecipeList({ recipes, selected }: { recipes: Recipe[]; selected?: string }) {
  const [q, setQ] = useState(''); const [tag, setTag] = useState('');
  const tags = useMemo(() => [...new Set(recipes.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [recipes]);
  const active = tags.includes(tag) ? tag : '';
  const found = useMemo(() => { const k = fold(q.trim()); return recipes.filter((r) => (!active || r.tags.includes(active)) && fold([r.name, ...r.tags, ...r.ingredients].join(' ')).includes(k)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); }, [recipes, q, active]);
  return <div className="cdp-list">
    <SearchInput value={q} onChange={setQ} placeholder="Nome, ingrediente ou etiqueta" />
    {tags.length > 0 && <div className="hscroll cdp-filter">{tags.map((t) => <Chip key={t} active={t === active} onClick={() => setTag(t === active ? '' : t)}>{t}</Chip>)}</div>}
    <div className="items">{found.map((r) => <button type="button" key={r.id} className={cx('item cdp-recipe', `tone-${r.tone}`)} aria-current={r.id === selected ? 'true' : undefined} onClick={() => go(`cardapio/${r.id}`)}>
      <i aria-hidden>{r.name.charAt(0)}</i><span className="item-main"><span className="item-title">{r.name}</span><span className="item-sub">{[r.minutes && `${r.minutes} min`, ...r.tags].filter(Boolean).join(', ')}</span></span></button>)}</div>
    {!found.length && <p className="muted cdp-none">Nenhuma receita encontrada.</p>}
  </div>;
}

function Suggestions({ recipes, onNew }: { recipes: Recipe[]; onNew?: () => void }) {
  const left = useMemo(() => { const names = new Set(recipes.map((r) => fold(r.name))); return SUGGESTIONS.filter((s) => !names.has(fold(s.name))); }, [recipes]);
  const add = (s: Suggestion) => { const r = addRecipe({ ...s }); toast(`${s.name} está nas suas receitas`, { label: 'Desfazer', run: () => { remove('recipes', r.id); } }); };
  if (!left.length) return null;
  return <section className="cdp-sug">
    <h2>{recipes.length ? 'Para variar' : 'Comece com um clássico'}</h2>
    <p className="muted">{recipes.length ? 'Receitas de casa para somar às suas.' : 'Adicione com um toque e mude como quiser depois.'}</p>
    {!recipes.length && onNew && <Button variant="soft" icon={Plus} onClick={onNew}>Escrever a minha</Button>}
    <ul>{left.map((s) => <li key={s.name} className={`tone-${s.tone}`}><div><strong>{s.name}</strong><span>{s.minutes} min, serve {s.servings}</span></div><IconButton icon={Plus} label={`Adicionar ${s.name}`} onClick={() => add(s)} /></li>)}</ul>
  </section>;
}
