import { useState } from 'react';
import { CalendarPlus, ChefHat, ChevronLeft, Minus, Pencil, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { Button, IconButton, Menu, toast } from '@/ui';
import { fmtMin, plural } from '@/lib/dates';
import { go } from '@/lib/router';
import type { Recipe } from '@/lib/types';
import { CookMode } from './CookMode';
import { PlaceSheet } from './PlaceSheet';
import { RecipeEditor } from './RecipeEditor';
import { ShoppingSheet } from './ShoppingSheet';
import { scaleLine } from './ingredients';
import { deleteRecipe, stepsOf } from './model';

export function RecipeDetail({ recipe: r, back }: { recipe: Recipe; back?: boolean }) {
  const [chosen, setChosen] = useState<number | null>(null); const [open, setOpen] = useState<'cook' | 'edit' | 'place' | 'shop' | null>(null);
  const base = r.servings || 1; const n = chosen ?? base; const steps = stepsOf(r); const lines = r.ingredients.map((l) => scaleLine(l, n / base)); const close = () => setOpen(null);
  const del = () => { const undo = deleteRecipe(r); toast(`${r.name} excluída`, { label: 'Desfazer', run: undo }); go('cardapio/receitas', true); };
  return <article className={`cdp-detail tone-${r.tone}`}>
    <header>
      <div className="cdp-detail-top">{back && <IconButton icon={ChevronLeft} label="Voltar para receitas" onClick={() => go('cardapio/receitas')} />}
        <Menu small={false} items={[{ label: 'Editar receita', icon: Pencil, onClick: () => setOpen('edit') }, { label: 'Mandar para a lista', icon: ShoppingBasket, onClick: () => setOpen('shop') }, { label: 'Excluir receita', icon: Trash2, danger: true, onClick: del }]} /></div>
      <h1>{r.name}</h1>
      <p>{[r.minutes && fmtMin(r.minutes), ...r.tags].filter(Boolean).join(', ')}</p>
      <div className="cdp-detail-do">{steps.length > 0 && <Button icon={ChefHat} onClick={() => setOpen('cook')}>Cozinhar</Button>}<Button icon={CalendarPlus} className="is-second" onClick={() => setOpen('place')}>Planejar</Button></div>
    </header>
    <div className="cdp-detail-body">
      <section><div className="cdp-ing-head"><h2>Ingredientes</h2><div className="cdp-portions" role="group" aria-label="Porções">
        <IconButton small icon={Minus} label="Menos porções" disabled={n <= 1} onClick={() => setChosen(n - 1)} /><span className="num" aria-live="polite">{r.servings ? plural(n, 'porção', 'porções') : plural(n, 'receita', 'receitas')}</span><IconButton small icon={Plus} label="Mais porções" disabled={n >= 99} onClick={() => setChosen(n + 1)} /></div></div>
        {lines.length ? <ul className="cdp-ing">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className="muted">Nenhum ingrediente ainda. <button type="button" className="cdp-link" onClick={() => setOpen('edit')}>Adicionar</button></p>}
        {n !== base && <button type="button" className="cdp-link" onClick={() => setChosen(null)}>Voltar para {r.servings ? plural(base, 'porção', 'porções') : 'uma receita'}</button>}
      </section>
      <section><h2>Preparo</h2>{steps.length ? <ol className="cdp-steps">{steps.map((s, i) => <li key={i}><b className="num" aria-hidden>{i + 1}</b><p>{s}</p></li>)}</ol> : <p className="muted">O preparo está em branco. <button type="button" className="cdp-link" onClick={() => setOpen('edit')}>Escrever o preparo</button></p>}</section>
    </div>
    {open === 'cook' && <CookMode recipe={r} steps={steps} lines={lines} onClose={close} />}
    {open === 'edit' && <RecipeEditor recipe={r} onClose={close} onSaved={() => { setChosen(null); close(); }} />}
    {open === 'place' && <PlaceSheet dish={{ recipeId: r.id }} name={r.name} onClose={close} />}
    {open === 'shop' && <ShoppingSheet lines={lines} onClose={close} />}
  </article>;
}
